"""
Run once to create tables from the models:  python -m scripts.create_tables
Switch to Alembic migrations once the schema stabilizes past week 2-3.
"""
import asyncio
from app.db.session import engine
from app.db.base import Base
from app.models import models  # noqa: F401 — import so models register on Base.metadata


async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Tables created.")


if __name__ == "__main__":
    asyncio.run(main())
