"""Add shared CRM activities and reminders.

Revision ID: 005_shared_activities
Revises: 004_add_custom_field_definitions
"""
from alembic import op
import sqlalchemy as sa


revision = "005_shared_activities"
down_revision = "004_add_custom_field_definitions"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("lead_follow_ups") as batch_op:
        batch_op.alter_column("lead_id", existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column("entity_type", sa.String(length=50), nullable=False, server_default="lead"))
        batch_op.add_column(sa.Column("record_id", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("assigned_to", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("is_completed", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.execute("UPDATE lead_follow_ups SET record_id = CAST(lead_id AS VARCHAR(100)) WHERE lead_id IS NOT NULL")
    op.create_index("ix_lead_follow_ups_entity_type", "lead_follow_ups", ["entity_type"])
    op.create_index("ix_lead_follow_ups_record_id", "lead_follow_ups", ["record_id"])


def downgrade() -> None:
    op.drop_index("ix_lead_follow_ups_record_id", table_name="lead_follow_ups")
    op.drop_index("ix_lead_follow_ups_entity_type", table_name="lead_follow_ups")
    with op.batch_alter_table("lead_follow_ups") as batch_op:
        batch_op.drop_column("is_completed")
        batch_op.drop_column("assigned_to")
        batch_op.drop_column("record_id")
        batch_op.drop_column("entity_type")
        batch_op.alter_column("lead_id", existing_type=sa.Integer(), nullable=False)
