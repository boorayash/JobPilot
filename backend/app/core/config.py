from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    database_url: str
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    embedding_model: str = "all-MiniLM-L6-v2"
    cors_origins: str = "http://localhost:5173"

    # Auth. secret_key has no default on purpose: the app refuses to start without one.
    cookie_secure: bool = False  # set COOKIE_SECURE=true in production (HTTPS only)
    secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    verify_token_expire_hours: int = 24
    reset_token_expire_minutes: int = 30
    frontend_url: str = "http://localhost:5173"  # base URL used to build email links

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()