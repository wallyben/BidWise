"""Authentication endpoints: register, login, me."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status, Depends

from app.core.database import get_supabase
from app.core.security import hash_password, verify_password, create_access_token
from app.api.dependencies import get_current_user_id
from app.schemas.auth import RegisterRequest, LoginRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest):
    db = get_supabase()

    # Check duplicate email
    existing = db.table("users").select("id").eq("email", body.email).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Email already registered")

    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    db.table("users").insert(
        {
            "id": user_id,
            "email": body.email,
            "hashed_password": hash_password(body.password),
            "full_name": body.full_name,
            "subscription_tier": "free",
            "created_at": now,
            "updated_at": now,
        }
    ).execute()

    token = create_access_token(subject=user_id)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest):
    db = get_supabase()
    result = db.table("users").select("*").eq("email", body.email).execute()
    if not result.data:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user = result.data[0]
    if not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token(subject=user["id"])
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserResponse)
def me(user_id: str = Depends(get_current_user_id)):
    db = get_supabase()
    result = db.table("users").select("*").eq("id", user_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="User not found")

    u = result.data
    return UserResponse(
        id=u["id"],
        email=u["email"],
        full_name=u.get("full_name", ""),
        subscription_tier=u.get("subscription_tier", "free"),
        created_at=u["created_at"],
    )
