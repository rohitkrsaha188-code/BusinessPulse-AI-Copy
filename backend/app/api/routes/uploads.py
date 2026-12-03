import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.dataset import Dataset
from app.models.activity import Activity
from app.schemas.dataset import DatasetOut, DatasetPreview
from app.services import upload_service
from app.services import storage_service
from app.services import notification_service

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.post("", response_model=DatasetOut, status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    column_mapping: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    content = await file.read()
    mapping = None
    if column_mapping:
        try:
            mapping = json.loads(column_mapping)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid column_mapping JSON")

    try:
        dataset = upload_service.process_upload(
            db=db,
            user_id=current_user.id,
            file_content=content,
            original_filename=file.filename or "upload",
            column_mapping=mapping,
        )
    except ValueError as exc:
        # Real event: upload rejected (bad columns / type / size)
        notification_service.notify_upload_failed(db, current_user.id, file.filename or "upload", str(exc))
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        notification_service.notify_upload_failed(db, current_user.id, file.filename or "upload", "internal processing error")
        raise HTTPException(status_code=500, detail=f"Upload processing failed: {str(exc)}")

    # Real event: upload + processing succeeded
    notification_service.notify_upload_success(
        db, current_user.id, dataset.original_filename, dataset.valid_rows, dataset.id
    )
    notification_service.notify_processing_complete(
        db, current_user.id, dataset.original_filename, dataset.id
    )

    db.add(Activity(
        user_id=current_user.id,
        action="upload",
        description=f"Uploaded dataset: {file.filename} ({dataset.valid_rows} valid rows)",
    ))
    db.commit()
    return DatasetOut.model_validate(dataset)


@router.get("", response_model=list[DatasetOut])
def list_uploads(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    datasets = (
        db.query(Dataset)
        .filter(Dataset.user_id == current_user.id)
        .order_by(Dataset.created_at.desc())
        .all()
    )
    return [DatasetOut.model_validate(d) for d in datasets]


@router.get("/{dataset_id}", response_model=DatasetOut)
def get_upload(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id, Dataset.user_id == current_user.id
    ).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return DatasetOut.model_validate(dataset)


@router.get("/{dataset_id}/preview", response_model=DatasetPreview)
def preview_upload(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        preview = upload_service.get_preview(db, current_user.id, dataset_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return preview


@router.post("/analyze-columns")
async def analyze_columns(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Pre-upload analysis: detect columns using Python + Gemini.
    Returns detected mapping, sample rows, and whether Gemini was needed.
    """
    import tempfile, os as _os
    content = await file.read()

    ext = _os.path.splitext(file.filename or "")[1].lower()
    if ext not in {".csv", ".xlsx", ".xls"}:
        raise HTTPException(status_code=422, detail="Unsupported file type")

    # Write to temp file for parsing
    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name

    try:
        df = upload_service.parse_file(tmp_path)
        python_mapping = upload_service.detect_column_mapping(list(df.columns))
        gemini_used = False
        gemini_mapping = {}

        # Try Gemini if revenue not found
        from app.core.config import settings as _settings
        if "revenue" not in python_mapping and _settings.GEMINI_API_KEY:
            try:
                from app.services.gemini_service import gemini_detect_columns
                sample = df.head(5).replace({float('nan'): None}).to_dict(orient="records")
                gemini_mapping = gemini_detect_columns(list(df.columns), sample)
                gemini_used = bool(gemini_mapping)
            except Exception:
                pass

        combined_mapping = {**python_mapping, **gemini_mapping}
        sample_rows = df.head(5).replace({float('nan'): None}).to_dict(orient="records")

        return {
            "columns": list(df.columns),
            "total_rows": len(df),
            "sample_rows": sample_rows,
            "python_mapping": python_mapping,
            "gemini_mapping": gemini_mapping,
            "combined_mapping": combined_mapping,
            "gemini_used": gemini_used,
            "revenue_found": "revenue" in combined_mapping,
            "missing_required": [c for c in ["revenue"] if c not in combined_mapping],
        }
    finally:
        try:
            _os.unlink(tmp_path)
        except Exception:
            pass


@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_upload(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id, Dataset.user_id == current_user.id
    ).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    stored_name = dataset.filename
    original_name = dataset.original_filename
    db.delete(dataset)
    db.add(Activity(
        user_id=current_user.id,
        action="delete_dataset",
        description=f"Deleted dataset: {original_name}",
    ))
    db.commit()
    # Remove the actual file from storage (best-effort)
    storage_service.delete_file(stored_name)
    notification_service.notify_dataset_deleted(db, current_user.id, original_name)
