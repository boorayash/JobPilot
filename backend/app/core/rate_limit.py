from slowapi import Limiter
from slowapi.util import get_remote_address

# moving-window: a true sliding lookback, not a fixed reset boundary —
# no burst is possible at window edges, unlike the default fixed-window strategy.
limiter = Limiter(key_func=get_remote_address, strategy="moving-window")

# Centralized so every limit is visible and tunable in one place.
# Only LLM-calling endpoints are limited — cheap DB-only routes (matches, health)
# intentionally have no limit.
LLM_ENDPOINT_LIMIT = "5/15minute"   # routes that call the LLM (cost/abuse)
AUTH_ENDPOINT_LIMIT = "5/15minute"  # signup/login/reset (brute-force/spam)