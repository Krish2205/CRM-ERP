"""Add configurable CRM pipelines and stage automation rules.

Revision ID: 006_configurable_workflows
Revises: 005_shared_activities
"""
from alembic import op
import sqlalchemy as sa


revision = "006_configurable_workflows"
down_revision = "005_shared_activities"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "crm_workflow_pipelines",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("entity_type", sa.String(length=50), nullable=False, server_default="lead"),
        sa.Column("stages", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_crm_workflow_pipelines_entity_type", "crm_workflow_pipelines", ["entity_type"])
    op.create_table(
        "crm_workflow_rules",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("pipeline_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("from_stage", sa.String(length=120), nullable=True),
        sa.Column("to_stage", sa.String(length=120), nullable=False),
        sa.Column("action_type", sa.String(length=40), nullable=False, server_default="create_activity"),
        sa.Column("action_config", sa.Text(), nullable=False, server_default="{}"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=True, server_default=sa.func.now()),
        sa.ForeignKeyConstraint(["pipeline_id"], ["crm_workflow_pipelines.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_crm_workflow_rules_pipeline_id", "crm_workflow_rules", ["pipeline_id"])
    with op.batch_alter_table("leads") as batch_op:
        batch_op.add_column(sa.Column("workflow_pipeline_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_leads_workflow_pipeline_id",
            "crm_workflow_pipelines",
            ["workflow_pipeline_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index("ix_leads_workflow_pipeline_id", ["workflow_pipeline_id"])


def downgrade() -> None:
    with op.batch_alter_table("leads") as batch_op:
        batch_op.drop_index("ix_leads_workflow_pipeline_id")
        batch_op.drop_constraint("fk_leads_workflow_pipeline_id", type_="foreignkey")
        batch_op.drop_column("workflow_pipeline_id")
    op.drop_index("ix_crm_workflow_rules_pipeline_id", table_name="crm_workflow_rules")
    op.drop_table("crm_workflow_rules")
    op.drop_index("ix_crm_workflow_pipelines_entity_type", table_name="crm_workflow_pipelines")
    op.drop_table("crm_workflow_pipelines")
