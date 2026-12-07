from app.core.config import settings

# STUB for Phase B: prints instead of sending. Phase C swaps in Resend and only
# this file changes. Remove the token printing then, since tokens are secrets.


def send_verification_email(to_email: str, token: str) -> None:
    link = f"{settings.frontend_url}/verify-email?token={token}"
    print(f"\n[EMAIL STUB] Verification -> {to_email}\n  Link:  {link}\n  Token: {token}\n", flush=True)


def send_password_reset_email(to_email: str, token: str) -> None:
    link = f"{settings.frontend_url}/reset-password?token={token}"
    print(f"\n[EMAIL STUB] Password reset -> {to_email}\n  Link:  {link}\n  Token: {token}\n", flush=True)