"""Add industry-grade BOM features (alternates, substitutes, changes, revisions)

Revision ID: 002_add_industry_grade_bom_features
Revises: 001_add_bom_item
Create Date: 2026-03-29 12:05:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '002_add_industry_grade_bom_features'
down_revision = '001_add_bom_item'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add new columns to bom_simple for industry features
    op.add_column('bom_simple', sa.Column('revision', sa.String(10), server_default='A'))
    op.add_column('bom_simple', sa.Column('effective_from', sa.Date(), nullable=True))
    op.add_column('bom_simple', sa.Column('effective_to', sa.Date(), nullable=True))
    op.add_column('bom_simple', sa.Column('output_qty', sa.Float(), server_default='1.0'))
    op.add_column('bom_simple', sa.Column('output_uom', sa.String(20), server_default='PC'))
    op.add_column('bom_simple', sa.Column('process_scrap_percent', sa.Float(), server_default='0'))
    op.add_column('bom_simple', sa.Column('yield_percent', sa.Float(), server_default='100'))
    op.add_column('bom_simple', sa.Column('standard_cost', sa.Float(), nullable=True))
    op.add_column('bom_simple', sa.Column('setup_time_hours', sa.Float(), nullable=True))
    op.add_column('bom_simple', sa.Column('cycle_time_hours', sa.Float(), nullable=True))
    op.add_column('bom_simple', sa.Column('drawing_number', sa.String(100), nullable=True))
    op.add_column('bom_simple', sa.Column('drawing_revision', sa.String(20), nullable=True))
    op.add_column('bom_simple', sa.Column('specification', sa.String(500), nullable=True))
    op.add_column('bom_simple', sa.Column('process_notes', sa.Text(), nullable=True))
    op.add_column('bom_simple', sa.Column('change_order_id', sa.Integer(), nullable=True))
    op.add_column('bom_simple', sa.Column('superseded_by_id', sa.Integer(), nullable=True))
    op.add_column('bom_simple', sa.Column('supersedes_id', sa.Integer(), nullable=True))
    op.add_column('bom_simple', sa.Column('last_changed_by', sa.Integer(), nullable=True))
    op.add_column('bom_simple', sa.Column('last_changed_at', sa.DateTime(), nullable=True))
    op.add_column('bom_simple', sa.Column('is_primary', sa.Boolean(), server_default='true'))
    op.add_column('bom_simple', sa.Column('is_phantom', sa.Boolean(), server_default='false'))
    op.add_column('bom_simple', sa.Column('requires_approval', sa.Boolean(), server_default='false'))
    op.add_column('bom_simple', sa.Column('is_locked', sa.Boolean(), server_default='false'))
    op.add_column('bom_simple', sa.Column('approved_by', sa.Integer(), nullable=True))
    op.add_column('bom_simple', sa.Column('approved_at', sa.DateTime(), nullable=True))

    # Add new columns to bom_items for manufacturing parameters
    op.add_column('bom_items', sa.Column('uom', sa.String(20), nullable=True))
    op.add_column('bom_items', sa.Column('scrap_percent', sa.Float(), server_default='0'))
    op.add_column('bom_items', sa.Column('yield_percent', sa.Float(), server_default='100'))
    op.add_column('bom_items', sa.Column('lead_time_days', sa.Integer(), nullable=True))
    op.add_column('bom_items', sa.Column('find_number', sa.String(50), nullable=True))
    op.add_column('bom_items', sa.Column('reference_designator', sa.String(200), nullable=True))
    op.add_column('bom_items', sa.Column('is_critical', sa.Boolean(), server_default='false'))
    op.add_column('bom_items', sa.Column('is_optional', sa.Boolean(), server_default='false'))
    op.add_column('bom_items', sa.Column('is_phantom', sa.Boolean(), server_default='false'))
    op.add_column('bom_items', sa.Column('component_type', sa.String(50), nullable=True))
    op.add_column('bom_items', sa.Column('unit_cost', sa.Float(), nullable=True))
    op.add_column('bom_items', sa.Column('extended_cost', sa.Float(), nullable=True))
    op.add_column('bom_items', sa.Column('effective_from', sa.Date(), nullable=True))
    op.add_column('bom_items', sa.Column('effective_to', sa.Date(), nullable=True))
    op.add_column('bom_items', sa.Column('serial_from', sa.String(50), nullable=True))
    op.add_column('bom_items', sa.Column('serial_to', sa.String(50), nullable=True))
    op.add_column('bom_items', sa.Column('engineering_notes', sa.Text(), nullable=True))
    op.add_column('bom_items', sa.Column('specification_notes', sa.Text(), nullable=True))
    op.add_column('bom_items', sa.Column('drawing_number', sa.String(100), nullable=True))
    op.add_column('bom_items', sa.Column('change_order_id', sa.Integer(), nullable=True))
    op.add_column('bom_items', sa.Column('is_changed', sa.Boolean(), server_default='false'))
    op.add_column('bom_items', sa.Column('change_type', sa.String(50), nullable=True))
    op.add_column('bom_items', sa.Column('created_by', sa.Integer(), nullable=True))

    # Create bom_item_alternates table (alternate components for BOM items)
    op.create_table(
        'bom_item_alternates',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('item_id', sa.Integer(), nullable=False),
        sa.Column('material_id', sa.Integer(), nullable=False),
        sa.Column('priority', sa.Integer(), server_default='1'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('is_approved', sa.Boolean(), server_default='false'),
        sa.Column('approved_by', sa.Integer(), nullable=True),
        sa.Column('approved_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['item_id'], ['bom_items.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['material_id'], ['materials.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_bom_item_alternates_item_id', 'bom_item_alternates', ['item_id'])

    # Create bom_item_substitutes table (substitute components with conversion factors)
    op.create_table(
        'bom_item_substitutes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('item_id', sa.Integer(), nullable=False),
        sa.Column('material_id', sa.Integer(), nullable=False),
        sa.Column('conversion_factor', sa.Float(), server_default='1.0'),
        sa.Column('is_approved', sa.Boolean(), server_default='false'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('effective_from', sa.Date(), nullable=True),
        sa.Column('effective_to', sa.Date(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['item_id'], ['bom_items.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['material_id'], ['materials.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_bom_item_substitutes_item_id', 'bom_item_substitutes', ['item_id'])

    # Create bom_changes table (change order tracking)
    op.create_table(
        'bom_changes',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('bom_id', sa.Integer(), nullable=False),
        sa.Column('change_number', sa.String(50), nullable=False, unique=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('reason', sa.String(500), nullable=True),
        sa.Column('status', sa.String(50), server_default='DRAFT'),
        sa.Column('requested_by', sa.Integer(), nullable=True),
        sa.Column('approved_by', sa.Integer(), nullable=True),
        sa.Column('approved_at', sa.DateTime(), nullable=True),
        sa.Column('implemented_by', sa.Integer(), nullable=True),
        sa.Column('implemented_at', sa.DateTime(), nullable=True),
        sa.Column('effective_date', sa.Date(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['bom_id'], ['bom_simple.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_bom_changes_bom_id', 'bom_changes', ['bom_id'])

    # Create bom_revisions table (revision history)
    op.create_table(
        'bom_revisions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('bom_id', sa.Integer(), nullable=False),
        sa.Column('revision', sa.String(10), nullable=False),
        sa.Column('change_description', sa.Text(), nullable=True),
        sa.Column('item_changes', sa.Integer(), server_default='0'),
        sa.Column('created_by', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.Column('released_by', sa.Integer(), nullable=True),
        sa.Column('released_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['bom_id'], ['bom_simple.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_bom_revisions_bom_id', 'bom_revisions', ['bom_id'])

    # Create bom_alternates table (alternate BOMs for same finished good)
    op.create_table(
        'bom_alternate_boms',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('bom_id', sa.Integer(), nullable=False),
        sa.Column('alternate_bom_id', sa.Integer(), nullable=False),
        sa.Column('priority', sa.Integer(), server_default='1'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now()),
        sa.ForeignKeyConstraint(['bom_id'], ['bom_simple.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['alternate_bom_id'], ['bom_simple.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_bom_alternate_boms_bom_id', 'bom_alternate_boms', ['bom_id'])


def downgrade() -> None:
    # Drop tables in reverse order
    op.drop_index('ix_bom_alternate_boms_bom_id', table_name='bom_alternate_boms')
    op.drop_table('bom_alternate_boms')

    op.drop_index('ix_bom_revisions_bom_id', table_name='bom_revisions')
    op.drop_table('bom_revisions')

    op.drop_index('ix_bom_changes_bom_id', table_name='bom_changes')
    op.drop_table('bom_changes')

    op.drop_index('ix_bom_item_substitutes_item_id', table_name='bom_item_substitutes')
    op.drop_table('bom_item_substitutes')

    op.drop_index('ix_bom_item_alternates_item_id', table_name='bom_item_alternates')
    op.drop_table('bom_item_alternates')

    # Drop columns from existing tables
    op.drop_column('bom_items', 'created_by')
    op.drop_column('bom_items', 'change_type')
    op.drop_column('bom_items', 'is_changed')
    op.drop_column('bom_items', 'change_order_id')
    op.drop_column('bom_items', 'drawing_number')
    op.drop_column('bom_items', 'specification_notes')
    op.drop_column('bom_items', 'engineering_notes')
    op.drop_column('bom_items', 'serial_to')
    op.drop_column('bom_items', 'serial_from')
    op.drop_column('bom_items', 'effective_to')
    op.drop_column('bom_items', 'effective_from')
    op.drop_column('bom_items', 'extended_cost')
    op.drop_column('bom_items', 'unit_cost')
    op.drop_column('bom_items', 'component_type')
    op.drop_column('bom_items', 'is_phantom')
    op.drop_column('bom_items', 'is_optional')
    op.drop_column('bom_items', 'is_critical')
    op.drop_column('bom_items', 'reference_designator')
    op.drop_column('bom_items', 'find_number')
    op.drop_column('bom_items', 'lead_time_days')
    op.drop_column('bom_items', 'yield_percent')
    op.drop_column('bom_items', 'scrap_percent')
    op.drop_column('bom_items', 'uom')

    op.drop_column('bom_simple', 'approved_at')
    op.drop_column('bom_simple', 'approved_by')
    op.drop_column('bom_simple', 'is_locked')
    op.drop_column('bom_simple', 'requires_approval')
    op.drop_column('bom_simple', 'is_phantom')
    op.drop_column('bom_simple', 'is_primary')
    op.drop_column('bom_simple', 'last_changed_at')
    op.drop_column('bom_simple', 'last_changed_by')
    op.drop_column('bom_simple', 'supersedes_id')
    op.drop_column('bom_simple', 'superseded_by_id')
    op.drop_column('bom_simple', 'change_order_id')
    op.drop_column('bom_simple', 'process_notes')
    op.drop_column('bom_simple', 'specification')
    op.drop_column('bom_simple', 'drawing_revision')
    op.drop_column('bom_simple', 'drawing_number')
    op.drop_column('bom_simple', 'cycle_time_hours')
    op.drop_column('bom_simple', 'setup_time_hours')
    op.drop_column('bom_simple', 'standard_cost')
    op.drop_column('bom_simple', 'yield_percent')
    op.drop_column('bom_simple', 'process_scrap_percent')
    op.drop_column('bom_simple', 'output_uom')
    op.drop_column('bom_simple', 'output_qty')
    op.drop_column('bom_simple', 'effective_to')
    op.drop_column('bom_simple', 'effective_from')
    op.drop_column('bom_simple', 'revision')
