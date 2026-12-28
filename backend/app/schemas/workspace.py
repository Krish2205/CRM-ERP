import re
from typing import Dict

from pydantic import BaseModel, ConfigDict, Field, field_validator


class WorkspaceSettingsPayload(BaseModel):
    model_config = ConfigDict(extra="forbid")

    industry_profile: str = Field(default="general", min_length=1, max_length=100)
    currency_code: str = Field(default="INR", min_length=3, max_length=3)
    locale: str = Field(default="en-IN", min_length=2, max_length=20)
    timezone: str = Field(default="UTC", min_length=1, max_length=80)
    terminology: Dict[str, str] = Field(default_factory=dict)

    @field_validator("industry_profile", "locale", "timezone")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Value cannot be blank")
        return value

    @field_validator("locale")
    @classmethod
    def validate_locale(cls, value: str) -> str:
        value = value.strip().replace("_", "-")
        if not re.fullmatch(r"[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*", value):
            raise ValueError("Locale must use a language tag such as en or en-GB")
        return value

    @field_validator("currency_code")
    @classmethod
    def normalize_currency_code(cls, value: str) -> str:
        value = value.strip().upper()
        if len(value) != 3 or not value.isalpha():
            raise ValueError("Currency code must be three letters")
        return value

    @field_validator("terminology")
    @classmethod
    def validate_terminology(cls, value: Dict[str, str]) -> Dict[str, str]:
        normalized = {}
        for key, label in value.items():
            key = key.strip()
            label = label.strip()
            if not key or len(key) > 80:
                raise ValueError("Terminology keys must contain 1 to 80 characters")
            if not label or len(label) > 100:
                raise ValueError("Terminology labels must contain 1 to 100 characters")
            normalized[key] = label
        return normalized


class WorkspaceSettingsResponse(WorkspaceSettingsPayload):
    pass
