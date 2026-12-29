"""Store portable workspace configuration versions."""
from alembic import op
import sqlalchemy as sa

revision = "010_configuration_versions"
down_revision = "009_procurement"
branch_labels = None
depends_on = None


def upgrade():
    if "configuration_versions" not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(
            "configuration_versions",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("label", sa.String(200), nullable=False),
            sa.Column("payload", sa.JSON(), nullable=False),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )


def downgrade():
    op.drop_table("configuration_versions")
