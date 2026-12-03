from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.db.base import Base


class Notification(Base):
    """Persistent, per-user notification. Survives restarts and redeploys."""
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(String(50), nullable=False)        # upload_success | upload_failed | ai_analysis | ai_chat | report | dataset_deleted | welcome | account
    title = Column(String(255), nullable=False)
    message = Column(String(1000), nullable=True)
    dataset_id = Column(Integer, nullable=True)      # optional link to a dataset
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", backref="notifications")

    __table_args__ = (
        Index("ix_notifications_user_read", "user_id", "is_read"),
    )
