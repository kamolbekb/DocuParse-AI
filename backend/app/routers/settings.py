from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import AppSettings
from app.schemas import LlmSettingsOut, LlmSettingsUpdateRequest
from app.services.llm_extractor import resolve_active_llm

router = APIRouter(prefix="/settings", tags=["settings"])


def _mask_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 8:
        return "•" * len(key)
    return f"{key[:4]}••••{key[-4:]}"


def _get_or_create_settings(db: Session) -> AppSettings:
    row = db.query(AppSettings).filter(AppSettings.id == 1).first()
    if not row:
        row = AppSettings(id=1, llm_provider="auto")
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _build_out(row: AppSettings) -> LlmSettingsOut:
    env = get_settings()
    openai_key = row.openai_api_key or env.OPENAI_API_KEY
    anthropic_key = row.anthropic_api_key or env.ANTHROPIC_API_KEY
    gemini_key = row.gemini_api_key or env.GEMINI_API_KEY
    provider_pref = row.llm_provider or env.LLM_PROVIDER or "auto"
    model_pref = row.llm_model or env.LLM_MODEL

    active_provider, _, active_model = resolve_active_llm(
        llm_provider=provider_pref,
        openai_key=openai_key,
        anthropic_key=anthropic_key,
        gemini_key=gemini_key,
        llm_model=model_pref,
    )
    return LlmSettingsOut(
        llm_provider=provider_pref,  # type: ignore[arg-type]
        active_provider=active_provider,
        active_model=active_model,
        has_openai_key=bool(openai_key),
        has_anthropic_key=bool(anthropic_key),
        has_gemini_key=bool(gemini_key),
        openai_key_masked=_mask_key(openai_key),
        anthropic_key_masked=_mask_key(anthropic_key),
        gemini_key_masked=_mask_key(gemini_key),
        llm_model=model_pref,
        updated_at=row.updated_at,
    )


@router.get("/llm", response_model=LlmSettingsOut)
def get_llm_settings(db: Session = Depends(get_db)) -> LlmSettingsOut:
    return _build_out(_get_or_create_settings(db))


@router.put("/llm", response_model=LlmSettingsOut)
def update_llm_settings(
    payload: LlmSettingsUpdateRequest,
    db: Session = Depends(get_db),
) -> LlmSettingsOut:
    row = _get_or_create_settings(db)
    row.llm_provider = payload.llm_provider
    row.llm_model = payload.llm_model.strip()

    if payload.openai_api_key is not None:
        row.openai_api_key = payload.openai_api_key.strip()
    if payload.anthropic_api_key is not None:
        row.anthropic_api_key = payload.anthropic_api_key.strip()
    if payload.gemini_api_key is not None:
        row.gemini_api_key = payload.gemini_api_key.strip()

    db.commit()
    db.refresh(row)
    return _build_out(row)
