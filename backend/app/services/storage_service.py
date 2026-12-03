"""
storage_service.py
Abstracts file storage: local disk (dev) or AWS S3 (production).
All upload/preview/delete paths go through this service so switching
to S3 requires no changes anywhere else.
"""
from __future__ import annotations

import io
import logging
import os
from typing import Optional

from app.core.config import settings

logger = logging.getLogger(__name__)


def _s3_client():
    """Lazily create a boto3 client (works for AWS S3 and Supabase Storage).
    Returns None if not configured."""
    if not (settings.AWS_S3_BUCKET and settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY):
        return None
    import boto3
    from botocore.config import Config as BotoConfig
    kwargs = dict(
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        config=BotoConfig(signature_version="s3v4", retries={"max_attempts": 3}),
    )
    # Supabase Storage exposes an S3-compatible endpoint
    if settings.S3_ENDPOINT_URL:
        kwargs["endpoint_url"] = settings.S3_ENDPOINT_URL
    return boto3.client("s3", **kwargs)


def _using_s3() -> bool:
    return settings.FILE_STORAGE == "s3" and _s3_client() is not None


def save_file(file_content: bytes, stored_name: str) -> str:
    """
    Persist an uploaded file. Returns the storage key/name.
    Local mode: writes to the uploads dir and returns the file path.
    S3 mode: uploads to the bucket and returns the S3 key.
    """
    if _using_s3():
        client = _s3_client()
        client.put_object(
            Bucket=settings.AWS_S3_BUCKET,
            Key=stored_name,
            Body=file_content,
        )
        logger.info("Stored %s in S3 bucket %s", stored_name, settings.AWS_S3_BUCKET)
        return stored_name

    # Local mode
    dest = os.path.join(settings.upload_dir, stored_name)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "wb") as f:
        f.write(file_content)
    return dest


def read_file(stored_name: str) -> Optional[bytes]:
    """Return the file content, from S3 or local disk. None if unavailable."""
    if _using_s3():
        try:
            client = _s3_client()
            resp = client.get_object(
                Bucket=settings.AWS_S3_BUCKET,
                Key=stored_name,
            )
            return resp["Body"].read()
        except Exception as exc:
            logger.warning("S3 read failed for %s: %s", stored_name, exc)
            return None

    # Local mode: stored_name may be a path or a bare filename
    path = stored_name if os.path.isabs(stored_name) else os.path.join(settings.upload_dir, stored_name)
    if os.path.exists(path):
        with open(path, "rb") as f:
            return f.read()
    return None


def file_exists(stored_name: str) -> bool:
    if _using_s3():
        try:
            client = _s3_client()
            client.head_object(Bucket=settings.AWS_S3_BUCKET, Key=stored_name)
            return True
        except Exception:
            return False
    path = stored_name if os.path.isabs(stored_name) else os.path.join(settings.upload_dir, stored_name)
    return os.path.exists(path)


def delete_file(stored_name: str) -> None:
    """Best-effort removal of a stored file."""
    if _using_s3():
        try:
            client = _s3_client()
            client.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=stored_name)
        except Exception as exc:
            logger.warning("S3 delete failed for %s: %s", stored_name, exc)
        return
    path = stored_name if os.path.isabs(stored_name) else os.path.join(settings.upload_dir, stored_name)
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError as exc:
        logger.warning("Local delete failed for %s: %s", path, exc)


def storage_mode() -> str:
    """Human-readable current mode, for health/admin reporting."""
    if _using_s3():
        where = settings.S3_ENDPOINT_URL or "AWS S3"
        return f"s3:{settings.AWS_S3_BUCKET} ({where})"
    return f"local:{settings.upload_dir}"
