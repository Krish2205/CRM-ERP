"""Add tracked background data import jobs.

Revision ID: 007_data_import_jobs
Revises: 006_configurable_workflows
"""
from alembic import op
import sqlalchemy as sa


revision = "007_data_import_jobs"
down_revision = "006_configurable_workflows"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "data_import_jobs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("entity_type", sa.String(length=40), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="queued"),
        sa.Column("total_rows", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("processed_rows", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("success_rows", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("failed_rows", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("source_rows", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("results", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_data_import_jobs_entity_type", "data_import_jobs", ["entity_type"])
    op.create_index("ix_data_import_jobs_status", "data_import_jobs", ["status"])


def downgrade() -> None:
    op.drop_index("ix_data_import_jobs_status", table_name="data_import_jobs")
    op.drop_index("ix_data_import_jobs_entity_type", table_name="data_import_jobs")
    op.drop_table("data_import_jobs")
