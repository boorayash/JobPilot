from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
# from app.api.routes import health, resumes, jobs, matches
from app.core.config import settings
from app.core.rate_limit import limiter
from app.api.routes import health, resumes, jobs, matches, auth, ats, interview
from app.core.errors import register_exception_handlers
# from app.api.routes import health, resumes, jobs

app = FastAPI(title="JobPilot API")
register_exception_handlers(app)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(health.router, prefix="/api", tags=["health"])
app.include_router(resumes.router, prefix="/api", tags=["resumes"])
app.include_router(jobs.router, prefix="/api", tags=["jobs"])
app.include_router(matches.router, prefix="/api", tags=["matches"])
app.include_router(ats.router, prefix="/api", tags=["ats"])
app.include_router(interview.router, prefix="/api", tags=["interview"])

@app.get("/")
async def root():
    return {"message": "JobPilot API running"}