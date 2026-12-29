from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint

from app.db.base import Base


class CustomFieldDefinition(Base):
    __tablename__ = "custom_field_definitions"
    __table_args__ = (
        UniqueConstraint("entity_type", "field_key", name="uq_custom_field_entity_key"),
    )

    id = Column(Integer, primary_key=True)
    entity_type = Column(String(80), nullable=False, index=True)
    field_key = Column(String(64), nullable=False)
    label = Column(String(120), nullable=False)
    data_type = Column(String(20), nullable=False)
    is_required = Column(Boolean, nullable=False, default=False)
    options = Column(JSON, nullable=False, default=list)
    default_value = Column(JSON, nullable=True)
    placeholder = Column(String(200), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    sort_order = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)


class CustomFieldValue(Base):
    __tablename__ = "custom_field_values"
    __table_args__ = (
        UniqueConstraint("field_id", "entity_type", "record_id", name="uq_custom_field_record_value"),
    )

    id = Column(Integer, primary_key=True)
    field_id = Column(Integer, ForeignKey("custom_field_definitions.id", ondelete="CASCADE"), nullable=False, index=True)
    entity_type = Column(String(80), nullable=False, index=True)
    record_id = Column(String(100), nullable=False, index=True)
    value = Column(JSON, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
