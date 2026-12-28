"""Add configurable custom field definitions and values.

Revision ID: 004_add_custom_field_definitions
Revises: 003_add_workspace_settings
"""
from alembic import op
import sqlalchemy as sa


revision = "004_add_custom_field_definitions"
down_revision = "003_add_workspace_settings"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "custom_field_definitions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("field_key", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=120), nullable=False),
        sa.Column("data_type", sa.String(length=20), nullable=False),
        sa.Column("is_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("options", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("entity_type", "field_key", name="uq_custom_field_entity_key"),
    )
    op.create_index("ix_custom_field_definitions_entity_type", "custom_field_definitions", ["entity_type"])

    op.create_table(
        "custom_field_values",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("field_id", sa.Integer(), nullable=False),
        sa.Column("entity_type", sa.String(length=80), nullable=False),
        sa.Column("record_id", sa.String(length=100), nullable=False),
        sa.Column("value", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["field_id"], ["custom_field_definitions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("field_id", "entity_type", "record_id", name="uq_custom_field_record_value"),
    )
    op.create_index("ix_custom_field_values_field_id", "custom_field_values", ["field_id"])
    op.create_index("ix_custom_field_values_entity_type", "custom_field_values", ["entity_type"])
    op.create_index("ix_custom_field_values_record_id", "custom_field_values", ["record_id"])


def downgrade() -> None:
    op.drop_index("ix_custom_field_values_record_id", table_name="custom_field_values")
    op.drop_index("ix_custom_field_values_entity_type", table_name="custom_field_values")
    op.drop_index("ix_custom_field_values_field_id", table_name="custom_field_values")
    op.drop_table("custom_field_values")
    op.drop_index("ix_custom_field_definitions_entity_type", table_name="custom_field_definitions")
    op.drop_table("custom_field_definitions")
