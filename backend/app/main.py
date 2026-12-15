from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import documents, schemas, settings as settings_router, webhooks
from app.services.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app_settings = get_settings()
origins = [o.strip() for o in app_settings.CORS_ORIGINS.split(",") if o.strip()] or ["*"]

app = FastAPI(
    title="DocuParse AI API",
    description="Production-grade AI Document Parser, Schema Validator & Signed Webhook Dispatch API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "docuparse-ai"}


app.include_router(documents.router, prefix="/api")
app.include_router(schemas.router, prefix="/api")
app.include_router(webhooks.router, prefix="/api")
app.include_router(settings_router.router, prefix="/api")
