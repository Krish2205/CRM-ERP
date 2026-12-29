"""Portable workspace preferences and custom-field definitions."""
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.configuration_version import ConfigurationVersion
from app.models.configuration_list import ConfigurationList
from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.models.workspace import WorkspaceSettings
from app.schemas.custom_field import CustomFieldDefinitionCreate
from app.schemas.workspace import WorkspaceSettingsPayload


class PortableField(CustomFieldDefinitionCreate):
    is_active: bool = True


class PortableList(BaseModel):
    key: str = Field(min_length=2, max_length=80, pattern=r"^[a-z][a-z0-9_]+$")
    name: str = Field(min_length=1, max_length=120)
    values: list[str] = Field(min_length=1, max_length=500)
    is_active: bool = True

    @field_validator("values")
    @classmethod
    def normalize_values(cls, values):
        values = [v.strip() for v in values]
        if any(not v or len(v) > 200 for v in values) or len(set(values)) != len(values):
            raise ValueError("Choices must be unique, non-empty and at most 200 characters")
        return values


class ConfigurationPackage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    format_version: int = Field(default=1, ge=1, le=1)
    workspace: WorkspaceSettingsPayload
    fields: list[PortableField] = Field(default_factory=list, max_length=2000)
    lists: list[PortableList] = Field(default_factory=list, max_length=500)


def export_configuration(db):
    workspace = db.get(WorkspaceSettings, 1)
    settings = WorkspaceSettingsPayload.model_validate(
        {key: getattr(workspace, key) for key in WorkspaceSettingsPayload.model_fields}
    ) if workspace else WorkspaceSettingsPayload()
    fields = [
        {key: getattr(row, key) for key in PortableField.model_fields}
        for row in db.query(CustomFieldDefinition).order_by(
            CustomFieldDefinition.entity_type, CustomFieldDefinition.sort_order, CustomFieldDefinition.id
        ).all()
    ]
    lists = [{key: getattr(row, key) for key in PortableList.model_fields}
             for row in db.query(ConfigurationList).order_by(ConfigurationList.key).all()]
    return ConfigurationPackage(workspace=settings, fields=fields, lists=lists).model_dump()


def record_version(db, label):
    db.add(ConfigurationVersion(label=label[:200], payload=export_configuration(db)))


def apply_configuration(db, package, label):
    keys = [(f.entity_type, f.field_key) for f in package.fields]
    if len(set(keys)) != len(keys):
        raise HTTPException(422, detail="Duplicate field keys in configuration")
    if len({item.key for item in package.lists}) != len(package.lists):
        raise HTTPException(422, detail="Duplicate list keys in configuration")
    existing = {(f.entity_type, f.field_key): f for f in db.query(CustomFieldDefinition).all()}
    for field in package.fields:
        row = existing.get((field.entity_type, field.field_key))
        if row and row.data_type != field.data_type:
            raise HTTPException(409, detail=f"Field type differs for {field.entity_type}.{field.field_key}")
        if row and field.data_type in {"select", "multi_select"}:
            for (value,) in db.query(CustomFieldValue.value).filter_by(field_id=row.id):
                if value is None:
                    continue
                values = [value] if field.data_type == "select" else value
                if not isinstance(values, list) or any(v not in field.options for v in values):
                    raise HTTPException(409, detail=f"Existing records use other choices for {field.field_key}")
    record_version(db, "Before " + label)
    workspace = db.get(WorkspaceSettings, 1)
    if workspace is None:
        workspace = WorkspaceSettings(id=1)
        db.add(workspace)
    for key, value in package.workspace.model_dump().items():
        setattr(workspace, key, value)
    for field in package.fields:
        row = existing.get((field.entity_type, field.field_key))
        if row is None:
            db.add(CustomFieldDefinition(**field.model_dump()))
        else:
            for key in ("label", "is_required", "options", "is_active", "sort_order", "default_value", "placeholder"):
                setattr(row, key, getattr(field, key))
    lists = {row.key: row for row in db.query(ConfigurationList).all()}
    for item in package.lists:
        row = lists.get(item.key)
        if row is None:
            db.add(ConfigurationList(**item.model_dump()))
        else:
            for key in ("name", "values", "is_active"):
                setattr(row, key, getattr(item, key))
    db.flush()
    record_version(db, label)
    db.commit()
