"""Add custom field defaults and placeholders."""
from alembic import op
import sqlalchemy as sa

revision = "012_field_presentation"
down_revision = "011_configuration_lists"
branch_labels = None
depends_on = None


def upgrade():
    columns = {c["name"] for c in sa.inspect(op.get_bind()).get_columns("custom_field_definitions")}
    if "default_value" not in columns:
        op.add_column("custom_field_definitions", sa.Column("default_value", sa.JSON(), nullable=True))
    if "placeholder" not in columns:
        op.add_column("custom_field_definitions", sa.Column("placeholder", sa.String(200), nullable=True))


def downgrade():
    op.drop_column("custom_field_definitions", "placeholder")
    op.drop_column("custom_field_definitions", "default_value")
