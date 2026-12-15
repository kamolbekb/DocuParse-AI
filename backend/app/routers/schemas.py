from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import ExtractionSchema
from app.schemas import ExtractionSchemaOut, ExtractionSchemaUpdateRequest, SchemaFieldDef
from app.services.schema_generator import generate_json_schema, generate_pydantic_code

router = APIRouter(prefix="/schemas", tags=["schemas"])


def _to_schema_out(record: ExtractionSchema) -> ExtractionSchemaOut:
    fields = record.fields or []
    return ExtractionSchemaOut(
        id=record.id,
        doc_type=record.doc_type,  # type: ignore[arg-type]
        display_name=record.display_name,
        description=record.description,
        fields=[SchemaFieldDef.model_validate(f) for f in fields],
        json_schema=generate_json_schema(record.doc_type, fields),
        pydantic_code=generate_pydantic_code(record.doc_type, fields),
        updated_at=record.updated_at,
    )


@router.get("", response_model=list[ExtractionSchemaOut])
def list_schemas(db: Session = Depends(get_db)) -> list[ExtractionSchemaOut]:
    rows = db.query(ExtractionSchema).order_by(ExtractionSchema.doc_type.asc()).all()
    return [_to_schema_out(r) for r in rows]


@router.get("/{doc_type}", response_model=ExtractionSchemaOut)
def get_schema(doc_type: str, db: Session = Depends(get_db)) -> ExtractionSchemaOut:
    row = db.query(ExtractionSchema).filter(ExtractionSchema.doc_type == doc_type).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Schema not found for {doc_type}")
    return _to_schema_out(row)


@router.put("/{doc_type}", response_model=ExtractionSchemaOut)
def update_schema(
    doc_type: str,
    payload: ExtractionSchemaUpdateRequest,
    db: Session = Depends(get_db),
) -> ExtractionSchemaOut:
    row = db.query(ExtractionSchema).filter(ExtractionSchema.doc_type == doc_type).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Schema not found for {doc_type}")

    if payload.display_name is not None:
        row.display_name = payload.display_name
    if payload.description is not None:
        row.description = payload.description

    row.fields = [f.model_dump() for f in payload.fields]
    db.commit()
    db.refresh(row)
    return _to_schema_out(row)
