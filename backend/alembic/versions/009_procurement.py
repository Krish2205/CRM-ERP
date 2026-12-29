"""Add suppliers, requisitions and goods receipts to purchasing."""
from alembic import op
import sqlalchemy as sa

revision = "009_procurement"
down_revision = "008_integration_foundations"
branch_labels = None
depends_on = None


def create_if_missing(name, *columns):
    if name not in sa.inspect(op.get_bind()).get_table_names():
        op.create_table(name, *columns)


def upgrade():
    create_if_missing(
        "suppliers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("contact_name", sa.String(200)),
        sa.Column("email", sa.String(254)),
        sa.Column("phone", sa.String(50)),
        sa.Column("notes", sa.Text()),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    create_if_missing(
        "purchase_requisitions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("reference", sa.String(50), nullable=False, unique=True),
        sa.Column("requester", sa.String(200), nullable=False),
        sa.Column("status", sa.String(30), nullable=False),
        sa.Column("notes", sa.Text()),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    create_if_missing(
        "purchase_requisition_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("requisition_id", sa.Integer(), sa.ForeignKey("purchase_requisitions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("material_id", sa.Integer(), sa.ForeignKey("materials.id"), nullable=False),
        sa.Column("quantity", sa.Float(), nullable=False),
        sa.Column("unit_cost", sa.Float(), nullable=False, server_default="0"),
    )
    tables = set(sa.inspect(op.get_bind()).get_table_names())
    if "purchase_orders" not in tables:
        op.create_table(
            "purchase_orders",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("po_number", sa.String(50), nullable=False, unique=True),
            sa.Column("supplier_name", sa.String(200), nullable=False),
            sa.Column("status", sa.String(30), nullable=False),
            sa.Column("notes", sa.Text()),
            sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
            sa.Column("received_at", sa.DateTime()),
            sa.Column("supplier_id", sa.Integer()),
            sa.Column("requisition_id", sa.Integer()),
            sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], name="fk_purchase_orders_supplier"),
            sa.ForeignKeyConstraint(["requisition_id"], ["purchase_requisitions.id"], name="fk_purchase_orders_requisition"),
            sa.UniqueConstraint("requisition_id", name="uq_purchase_orders_requisition_id"),
        )
    else:
        columns = {c["name"] for c in sa.inspect(op.get_bind()).get_columns("purchase_orders")}
        if not {"supplier_id", "requisition_id"} <= columns:
            with op.batch_alter_table("purchase_orders") as batch:
                if "supplier_id" not in columns:
                    batch.add_column(sa.Column("supplier_id", sa.Integer(), nullable=True))
                    batch.create_foreign_key("fk_purchase_orders_supplier", "suppliers", ["supplier_id"], ["id"])
                if "requisition_id" not in columns:
                    batch.add_column(sa.Column("requisition_id", sa.Integer(), nullable=True))
                    batch.create_foreign_key("fk_purchase_orders_requisition", "purchase_requisitions", ["requisition_id"], ["id"])
                    batch.create_unique_constraint("uq_purchase_orders_requisition_id", ["requisition_id"])
    if "purchase_order_items" not in tables:
        op.create_table(
            "purchase_order_items",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("purchase_order_id", sa.Integer(), sa.ForeignKey("purchase_orders.id", ondelete="CASCADE"), nullable=False),
            sa.Column("material_id", sa.Integer(), sa.ForeignKey("materials.id", ondelete="CASCADE"), nullable=False),
            sa.Column("quantity", sa.Float(), nullable=False),
            sa.Column("unit_cost", sa.Float(), nullable=False, server_default="0"),
        )
    create_if_missing(
        "goods_receipts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("reference", sa.String(50), nullable=False, unique=True),
        sa.Column("purchase_order_id", sa.Integer(), sa.ForeignKey("purchase_orders.id"), nullable=False),
        sa.Column("notes", sa.Text()),
        sa.Column("received_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    create_if_missing(
        "goods_receipt_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("receipt_id", sa.Integer(), sa.ForeignKey("goods_receipts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("purchase_order_item_id", sa.Integer(), sa.ForeignKey("purchase_order_items.id"), nullable=False),
        sa.Column("quantity", sa.Float(), nullable=False),
    )


def downgrade():
    op.drop_table("goods_receipt_items")
    op.drop_table("goods_receipts")
    inspector = sa.inspect(op.get_bind())
    foreign_keys = inspector.get_foreign_keys("purchase_orders")
    uniques = inspector.get_unique_constraints("purchase_orders")
    convention = {"fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
                  "uq": "uq_%(table_name)s_%(column_0_name)s"}
    with op.batch_alter_table("purchase_orders", naming_convention=convention) as batch:
        for fk in foreign_keys:
            column = fk["constrained_columns"][0]
            if column in {"supplier_id", "requisition_id"}:
                name = fk["name"] or f"fk_purchase_orders_{column}_{fk['referred_table']}"
                batch.drop_constraint(name, type_="foreignkey")
        for unique in uniques:
            if unique["column_names"] == ["requisition_id"]:
                batch.drop_constraint(unique["name"] or "uq_purchase_orders_requisition_id", type_="unique")
        batch.drop_column("requisition_id")
        batch.drop_column("supplier_id")
    op.drop_table("purchase_requisition_items")
    op.drop_table("purchase_requisitions")
    op.drop_table("suppliers")
