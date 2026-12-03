from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timezone, timedelta

from app.db.base import get_db
from app.api.deps import get_admin_user
from app.models.user import User, UserRole
from app.models.dataset import Dataset
from app.models.sale import Sale
from app.models.activity import Activity
from app.schemas.auth import UserOut

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats")
def admin_stats(
    db: Session = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    total_users = db.query(func.count(User.id)).scalar()
    total_datasets = db.query(func.count(Dataset.id)).scalar()
    total_records = db.query(func.count(Sale.id)).scalar()

    # Active users: logged in within the last 30 days
    since = datetime.now(timezone.utc) - timedelta(days=30)
    active_user_ids = (
        db.query(Activity.user_id)
        .filter(Activity.created_at >= since, Activity.action == "login")
        .distinct()
        .all()
    )
    active_users = len([uid for (uid,) in active_user_ids if uid is not None])

    # Completed (processed) datasets only
    processed_datasets = (
        db.query(func.count(Dataset.id)).filter(Dataset.status == "completed").scalar()
    )

    # Uploads in the last 7 days (platform usage trend)
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    uploads_last_7d = (
        db.query(func.count(Activity.id))
        .filter(Activity.action == "upload", Activity.created_at >= week_ago)
        .scalar()
    )

    recent_activity = (
        db.query(Activity)
        .order_by(Activity.created_at.desc())
        .limit(20)
        .all()
    )

    return {
        "total_users": total_users,
        "active_users": active_users,
        "total_datasets": total_datasets,
        "processed_datasets": processed_datasets,
        "total_records": total_records,
        "uploads_last_7d": uploads_last_7d,
        "recent_activity": [
            {
                "id": a.id,
                "user_id": a.user_id,
                "action": a.action,
                "description": a.description,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in recent_activity
        ],
    }


@router.get("/users")
def admin_list_users(
    db: Session = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    users = db.query(User).order_by(User.created_at.desc()).all()
    return [
        {
            **UserOut.model_validate(u).model_dump(),
            "dataset_count": db.query(func.count(Dataset.id)).filter(Dataset.user_id == u.id).scalar(),
        }
        for u in users
    ]


@router.get("/datasets")
def admin_list_datasets(
    db: Session = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    datasets = db.query(Dataset).order_by(Dataset.created_at.desc()).all()
    return [
        {
            "id": d.id,
            "user_id": d.user_id,
            "original_filename": d.original_filename,
            "file_type": d.file_type,
            "file_size": d.file_size,
            "total_rows": d.total_rows,
            "valid_rows": d.valid_rows,
            "status": d.status,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        }
        for d in datasets
    ]


@router.delete("/users/{user_id}", status_code=204)
def admin_delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_admin_user),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()


@router.delete("/datasets/{dataset_id}", status_code=204)
def admin_delete_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_admin_user),
):
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    stored_name = dataset.filename
    db.delete(dataset)
    db.commit()
    # Remove the stored file too
    from app.services import storage_service
    storage_service.delete_file(stored_name)
