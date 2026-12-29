import re
import math
from datetime import date
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


CustomFieldType = Literal["text", "number", "date", "boolean", "select", "multi_select"]


class CustomFieldDefinitionBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entity_type: str = Field(min_length=2, max_length=80)
    field_key: str = Field(min_length=2, max_length=64)
    label: str = Field(min_length=1, max_length=120)
    data_type: CustomFieldType
    is_required: bool = False
    options: List[str] = Field(default_factory=list, max_length=100)
    default_value: Any = None
    placeholder: Optional[str] = Field(default=None, max_length=200)
    sort_order: int = Field(default=0, ge=0, le=10000)

    @field_validator("entity_type")
    @classmethod
    def normalize_entity_type(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(r"[a-z][a-z0-9_.-]{1,79}", value):
            raise ValueError("Entity type must start with a letter and use letters, numbers, dots, dashes, or underscores")
        return value

    @field_validator("field_key")
    @classmethod
    def normalize_field_key(cls, value: str) -> str:
        value = value.strip().lower()
        if not re.fullmatch(r"[a-z][a-z0-9_]{1,63}", value):
            raise ValueError("Field key must start with a letter and use letters, numbers, and underscores")
        return value

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Label cannot be blank")
        return value

    @field_validator("options")
    @classmethod
    def normalize_options(cls, value: List[str]) -> List[str]:
        normalized = [option.strip() for option in value]
        if any(not option for option in normalized):
            raise ValueError("Options cannot be blank")
        if len(set(normalized)) != len(normalized):
            raise ValueError("Options must be unique")
        return normalized

    @model_validator(mode="after")
    def validate_type_options(self):
        if self.data_type in {"select", "multi_select"} and not self.options:
            raise ValueError("Select fields require at least one option")
        if self.data_type not in {"select", "multi_select"} and self.options:
            raise ValueError("Only select fields can have options")
        if self.default_value is not None:
            validate_custom_value(self, self.default_value)
        return self


class CustomFieldDefinitionCreate(CustomFieldDefinitionBase):
    pass


class CustomFieldDefinitionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    label: Optional[str] = Field(default=None, min_length=1, max_length=120)
    is_required: Optional[bool] = None
    options: Optional[List[str]] = Field(default=None, max_length=100)
    default_value: Any = None
    placeholder: Optional[str] = Field(default=None, max_length=200)
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(default=None, ge=0, le=10000)

    @field_validator("label")
    @classmethod
    def normalize_label(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("Label cannot be blank")
        return value

    @field_validator("options")
    @classmethod
    def normalize_options(cls, value: Optional[List[str]]) -> Optional[List[str]]:
        if value is None:
            return None
        normalized = [option.strip() for option in value]
        if any(not option for option in normalized) or len(set(normalized)) != len(normalized):
            raise ValueError("Options must be non-empty and unique")
        return normalized


class CustomFieldDefinitionResponse(CustomFieldDefinitionBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_active: bool


class CustomFieldValuesPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    values: Dict[str, Any]


class CustomFieldValuesResponse(BaseModel):
    entity_type: str
    record_id: str
    values: Dict[str, Any]


def validate_custom_value(definition, value: Any) -> Any:
    data_type = definition.data_type
    if value is None:
        if definition.is_required:
            raise ValueError(f"{definition.label} is required")
        return None

    if data_type == "text" and isinstance(value, str):
        if definition.is_required and not value.strip():
            raise ValueError(f"{definition.label} is required")
        return value
    if data_type == "number" and isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value):
        return value
    if data_type == "boolean" and isinstance(value, bool):
        return value
    if data_type == "date" and isinstance(value, str):
        try:
            date.fromisoformat(value)
            return value
        except ValueError:
            pass
    if data_type == "select" and isinstance(value, str) and value in definition.options:
        return value
    if data_type == "multi_select" and isinstance(value, list):
        if definition.is_required and not value:
            raise ValueError(f"{definition.label} is required")
        if not all(isinstance(option, str) and option in definition.options for option in value) or len(set(value)) != len(value):
            raise ValueError(f"{definition.label} must contain valid, unique choices")
        return value
    raise ValueError(f"{definition.label} must be a valid {data_type} value")
