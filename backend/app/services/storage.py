"""
File storage service: S3 upload/download with Supabase Storage fallback.
"""
import logging
import uuid
from pathlib import Path
from typing import Optional

import boto3
from botocore.exceptions import ClientError, NoCredentialsError

from app.core.config import settings

logger = logging.getLogger(__name__)


def _get_s3_client():
    if not settings.AWS_ACCESS_KEY_ID:
        return None
    return boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
    )


def upload_file(file_bytes: bytes, filename: str, content_type: str = "application/octet-stream") -> str:
    """
    Upload file bytes to S3 and return the public URL.
    Falls back to a local storage mock when AWS is not configured.
    """
    key = f"uploads/{uuid.uuid4()}/{filename}"
    s3 = _get_s3_client()

    if s3 is None:
        # Mock: in development, save locally and return a fake URL
        local_path = Path("/tmp/bidwise_uploads") / key
        local_path.parent.mkdir(parents=True, exist_ok=True)
        local_path.write_bytes(file_bytes)
        logger.warning("S3 not configured – stored file locally at %s", local_path)
        return f"file://{local_path}"

    try:
        s3.put_object(
            Bucket=settings.S3_BUCKET_NAME,
            Key=key,
            Body=file_bytes,
            ContentType=content_type,
        )
        url = f"https://{settings.S3_BUCKET_NAME}.s3.{settings.AWS_REGION}.amazonaws.com/{key}"
        logger.info("Uploaded %s to S3: %s", filename, url)
        return url
    except (ClientError, NoCredentialsError) as exc:
        logger.error("S3 upload failed: %s", exc)
        raise RuntimeError(f"File upload failed: {exc}") from exc


def generate_presigned_url(key: str, expires_in: int = 3600) -> Optional[str]:
    """Generate a presigned URL for temporary access to a private S3 object."""
    s3 = _get_s3_client()
    if not s3:
        return None
    try:
        return s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.S3_BUCKET_NAME, "Key": key},
            ExpiresIn=expires_in,
        )
    except ClientError as exc:
        logger.error("Failed to generate presigned URL: %s", exc)
        return None
