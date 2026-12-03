import json
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.models.ai_insight import AIInsight, InsightType
from app.models.activity import Activity
from app.models.report import BusinessReport
from app.schemas.ai import (
    AIAnalyzeRequest,
    AIChatRequest,
    AIInsightOut,
    AIChatResponse,
    SimulationRequest,
    ReportRequest,
    ReportOut,
)
from app.services.analytics_service import build_analytics_summary_for_ai
from app.services import anomaly_service, gemini_service, report_builder, simulation_service, notification_service

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/analyze", response_model=AIInsightOut)
def analyze(
    payload: AIAnalyzeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    summary = build_analytics_summary_for_ai(db, current_user.id, payload.dataset_id)

    if payload.insight_type == "recommendations":
        content = gemini_service.generate_recommendations(summary)
        itype = InsightType.recommendations
    else:
        content = gemini_service.generate_business_insights(summary)
        itype = InsightType.analysis

    insight = AIInsight(
        user_id=current_user.id,
        dataset_id=payload.dataset_id,
        insight_type=itype,
        content=content,
    )
    db.add(insight)
    db.add(Activity(
        user_id=current_user.id,
        action="ai_analyze",
        description=f"Generated {payload.insight_type} for dataset {payload.dataset_id}",
    ))
    db.commit()
    db.refresh(insight)

    # Real event: AI analysis finished
    notification_service.notify_ai_analysis(db, current_user.id, payload.insight_type, payload.dataset_id)

    return AIInsightOut.model_validate(insight)


@router.post("/chat", response_model=AIChatResponse)
def chat(
    payload: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    summary = build_analytics_summary_for_ai(db, current_user.id, payload.dataset_id)
    answer = gemini_service.answer_business_question(payload.question, summary)

    insight = AIInsight(
        user_id=current_user.id,
        dataset_id=payload.dataset_id,
        insight_type=InsightType.chat,
        prompt=payload.question,
        content=answer,
    )
    db.add(insight)
    db.commit()

    # Real event: AI chat answered
    notification_service.notify_ai_chat(db, current_user.id)

    return AIChatResponse(answer=answer)


@router.get("/insights", response_model=list[AIInsightOut])
def list_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    insights = (
        db.query(AIInsight)
        .filter(AIInsight.user_id == current_user.id)
        .order_by(AIInsight.created_at.desc())
        .limit(50)
        .all()
    )
    return [AIInsightOut.model_validate(i) for i in insights]


@router.get("/insights/{insight_id}", response_model=AIInsightOut)
def get_insight(
    insight_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    insight = db.query(AIInsight).filter(
        AIInsight.id == insight_id, AIInsight.user_id == current_user.id
    ).first()
    if not insight:
        raise HTTPException(status_code=404, detail="Insight not found")
    return AIInsightOut.model_validate(insight)


# ──────────────────────────────────────────────
# Anomaly detector: statistics in Python, explanation by Gemini
# ──────────────────────────────────────────────

@router.get("/anomalies")
def detect_anomalies(
    dataset_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = anomaly_service.detect_revenue_anomalies(db, current_user.id, dataset_id)
    result["explanation"] = gemini_service.explain_anomalies(result)
    return result


# ──────────────────────────────────────────────
# What-if simulator: arithmetic in Python, explanation by Gemini
# ──────────────────────────────────────────────

@router.post("/simulate")
def run_simulation(
    payload: SimulationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = simulation_service.simulate(
        db,
        current_user.id,
        price_change_pct=payload.price_change_pct,
        quantity_change_pct=payload.quantity_change_pct,
        cost_change_pct=payload.cost_change_pct,
        dataset_id=payload.dataset_id,
    )
    if result.get("error") == "no_data":
        raise HTTPException(status_code=404, detail=result["message"])
    if result.get("error"):
        raise HTTPException(status_code=400, detail=result["message"])

    result["explanation"] = gemini_service.explain_simulation(result)
    return result


# ──────────────────────────────────────────────
# Periodic report generator: saved to the database
# ──────────────────────────────────────────────

def _report_out(report: BusinessReport) -> ReportOut:
    return ReportOut(
        id=report.id,
        report_type=report.report_type,
        title=report.title,
        period_start=report.period_start,
        period_end=report.period_end,
        content=report.content,
        metrics=json.loads(report.metrics_json or "{}"),
        dataset_id=report.dataset_id,
        created_at=report.created_at,
    )


@router.post("/report", response_model=ReportOut, status_code=201)
def create_report(
    payload: ReportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    metrics = report_builder.build_period_metrics(
        db, current_user.id, payload.period, payload.dataset_id
    )
    if metrics.get("error") == "invalid_period":
        raise HTTPException(status_code=400, detail=metrics.get("message"))
    if metrics.get("error"):
        raise HTTPException(status_code=404, detail=metrics.get("message"))

    content = gemini_service.generate_period_report(metrics)

    report = BusinessReport(
        user_id=current_user.id,
        dataset_id=payload.dataset_id,
        report_type=payload.period,
        period_start=date.fromisoformat(metrics["period_start"]),
        period_end=date.fromisoformat(metrics["period_end"]),
        title=metrics.get("title"),
        metrics_json=json.dumps(metrics),
        content=content,
    )
    db.add(report)
    db.add(Activity(
        user_id=current_user.id,
        action="generate_report",
        description=f"Generated {payload.period} business report",
    ))
    db.commit()
    db.refresh(report)

    # Real event: report generated
    notification_service.notify_report(db, current_user.id, f"{payload.period} business")

    return _report_out(report)


@router.get("/reports", response_model=list[ReportOut])
def list_reports(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    reports = (
        db.query(BusinessReport)
        .filter(BusinessReport.user_id == current_user.id)
        .order_by(BusinessReport.created_at.desc())
        .limit(50)
        .all()
    )
    return [_report_out(r) for r in reports]


@router.get("/reports/{report_id}", response_model=ReportOut)
def get_report(
    report_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report = db.query(BusinessReport).filter(
        BusinessReport.id == report_id, BusinessReport.user_id == current_user.id
    ).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return _report_out(report)
