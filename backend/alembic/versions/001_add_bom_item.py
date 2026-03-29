"""Create BOMSimple and BOMItem tables for hierarchical BOM support

Revision ID: 001_add_bom_item
Revises: 
Create Date: 2026-03-29 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import sqlite


# revision identifiers, used by Alembic.
revision = '001_add_bom_item'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Create bom_simple table
    op.create_table(
        'bom_simple',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('finished_good_id', sa.Integer(), nullable=False),
        sa.Column('bom_name', sa.String(200), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('version', sa.String(50), nullable=False, server_default='1.0'),
        sa.Column('status', sa.String(50), nullable=False, server_default='Draft'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), onupdate=sa.func.now(), nullable=True),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.ForeignKeyConstraint(['finished_good_id'], ['materials.id'], ),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_bom_simple_finished_good_id'), 'bom_simple', ['finished_good_id'], unique=False)

    # Create bom_items table
    op.create_table(
        'bom_items',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('bom_id', sa.Integer(), nullable=False),
        sa.Column('parent_id', sa.Integer(), nullable=True),
        sa.Column('item_type', sa.String(50), nullable=False),  # ASSEMBLY or COMPONENT
        sa.Column('name', sa.String(200), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('material_id', sa.Integer(), nullable=True),
        sa.Column('quantity', sa.Float(), nullable=False, server_default='1.0'),
        sa.Column('sequence', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), onupdate=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(['bom_id'], ['bom_simple.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['parent_id'], ['bom_items.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['material_id'], ['materials.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_bom_items_bom_id'), 'bom_items', ['bom_id'], unique=False)
    op.create_index(op.f('ix_bom_items_parent_id'), 'bom_items', ['parent_id'], unique=False)


def downgrade() -> None:
    # Drop indices first
    op.drop_index(op.f('ix_bom_items_parent_id'), table_name='bom_items')
    op.drop_index(op.f('ix_bom_items_bom_id'), table_name='bom_items')
    op.drop_table('bom_items')
    
    op.drop_index(op.f('ix_bom_simple_finished_good_id'), table_name='bom_simple')
    op.drop_table('bom_simple')
