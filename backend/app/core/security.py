import hashlib
import hmac
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import settings

_hasher = PasswordHasher()

# Login verifies against this when the email doesn't exist, so "no such user"
# takes as long as "wrong password" and response time can't reveal which emails exist.
DUMMY_HASH = _hasher.hash("not-a-real-password")


class TokenError(Exception):
    """Token is invalid, expired, tampered with, or the wrong kind."""


# ---------- passwords ----------
def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, password)  # note: argon2 takes (hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


# ---------- tokens ----------
def _create_token(subject: str, token_type: str, expires_delta: timedelta, extra: dict | None = None) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": subject,
        "type": token_type,  # stops a refresh/verify/reset token being used as an access token
        "iat": now,
        "exp": now + expires_delta,
        **(extra or {}),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.jwt_algorithm],  # always an explicit allow-list
            options={"require": ["exp", "sub", "type"]},
        )
    except jwt.PyJWTError:
        raise TokenError()
    if payload["type"] != expected_type:
        raise TokenError()
    return payload


def create_access_token(user_id: str) -> str:
    return _create_token(user_id, "access", timedelta(minutes=settings.access_token_expire_minutes))


def create_refresh_token(user_id: str) -> str:
    return _create_token(user_id, "refresh", timedelta(days=settings.refresh_token_expire_days))


def create_verify_token(user_id: str) -> str:
    return _create_token(user_id, "verify", timedelta(hours=settings.verify_token_expire_hours))


# ---------- single-use reset tokens, without a DB table ----------
def _password_fingerprint(hashed_password: str) -> str:
    return hashlib.sha256(hashed_password.encode()).hexdigest()[:16]


def create_reset_token(user_id: str, hashed_password: str) -> str:
    # The token carries a fingerprint of the *current* password hash. Once the
    # password changes, the fingerprint no longer matches, so the link dies.
    return _create_token(
        user_id,
        "reset",
        timedelta(minutes=settings.reset_token_expire_minutes),
        {"pwd": _password_fingerprint(hashed_password)},
    )


def reset_token_matches_password(payload: dict, hashed_password: str) -> bool:
    return hmac.compare_digest(payload.get("pwd", ""), _password_fingerprint(hashed_password))