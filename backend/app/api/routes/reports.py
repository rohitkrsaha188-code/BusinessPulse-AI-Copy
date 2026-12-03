import json
from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import Response
from typing import Optional
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.services.analytics_service import build_analytics_summary_for_ai
from app.services.gemini_service import generate_business_insights, generate_recommendations
from app.services.report_service import generate_pdf_report

router = APIRouter(prefix="/reports", tags=["reports"])


def _date_filters(start_date: Optional[str], end_date: Optional[str]) -> dict:
    """Date filters, previously built and then discarded by the summary route."""
    f = {}
    if start_date:
        f["start_date"] = start_date
    if end_date:
        f["end_date"] = end_date
    return f


@router.get("/summary")
def report_summary(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    summary = build_analytics_summary_for_ai(
        db, current_user.id, dataset_id, _date_filters(start_date, end_date)
    )
    return summary


@router.get("/pdf")
def download_pdf(
    dataset_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    summary = build_analytics_summary_for_ai(
        db, current_user.id, dataset_id, _date_filters(start_date, end_date)
    )

    if not summary["kpi"]["total_orders"]:
        raise HTTPException(status_code=404, detail="No data available to generate a report")

    insights = generate_business_insights(summary)
    recommendations_raw = generate_recommendations(summary)

    date_range = None
    if start_date and end_date:
        date_range = f"{start_date} to {end_date}"

    pdf_bytes = generate_pdf_report(
        analytics=summary,
        ai_insights=insights,
        ai_recommendations_raw=recommendations_raw,
        business_name=current_user.name,
        date_range=date_range,
    )

    # Real event: PDF report generated
    from app.services import notification_service
    notification_service.notify_report(db, current_user.id, "PDF")

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="businesspulse_report.pdf"'},
    )
