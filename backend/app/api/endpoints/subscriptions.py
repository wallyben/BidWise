"""
Stripe subscription endpoints: checkout session, portal, webhook.
"""
import logging
from typing import Any

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])

PRICE_TIERS = {
    "starter": settings.STRIPE_STARTER_PRICE_ID,
    "pro": settings.STRIPE_PRO_PRICE_ID,
    "agency": settings.STRIPE_AGENCY_PRICE_ID,
}

TIER_NAMES = {
    "starter": "BidWise Starter",
    "pro": "BidWise Pro",
    "agency": "BidWise Agency",
}


@router.post("/checkout/{tier}")
def create_checkout_session(
    tier: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Create a Stripe Checkout session for the given subscription tier."""
    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment processing is not configured.",
        )
    if tier not in PRICE_TIERS:
        raise HTTPException(status_code=404, detail=f"Unknown tier: {tier}")

    price_id = PRICE_TIERS[tier]
    if not price_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Price ID for tier '{tier}' is not configured.",
        )

    stripe.api_key = settings.STRIPE_SECRET_KEY

    # Create or retrieve Stripe customer
    customer_id = current_user.stripe_customer_id
    if not customer_id:
        customer = stripe.Customer.create(
            email=current_user.email,
            name=current_user.full_name or current_user.email,
            metadata={"user_id": str(current_user.id)},
        )
        customer_id = customer.id
        current_user.stripe_customer_id = customer_id
        db.commit()

    session = stripe.checkout.Session.create(
        customer=customer_id,
        mode="subscription",
        line_items=[{"price": price_id, "quantity": 1}],
        success_url="http://localhost:3000/dashboard?subscription=success",
        cancel_url="http://localhost:3000/pricing?subscription=cancelled",
        subscription_data={
            "metadata": {"user_id": str(current_user.id), "tier": tier}
        },
    )

    return {"checkout_url": session.url, "session_id": session.id}


@router.post("/portal")
def create_billing_portal(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Any:
    """Create a Stripe Customer Portal session for managing the subscription."""
    if not settings.STRIPE_SECRET_KEY or not current_user.stripe_customer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active subscription found.",
        )

    stripe.api_key = settings.STRIPE_SECRET_KEY
    session = stripe.billing_portal.Session.create(
        customer=current_user.stripe_customer_id,
        return_url="http://localhost:3000/dashboard",
    )
    return {"portal_url": session.url}


@router.post("/webhook", include_in_schema=False)
async def stripe_webhook(request: Request, db: Session = Depends(get_db)) -> Any:
    """
    Handle Stripe webhook events to provision/deprovision subscriptions.
    Verifies signature using STRIPE_WEBHOOK_SECRET.
    """
    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Stripe not configured")

    stripe.api_key = settings.STRIPE_SECRET_KEY
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET
        )
    except (ValueError, stripe.error.SignatureVerificationError) as exc:
        logger.error("Webhook signature verification failed: %s", exc)
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    event_type = event["type"]
    data = event["data"]["object"]

    if event_type == "customer.subscription.created":
        _handle_subscription_created(data, db)
    elif event_type == "customer.subscription.updated":
        _handle_subscription_updated(data, db)
    elif event_type == "customer.subscription.deleted":
        _handle_subscription_deleted(data, db)
    elif event_type == "invoice.payment_failed":
        logger.warning("Payment failed for customer: %s", data.get("customer"))

    return {"received": True}


def _handle_subscription_created(subscription: dict, db: Session):
    user_id = subscription.get("metadata", {}).get("user_id")
    tier = subscription.get("metadata", {}).get("tier", "starter")
    if not user_id:
        return
    user = db.query(User).filter(User.id == user_id).first()
    if user:
        user.subscription_tier = tier
        user.subscription_active = True
        user.stripe_subscription_id = subscription["id"]
        db.commit()
        logger.info("Subscription created: user=%s tier=%s", user_id, tier)


def _handle_subscription_updated(subscription: dict, db: Session):
    sub_id = subscription["id"]
    user = db.query(User).filter(User.stripe_subscription_id == sub_id).first()
    if not user:
        return
    tier = subscription.get("metadata", {}).get("tier", user.subscription_tier)
    active = subscription["status"] in ("active", "trialing")
    user.subscription_tier = tier if active else "free"
    user.subscription_active = active
    db.commit()
    logger.info("Subscription updated: user=%s active=%s tier=%s", user.id, active, tier)


def _handle_subscription_deleted(subscription: dict, db: Session):
    sub_id = subscription["id"]
    user = db.query(User).filter(User.stripe_subscription_id == sub_id).first()
    if user:
        user.subscription_tier = "free"
        user.subscription_active = False
        db.commit()
        logger.info("Subscription cancelled: user=%s", user.id)
