"""Stripe billing endpoints."""

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.api.dependencies import get_current_user_id
from app.core.config import get_settings
from app.core.database import get_supabase

settings = get_settings()
router = APIRouter(prefix="/billing", tags=["billing"])

TIER_MAP = {
    settings.STRIPE_STARTER_PRICE_ID: "starter",
    settings.STRIPE_PRO_PRICE_ID: "pro",
    settings.STRIPE_AGENCY_PRICE_ID: "agency",
}


class CheckoutRequest(BaseModel):
    price_id: str
    success_url: str
    cancel_url: str


@router.post("/checkout")
def create_checkout(body: CheckoutRequest, user_id: str = Depends(get_current_user_id)):
    """Create a Stripe Checkout Session and return the URL."""
    stripe.api_key = settings.STRIPE_SECRET_KEY
    db = get_supabase()

    user = db.table("users").select("email,stripe_customer_id").eq("id", user_id).single().execute()
    if not user.data:
        raise HTTPException(status_code=404, detail="User not found")

    customer_id = user.data.get("stripe_customer_id")
    if not customer_id:
        # Create a new Stripe customer
        customer = stripe.Customer.create(email=user.data["email"], metadata={"user_id": user_id})
        customer_id = customer.id
        db.table("users").update({"stripe_customer_id": customer_id}).eq("id", user_id).execute()

    session = stripe.checkout.Session.create(
        customer=customer_id,
        mode="subscription",
        line_items=[{"price": body.price_id, "quantity": 1}],
        success_url=body.success_url,
        cancel_url=body.cancel_url,
        metadata={"user_id": user_id},
    )
    return {"checkout_url": session.url}


@router.post("/webhook")
async def stripe_webhook(request: Request):
    """Handle Stripe webhook events."""
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    stripe.api_key = settings.STRIPE_SECRET_KEY

    try:
        event = stripe.Webhook.construct_event(payload, sig, settings.STRIPE_WEBHOOK_SECRET)
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid Stripe signature")

    db = get_supabase()

    if event["type"] == "customer.subscription.created":
        _handle_subscription_change(event["data"]["object"], db, active=True)
    elif event["type"] == "customer.subscription.updated":
        _handle_subscription_change(event["data"]["object"], db, active=True)
    elif event["type"] == "customer.subscription.deleted":
        _handle_subscription_change(event["data"]["object"], db, active=False)

    return {"status": "ok"}


def _handle_subscription_change(subscription: dict, db, active: bool):
    customer_id = subscription["customer"]
    price_id = subscription["items"]["data"][0]["price"]["id"]
    tier = TIER_MAP.get(price_id, "free") if active else "free"

    db.table("users").update(
        {
            "subscription_tier": tier,
            "stripe_subscription_id": subscription["id"] if active else None,
        }
    ).eq("stripe_customer_id", customer_id).execute()
