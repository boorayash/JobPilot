import string
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field

from app.core.constants import PREDEFINED_ROLES

# Lowercased so Foo@x.com and foo@x.com can never become two accounts.
NormalizedEmail = Annotated[EmailStr, AfterValidator(lambda v: v.strip().lower())]


def _check_password_strength(v: str) -> str:
    # ASCII sets on purpose: predictable, and easy for the frontend to mirror exactly.
    missing = []
    if not any(c in string.ascii_uppercase for c in v):
        missing.append("an uppercase letter")
    if not any(c in string.ascii_lowercase for c in v):
        missing.append("a lowercase letter")
    if not any(c in string.digits for c in v):
        missing.append("a number")
    if not any(c in string.punctuation for c in v):
        missing.append("a special character")
    if missing:
        raise ValueError("Password must contain " + ", ".join(missing))
    return v


# Used by signup and reset-password only. Login must NOT enforce these: it would
# reveal your rules to attackers, and it would lock out any account created
# under older rules.
# max_length stops someone sending a 10MB "password" to burn CPU in the hasher.
NewPassword = Annotated[
    str,
    Field(min_length=8, max_length=128),
    AfterValidator(_check_password_strength),
]


class SignupRequest(BaseModel):
    email: NormalizedEmail
    password: NewPassword


class LoginRequest(BaseModel):
    email: NormalizedEmail
    password: Annotated[str, Field(max_length=128)]  # no strength rules here, deliberately


class EmailRequest(BaseModel):
    email: NormalizedEmail


class VerifyEmailRequest(BaseModel):
    token: str


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: NewPassword

class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class RefreshRequest(BaseModel):
    refresh_token: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class MessageResponse(BaseModel):
    message: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    is_verified: bool
    preferred_roles: list[str]


def _validate_roles(roles: list[str]) -> list[str]:
    allowed = set(PREDEFINED_ROLES)
    seen: set[str] = set()
    cleaned: list[str] = []
    for role in roles:
        if role not in allowed:
            raise ValueError(f"Unsupported role: {role!r}")
        if role not in seen:
            seen.add(role)
            cleaned.append(role)
    return cleaned


class UpdatePreferredRolesRequest(BaseModel):
    preferred_roles: Annotated[list[str], AfterValidator(_validate_roles)]