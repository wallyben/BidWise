"""AWS S3 storage helpers for blueprint images."""

import io
import boto3
from botocore.exceptions import ClientError
from loguru import logger

from app.core.config import get_settings

settings = get_settings()


def _s3_client():
    return boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
    )


def upload_bytes(data: bytes, key: str, content_type: str = "image/png") -> str:
    """Upload bytes to S3 and return the public URL."""
    client = _s3_client()
    try:
        client.put_object(
            Bucket=settings.S3_BUCKET,
            Key=key,
            Body=data,
            ContentType=content_type,
        )
        url = f"https://{settings.S3_BUCKET}.s3.{settings.AWS_REGION}.amazonaws.com/{key}"
        logger.info(f"Uploaded {key} to S3")
        return url
    except ClientError as e:
        logger.error(f"S3 upload failed: {e}")
        raise


def generate_presigned_url(key: str, expires_in: int = 3600) -> str:
    """Generate a pre-signed GET URL for a private object."""
    client = _s3_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.S3_BUCKET, "Key": key},
        ExpiresIn=expires_in,
    )
