from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class BusinessReport(Base):
    """A generated weekly/monthly report: figures computed in Python, prose by Gemini."""

    __tablename__ = "business_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=True, index=True)

    report_type = Column(String(20), nullable=False)  # weekly | monthly
    period_start = Column(Date, nullable=True)
    period_end = Column(Date, nullable=True)
    title = Column(String(255), nullable=True)

    # metrics_json is the source of truth for every number; content is the narrative.
    metrics_json = Column(Text, nullable=False)
    content = Column(Text, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="reports")