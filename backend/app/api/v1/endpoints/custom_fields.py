import re

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.schemas.custom_field import (
    CustomFieldDefinitionCreate,
    CustomFieldDefinitionResponse,
    CustomFieldDefinitionUpdate,
    CustomFieldValuesPayload,
    CustomFieldValuesResponse,
    validate_custom_value,
)


router = APIRouter()


def _normalize_entity_type(value: str) -> str:
    normalized = value.strip().lower()
    if not re.fullmatch(r"[a-z][a-z0-9_.-]{1,79}", normalized):
        raise HTTPException(status_code=422, detail="Invalid entity type")
    return normalized


@router.get("/definitions", response_model=list[CustomFieldDefinitionResponse])
def list_custom_field_definitions(
    entity_type: str = Query(min_length=2, max_length=80),
    include_inactive: bool = False,
    db: Session = Depends(get_db),
):
    query = db.query(CustomFieldDefinition).filter(
        CustomFieldDefinition.entity_type == _normalize_entity_type(entity_type)
    )
    if not include_inactive:
        query = query.filter(CustomFieldDefinition.is_active.is_(True))
    return query.order_by(CustomFieldDefinition.sort_order, CustomFieldDefinition.id).all()


@router.post("/definitions", response_model=CustomFieldDefinitionResponse, status_code=status.HTTP_201_CREATED)
def create_custom_field_definition(
    payload: CustomFieldDefinitionCreate,
    db: Session = Depends(get_db),
):
    definition = CustomFieldDefinition(**payload.model_dump())
    db.add(definition)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="That field key already exists for this entity type") from error
    db.refresh(definition)
    return definition


@router.patch("/definitions/{definition_id}", response_model=CustomFieldDefinitionResponse)
def update_custom_field_definition(
    definition_id: int,
    payload: CustomFieldDefinitionUpdate,
    db: Session = Depends(get_db),
):
    definition = db.query(CustomFieldDefinition).filter(CustomFieldDefinition.id == definition_id).first()
    if definition is None:
        raise HTTPException(status_code=404, detail="Custom field definition not found")

    changes = payload.model_dump(exclude_unset=True)
    if "options" in changes and definition.data_type not in {"select", "multi_select"} and changes["options"]:
        raise HTTPException(status_code=422, detail="Only select fields can have options")
    if "options" in changes and definition.data_type in {"select", "multi_select"} and not changes["options"]:
        raise HTTPException(status_code=422, detail="Select fields require at least one option")
    if "options" in changes and definition.data_type in {"select", "multi_select"}:
        saved_values = db.query(CustomFieldValue.value).filter(
            CustomFieldValue.field_id == definition.id
        ).all()
        allowed = set(changes["options"])
        for (saved_value,) in saved_values:
            if saved_value is None:
                continue
            used = [saved_value] if definition.data_type == "select" else saved_value
            if not isinstance(used, list) or any(option not in allowed for option in used):
                raise HTTPException(
                    status_code=409,
                    detail="Existing records use choices that would be removed",
                )
    for field, value in changes.items():
        setattr(definition, field, value)
    db.commit()
    db.refresh(definition)
    return definition


@router.get("/entities/{entity_type}/{record_id}/values", response_model=CustomFieldValuesResponse)
def get_custom_field_values(
    entity_type: str,
    record_id: str,
    db: Session = Depends(get_db),
):
    normalized_type = _normalize_entity_type(entity_type)
    definitions = db.query(CustomFieldDefinition).filter(
        CustomFieldDefinition.entity_type == normalized_type,
        CustomFieldDefinition.is_active.is_(True),
    ).all()
    values = {
        row.field_id: row.value
        for row in db.query(CustomFieldValue).filter(
            CustomFieldValue.entity_type == normalized_type,
            CustomFieldValue.record_id == record_id,
        ).all()
    }
    return {
        "entity_type": normalized_type,
        "record_id": record_id,
        "values": {definition.field_key: values[definition.id] for definition in definitions if definition.id in values},
    }


@router.put("/entities/{entity_type}/{record_id}/values", response_model=CustomFieldValuesResponse)
def replace_custom_field_values(
    entity_type: str,
    record_id: str,
    payload: CustomFieldValuesPayload,
    db: Session = Depends(get_db),
):
    normalized_type = _normalize_entity_type(entity_type)
    definitions = db.query(CustomFieldDefinition).filter(
        CustomFieldDefinition.entity_type == normalized_type,
        CustomFieldDefinition.is_active.is_(True),
    ).order_by(CustomFieldDefinition.sort_order, CustomFieldDefinition.id).all()
    by_key = {definition.field_key: definition for definition in definitions}
    unknown_keys = sorted(set(payload.values) - set(by_key))
    if unknown_keys:
        raise HTTPException(status_code=422, detail=f"Unknown or inactive custom fields: {', '.join(unknown_keys)}")

    normalized_values = {}
    for definition in definitions:
        if definition.field_key not in payload.values:
            if definition.is_required:
                raise HTTPException(status_code=422, detail=f"{definition.label} is required")
            continue
        raw_value = payload.values.get(definition.field_key)
        try:
            normalized_values[definition.id] = validate_custom_value(definition, raw_value)
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error

    existing = {
        row.field_id: row
        for row in db.query(CustomFieldValue).filter(
            CustomFieldValue.entity_type == normalized_type,
            CustomFieldValue.record_id == record_id,
        ).all()
    }
    for field_id, value in normalized_values.items():
        row = existing.pop(field_id, None)
        if row is None:
            row = CustomFieldValue(field_id=field_id, entity_type=normalized_type, record_id=record_id)
            db.add(row)
        row.value = value
    for row in existing.values():
        db.delete(row)

    db.commit()
    return {
        "entity_type": normalized_type,
        "record_id": record_id,
        "values": {
            definition.field_key: normalized_values[definition.id]
            for definition in definitions
            if definition.id in normalized_values
        },
    }
