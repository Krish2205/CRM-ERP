"""Add reusable configuration choice lists."""
from alembic import op
import sqlalchemy as sa

revision = "011_configuration_lists"
down_revision = "010_configuration_versions"
branch_labels = None
depends_on = None


def upgrade():
    if "configuration_lists" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(
            "configuration_lists",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("key", sa.String(80), nullable=False, unique=True),
            sa.Column("name", sa.String(120), nullable=False),
            sa.Column("values", sa.JSON(), nullable=False),
            sa.Column("is_active", sa.Boolean(), nullable=False),
        )


def downgrade():
    op.drop_table("configuration_lists")
