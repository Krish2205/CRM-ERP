import re

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.services.configuration_service import record_version
from app.schemas.custom_field import (
    CustomFieldDefinitionCreate,
    CustomFieldDefinitionResponse,
    CustomFieldDefinitionUpdate,
    CustomFieldValuesPayload,
    CustomFieldValuesResponse,
)
from app.services.custom_field_service import (
    get_custom_field_definitions,
    get_custom_field_values as read_custom_field_values,
    replace_custom_field_values as save_custom_field_values,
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
    return get_custom_field_definitions(
        db,
        _normalize_entity_type(entity_type),
        include_inactive=include_inactive,
    )


@router.post("/definitions", response_model=CustomFieldDefinitionResponse, status_code=status.HTTP_201_CREATED)
def create_custom_field_definition(
    payload: CustomFieldDefinitionCreate,
    db: Session = Depends(get_db),
):
    record_version(db, "Before custom field creation")
    definition = CustomFieldDefinition(**payload.model_dump())
    db.add(definition)
    try:
        db.flush()
        record_version(db, "Custom field created")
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
    merged = {key: getattr(definition, key) for key in CustomFieldDefinitionCreate.model_fields}
    merged.update({key: value for key, value in changes.items() if key in merged})
    try:
        CustomFieldDefinitionCreate.model_validate(merged)
    except ValidationError as error:
        raise HTTPException(422, detail="Invalid field settings or default value") from error
    record_version(db, "Before custom field update")
    for field, value in changes.items():
        setattr(definition, field, value)
    db.flush()
    record_version(db, "Custom field updated")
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
    return {
        "entity_type": normalized_type,
        "record_id": record_id,
        "values": read_custom_field_values(db, normalized_type, record_id),
    }


@router.put("/entities/{entity_type}/{record_id}/values", response_model=CustomFieldValuesResponse)
def replace_custom_field_values(
    entity_type: str,
    record_id: str,
    payload: CustomFieldValuesPayload,
    db: Session = Depends(get_db),
):
    normalized_type = _normalize_entity_type(entity_type)
    values = save_custom_field_values(db, normalized_type, record_id, payload.values)
    db.commit()
    return {
        "entity_type": normalized_type,
        "record_id": record_id,
        "values": values,
    }
