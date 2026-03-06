"""FastAPI dependency injection helpers."""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from app.core.security import decode_access_token
from app.core.database import get_supabase

bearer = HTTPBearer()


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
) -> str:
    """Extract and validate the JWT, return the user_id (sub claim)."""
    token = credentials.credentials
    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return user_id


def require_subscription(tier: str):
    """Factory: returns a dependency that enforces a minimum subscription tier."""
    tier_order = {"free": 0, "starter": 1, "pro": 2, "agency": 3}

    def _check(user_id: str = Depends(get_current_user_id)) -> str:
        db = get_supabase()
        row = db.table("users").select("subscription_tier").eq("id", user_id).single().execute()
        if not row.data:
            raise HTTPException(status_code=404, detail="User not found")
        user_tier = row.data.get("subscription_tier", "free")
        if tier_order.get(user_tier, 0) < tier_order.get(tier, 0):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This feature requires a {tier} subscription or higher.",
            )
        return user_id

    return _check
