"""Add persisted workspace configuration.

Revision ID: 003_add_workspace_settings
Revises: 002_add_industry_grade_bom_features
"""
from alembic import op
import sqlalchemy as sa


revision = "003_add_workspace_settings"
down_revision = "002_add_industry_grade_bom_features"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workspace_settings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("industry_profile", sa.String(length=100), nullable=False, server_default="general"),
        sa.Column("currency_code", sa.String(length=3), nullable=False, server_default="INR"),
        sa.Column("locale", sa.String(length=20), nullable=False, server_default="en-IN"),
        sa.Column("timezone", sa.String(length=80), nullable=False, server_default="UTC"),
        sa.Column("terminology", sa.JSON(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("workspace_settings")
