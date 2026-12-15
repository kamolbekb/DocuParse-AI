from typing import Any


TYPE_TO_JSON: dict[str, dict[str, Any]] = {
    "string": {"type": "string"},
    "number": {"type": "number"},
    "boolean": {"type": "boolean"},
    "date": {"type": "string", "format": "date"},
    "array": {"type": "array", "items": {"type": "string"}},
}

TYPE_TO_PYDANTIC: dict[str, str] = {
    "string": "str",
    "number": "float",
    "boolean": "bool",
    "date": "str",
    "array": "list[str]",
}

DOC_CLASS_NAMES: dict[str, str] = {
    "invoice": "InvoiceExtraction",
    "contract": "ContractExtraction",
    "resume": "ResumeExtraction",
}


def generate_json_schema(doc_type: str, fields: list[dict[str, Any]]) -> dict[str, Any]:
    """Generate a JSON Schema (2020-12) representation for the given document schema."""
    properties: dict[str, Any] = {}
    required: list[str] = []

    for field in fields:
        name = field["name"]
        data_type = field.get("data_type", "string")
        if doc_type == "invoice" and name == "line_items":
            prop: dict[str, Any] = {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "description": {"type": "string"},
                        "quantity": {"type": "number", "minimum": 0},
                        "unit_price": {"type": "number", "minimum": 0},
                        "total": {"type": "number", "minimum": 0},
                    },
                    "required": ["description", "quantity", "unit_price", "total"],
                },
            }
        elif doc_type == "resume" and name == "work_history":
            prop = {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "company": {"type": "string"},
                        "role": {"type": "string"},
                        "period": {"type": "string"},
                        "highlight": {"type": "string"},
                    },
                },
            }
        else:
            prop = dict(TYPE_TO_JSON.get(data_type, {"type": "string"}))

        if field.get("description"):
            prop["description"] = field["description"]
        properties[name] = prop
        if field.get("required"):
            required.append(name)

    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": DOC_CLASS_NAMES.get(doc_type, f"{doc_type.title()}Extraction"),
        "type": "object",
        "properties": properties,
        "required": required,
        "additionalProperties": False,
    }


def generate_pydantic_code(doc_type: str, fields: list[dict[str, Any]]) -> str:
    """Generate clean Pydantic v2 Python model code reflecting core + custom fields."""
    class_name = DOC_CLASS_NAMES.get(doc_type, f"{doc_type.title()}Extraction")
    lines: list[str] = [
        "from pydantic import BaseModel, ConfigDict, Field",
        "",
    ]

    if doc_type == "invoice":
        lines.extend([
            "class InvoiceLineItem(BaseModel):",
            "    description: str",
            "    quantity: float = Field(ge=0)",
            "    unit_price: float = Field(ge=0)",
            "    total: float = Field(ge=0)",
            "",
        ])
    elif doc_type == "resume":
        lines.extend([
            "class ResumeWorkHistory(BaseModel):",
            "    company: str",
            "    role: str",
            "    period: str",
            "    highlight: str = ''",
            "",
        ])

    lines.extend([
        f"class {class_name}(BaseModel):",
        '    model_config = ConfigDict(extra="allow")',
        "",
    ])

    for field in fields:
        name = field["name"]
        data_type = field.get("data_type", "string")
        req = bool(field.get("required"))
        desc = (field.get("description") or "").replace('"', '\\"')

        if doc_type == "invoice" and name == "line_items":
            py_type = "list[InvoiceLineItem]"
            default_expr = "default_factory=list"
        elif doc_type == "resume" and name == "work_history":
            py_type = "list[ResumeWorkHistory]"
            default_expr = "default_factory=list"
        else:
            py_type = TYPE_TO_PYDANTIC.get(data_type, "str")
            if data_type == "array":
                default_expr = "default_factory=list"
            elif req:
                default_expr = "..."
            elif data_type == "number":
                default_expr = "default=0.0"
            elif data_type == "boolean":
                default_expr = "default=False"
            else:
                default_expr = 'default=""'

        if desc:
            lines.append(f'    {name}: {py_type} = Field({default_expr}, description="{desc}")')
        else:
            lines.append(f"    {name}: {py_type} = Field({default_expr})")

    return "\n".join(lines)
