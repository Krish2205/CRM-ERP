from typing import Any, Dict

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.schemas.custom_field import validate_custom_value


def get_custom_field_definitions(db: Session, entity_type: str, *, include_inactive: bool = False):
    query = db.query(CustomFieldDefinition).filter(CustomFieldDefinition.entity_type == entity_type)
    if not include_inactive:
        query = query.filter(CustomFieldDefinition.is_active.is_(True))
    return query.order_by(CustomFieldDefinition.sort_order, CustomFieldDefinition.id).all()


def get_custom_field_values(db: Session, entity_type: str, record_id: str) -> Dict[str, Any]:
    definitions = get_custom_field_definitions(db, entity_type)
    saved_values = {
        row.field_id: row.value
        for row in db.query(CustomFieldValue).filter(
            CustomFieldValue.entity_type == entity_type,
            CustomFieldValue.record_id == str(record_id),
        ).all()
    }
    return {
        definition.field_key: saved_values[definition.id]
        for definition in definitions
        if definition.id in saved_values
    }


def replace_custom_field_values(
    db: Session,
    entity_type: str,
    record_id: str,
    values: Dict[str, Any],
) -> Dict[str, Any]:
    if not isinstance(values, dict):
        raise HTTPException(status_code=422, detail="Custom field values must be an object")

    definitions = get_custom_field_definitions(db, entity_type)
    by_key = {definition.field_key: definition for definition in definitions}
    unknown_keys = sorted(set(values) - set(by_key))
    if unknown_keys:
        raise HTTPException(status_code=422, detail=f"Unknown or inactive custom fields: {', '.join(unknown_keys)}")

    normalized = {}
    for definition in definitions:
        if definition.field_key not in values:
            if definition.is_required:
                raise HTTPException(status_code=422, detail=f"{definition.label} is required")
            continue
        try:
            normalized[definition.id] = validate_custom_value(definition, values[definition.field_key])
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error

    existing = {
        row.field_id: row
        for row in db.query(CustomFieldValue).filter(
            CustomFieldValue.entity_type == entity_type,
            CustomFieldValue.record_id == str(record_id),
        ).all()
    }
    for field_id, value in normalized.items():
        row = existing.pop(field_id, None)
        if row is None:
            row = CustomFieldValue(field_id=field_id, entity_type=entity_type, record_id=str(record_id))
            db.add(row)
        row.value = value
    for row in existing.values():
        db.delete(row)

    return {
        definition.field_key: normalized[definition.id]
        for definition in definitions
        if definition.id in normalized
    }
