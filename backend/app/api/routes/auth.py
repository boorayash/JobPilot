from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import PREDEFINED_ROLES
from app.core.rate_limit import AUTH_ENDPOINT_LIMIT, limiter
from app.core.security import (
    DUMMY_HASH,
    TokenError,
    create_access_token,
    create_refresh_token,
    create_reset_token,
    create_verify_token,
    decode_token,
    hash_password,
    reset_token_matches_password,
    verify_password,
)
from app.db.session import get_db
from app.models.models import User
from app.schemas.auth import (
    EmailRequest,
    LoginRequest,
    MessageResponse,
    RefreshRequest,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UpdatePreferredRolesRequest,
    UserResponse,
    VerifyEmailRequest,
)
from app.services.email_service import send_password_reset_email, send_verification_email

router = APIRouter(prefix="/auth", tags=["auth"])

INVALID_VERIFY_LINK = "Invalid or expired verification link"
INVALID_RESET_LINK = "Invalid or expired reset link"


async def _get_user_by_email(db: AsyncSession, email: str) -> User | None:
    return await db.scalar(select(User).where(User.email == email))


def _token_pair(user_id: str) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(user_id),
        refresh_token=create_refresh_token(user_id),
    )


@router.post("/signup", response_model=MessageResponse, status_code=201)
@limiter.limit(AUTH_ENDPOINT_LIMIT)
async def signup(
    request: Request,
    payload: SignupRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    if await _get_user_by_email(db, payload.email):
        raise HTTPException(409, "An account with this email already exists")

    # Hashing is deliberately slow CPU work. Run it in a thread so it doesn't
    # freeze the event loop for every other request while it runs.
    hashed = await run_in_threadpool(hash_password, payload.password)

    user = User(email=payload.email, hashed_password=hashed)
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:  # two simultaneous signups with the same email: the DB unique constraint wins
        await db.rollback()
        raise HTTPException(409, "An account with this email already exists")
    await db.refresh(user)

    background_tasks.add_task(send_verification_email, user.email, create_verify_token(user.id))
    return MessageResponse(message="Account created. Check your email to verify your account.")


@router.post("/verify-email", response_model=MessageResponse)
async def verify_email(payload: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    try:
        data = decode_token(payload.token, "verify")
    except TokenError:
        raise HTTPException(400, INVALID_VERIFY_LINK)

    user = await db.get(User, data["sub"])
    if user is None:
        raise HTTPException(400, INVALID_VERIFY_LINK)

    if not user.is_verified:  # idempotent: clicking the link twice is harmless
        user.is_verified = True
        await db.commit()
    return MessageResponse(message="Email verified. You can now log in.")


@router.post("/resend-verification", response_model=MessageResponse)
@limiter.limit(AUTH_ENDPOINT_LIMIT)
async def resend_verification(
    request: Request,
    payload: EmailRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    user = await _get_user_by_email(db, payload.email)
    if user and not user.is_verified:
        background_tasks.add_task(send_verification_email, user.email, create_verify_token(user.id))
    # Same response whether or not the email exists, so this can't be used to probe for accounts.
    return MessageResponse(message="If that account exists and is unverified, a new verification email has been sent.")


@router.post("/login", response_model=TokenResponse)
@limiter.limit(AUTH_ENDPOINT_LIMIT)
async def login(request: Request, payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await _get_user_by_email(db, payload.email)

    # Always run one hash verification, even for unknown emails (see DUMMY_HASH).
    valid = await run_in_threadpool(
        verify_password, payload.password, user.hashed_password if user else DUMMY_HASH
    )
    if user is None or not valid:
        raise HTTPException(401, "Invalid email or password")  # one message for both cases

    if not user.is_verified:
        raise HTTPException(403, "Please verify your email before logging in")

    return _token_pair(user.id)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)):
    try:
        data = decode_token(payload.refresh_token, "refresh")
    except TokenError:
        raise HTTPException(401, "Invalid or expired refresh token")

    user = await db.get(User, data["sub"])
    if user is None:
        raise HTTPException(401, "Invalid or expired refresh token")
    return _token_pair(user.id)


@router.post("/forgot-password", response_model=MessageResponse)
@limiter.limit(AUTH_ENDPOINT_LIMIT)
async def forgot_password(
    request: Request,
    payload: EmailRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    user = await _get_user_by_email(db, payload.email)
    if user:
        token = create_reset_token(user.id, user.hashed_password)
        background_tasks.add_task(send_password_reset_email, user.email, token)
    return MessageResponse(message="If an account with that email exists, a reset link has been sent.")


@router.post("/reset-password", response_model=MessageResponse)
async def reset_password(payload: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    try:
        data = decode_token(payload.token, "reset")
    except TokenError:
        raise HTTPException(400, INVALID_RESET_LINK)

    user = await db.get(User, data["sub"])
    if user is None or not reset_token_matches_password(data, user.hashed_password):
        raise HTTPException(400, INVALID_RESET_LINK)  # also catches an already-used link

    user.hashed_password = await run_in_threadpool(hash_password, payload.new_password)
    user.is_verified = True  # they just proved they control this inbox
    await db.commit()
    return MessageResponse(message="Password updated. You can now log in.")


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/roles")
async def list_predefined_roles():
    return {"roles": PREDEFINED_ROLES}


@router.patch("/me/roles", response_model=UserResponse)
async def update_preferred_roles(
    payload: UpdatePreferredRolesRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.preferred_roles = payload.preferred_roles
    await db.commit()
    await db.refresh(current_user)
    return current_user