#!/usr/bin/env python
"""Test BOM and assembly creation"""

from app.db.session import engine
from sqlalchemy.orm import Session
from app.models import BOMHeader, Material, BOMComponent
from datetime import datetime

db = Session(engine)

# Get a finished good
fg = db.query(Material).filter(Material.material_type == 'FG').first()
print(f"Using FG: {fg.code} - {fg.name}")

# Create a BOM
bom = BOMHeader(
    bom_number='TEST-BOM-001',
    revision='A',
    bom_name='Test BOM',
    material_id=fg.id,
    bom_type='Manufacturing',
    status='Draft',
    output_qty=1.0,
    output_uom='PC',
    is_active=True,
    created_by=1  # admin user
)
db.add(bom)
db.commit()
db.refresh(bom)
print(f"✓ Created BOM: {bom.bom_number} (ID={bom.id})")

# Try to add an assembly
try:
    assembly = BOMComponent(
        bom_id=bom.id,
        is_assembly=True,
        assembly_name='Main Assembly',
        assembly_description='Main assembly for the product',
        quantity=1.0,
        uom='NOS',
        parent_component_id=None,
        sequence=1,
        component_id=None
    )
    db.add(assembly)
    db.commit()
    db.refresh(assembly)
    print(f"✓ Added Assembly: {assembly.assembly_name} (ID={assembly.id})")
except Exception as e:
    print(f"✗ Error adding assembly: {str(e)}")
    db.rollback()
