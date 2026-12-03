"""
notification_service.py
Single place where persistent notifications are created from real system events.
Every function is safe to call from any route — failures never break the main flow.
"""
from __future__ import annotations

import logging
from sqlalchemy.orm import Session

from app.models.notification import Notification

logger = logging.getLogger(__name__)


def create_notification(
    db: Session,
    user_id: int,
    type: str,
    title: str,
    message: str | None = None,
    dataset_id: int | None = None,
) -> None:
    """Insert a notification and commit it. Called only after the main action succeeded."""
    try:
        n = Notification(
            user_id=user_id,
            type=type,
            title=title,
            message=message,
            dataset_id=dataset_id,
            is_read=False,
        )
        db.add(n)
        db.commit()
    except Exception as exc:
        db.rollback()
        # Never let a notification failure break the feature the user is using.
        logger.warning("Failed to create notification (%s): %s", type, exc)


# ── Event helpers ────────────────────────────────────────────────

def notify_upload_success(db: Session, user_id: int, filename: str, valid_rows: int, dataset_id: int) -> None:
    create_notification(
        db, user_id, "upload_success",
        title="Upload processed successfully",
        message=f"{filename}: {valid_rows} valid records imported and ready for analysis.",
        dataset_id=dataset_id,
    )


def notify_upload_failed(db: Session, user_id: int, filename: str, reason: str) -> None:
    create_notification(
        db, user_id, "upload_failed",
        title="Upload failed",
        message=f"{filename} could not be processed: {reason[:300]}",
    )


def notify_processing_complete(db: Session, user_id: int, filename: str, dataset_id: int) -> None:
    create_notification(
        db, user_id, "processing_complete",
        title="Data processing completed",
        message=f"Analysis is ready for {filename}. Open your dashboard to view the updated metrics.",
        dataset_id=dataset_id,
    )


def notify_ai_analysis(db: Session, user_id: int, insight_type: str, dataset_id: int | None) -> None:
    create_notification(
        db, user_id, "ai_analysis",
        title="AI analysis completed",
        message=f"Your {insight_type} report has been generated and saved to your insights history.",
        dataset_id=dataset_id,
    )


def notify_ai_chat(db: Session, user_id: int) -> None:
    create_notification(
        db, user_id, "ai_chat",
        title="AI Assistant answered your question",
        message="Your conversation with the AI business assistant was saved.",
    )


def notify_report(db: Session, user_id: int, report_type: str) -> None:
    create_notification(
        db, user_id, "report",
        title="Report generated",
        message=f"Your {report_type} report was generated successfully.",
    )


def notify_dataset_deleted(db: Session, user_id: int, filename: str) -> None:
    create_notification(
        db, user_id, "dataset_deleted",
        title="Dataset deleted",
        message=f"{filename} and all its records were removed from your account.",
    )


def notify_welcome(db: Session, user_id: int, name: str) -> None:
    create_notification(
        db, user_id, "welcome",
        title=f"Welcome to BusinessPulse AI, {name}!",
        message="Upload your first sales file to unlock analytics and AI insights.",
    )
