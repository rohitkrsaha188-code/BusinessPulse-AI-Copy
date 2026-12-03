from pydantic import BaseModel, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime, date


class AIAnalyzeRequest(BaseModel):
    dataset_id: Optional[int] = None
    insight_type: str = "analysis"  # analysis | recommendations


class AIChatRequest(BaseModel):
    question: str
    dataset_id: Optional[int] = None


class AIInsightOut(BaseModel):
    id: int
    insight_type: str
    prompt: Optional[str]
    content: str
    created_at: datetime
    dataset_id: Optional[int]

    class Config:
        from_attributes = True


class AIChatResponse(BaseModel):
    answer: str
    sources: Optional[List[str]] = None


class SimulationRequest(BaseModel):
    """User-stated what-if assumptions, in percent."""

    dataset_id: Optional[int] = None
    price_change_pct: float = 0.0
    quantity_change_pct: float = 0.0
    cost_change_pct: float = 0.0

    @field_validator("price_change_pct", "quantity_change_pct", "cost_change_pct")
    @classmethod
    def within_bounds(cls, v: float) -> float:
        if v < -100 or v > 1000:
            raise ValueError("Changes must be between -100% and 1000%")
        return v


class ReportRequest(BaseModel):
    dataset_id: Optional[int] = None
    period: str = "weekly"  # weekly | monthly

    @field_validator("period")
    @classmethod
    def known_period(cls, v: str) -> str:
        if v not in ("weekly", "monthly"):
            raise ValueError("period must be 'weekly' or 'monthly'")
        return v


class ReportOut(BaseModel):
    id: int
    report_type: str
    title: Optional[str]
    period_start: Optional[date]
    period_end: Optional[date]
    content: str
    metrics: Dict[str, Any]
    dataset_id: Optional[int]
    created_at: datetime
