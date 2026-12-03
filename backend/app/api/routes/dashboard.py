from fastapi import APIRouter, Depends, Query
from typing import Optional
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.services.analytics_service import get_kpi_summary, get_revenue_trend, get_category_breakdown

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _build_filters(
    dataset_id: Optional[int],
    start_date: Optional[str],
    end_date: Optional[str],
) -> dict:
    f = {}
    if dataset_id:
        f["dataset_id"] = dataset_id
    if start_date:
        f["start_date"] = start_date
    if end_date:
        f["end_date"] = end_date
    return f


@router.get("/summary")
def dashboard_summary(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filters = _build_filters(dataset_id, start_date, end_date)
    kpi = get_kpi_summary(db, current_user.id, filters)
    return kpi.model_dump()


@router.get("/revenue-trend")
def revenue_trend(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    granularity: str = Query("monthly"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filters = _build_filters(dataset_id, start_date, end_date)
    trend = get_revenue_trend(db, current_user.id, filters, granularity)
    return [t.model_dump() for t in trend]


@router.get("/category-breakdown")
def category_breakdown(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filters = _build_filters(dataset_id, start_date, end_date)
    cats = get_category_breakdown(db, current_user.id, filters)
    return [c.model_dump() for c in cats]
