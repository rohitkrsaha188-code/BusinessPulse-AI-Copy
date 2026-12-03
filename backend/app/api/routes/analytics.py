from fastapi import APIRouter, Depends, Query
from typing import Optional
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.services.analytics_service import (
    get_kpi_summary,
    get_product_performance,
    get_customer_performance,
    get_region_performance,
    get_category_breakdown,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _filters(
    dataset_id: Optional[int],
    start_date: Optional[str],
    end_date: Optional[str],
    category: Optional[str],
    region: Optional[str],
    product: Optional[str],
) -> dict:
    f = {}
    if dataset_id: f["dataset_id"] = dataset_id
    if start_date:  f["start_date"] = start_date
    if end_date:    f["end_date"] = end_date
    if category:    f["category"] = category
    if region:      f["region"] = region
    if product:     f["product"] = product
    return f


@router.get("/sales")
def sales_analytics(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    f = _filters(dataset_id, start_date, end_date, category, region, None)
    kpi = get_kpi_summary(db, current_user.id, f)
    cats = get_category_breakdown(db, current_user.id, f)
    regions = get_region_performance(db, current_user.id, f)
    return {
        "kpi": kpi.model_dump(),
        "categories": [c.model_dump() for c in cats],
        "regions": [r.model_dump() for r in regions],
    }


@router.get("/products")
def product_analytics(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    f = _filters(dataset_id, start_date, end_date, category, region, None)
    products = get_product_performance(db, current_user.id, f, limit=limit)
    return [p.model_dump() for p in products]


@router.get("/customers")
def customer_analytics(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    region: Optional[str] = Query(None),
    limit: int = Query(20),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    f = _filters(dataset_id, start_date, end_date, None, region, None)
    customers = get_customer_performance(db, current_user.id, f, limit=limit)
    return [c.model_dump() for c in customers]


@router.get("/regions")
def region_analytics(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    f = _filters(dataset_id, start_date, end_date, category, None, None)
    regions = get_region_performance(db, current_user.id, f)
    return [r.model_dump() for r in regions]
