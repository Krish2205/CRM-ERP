#!/usr/bin/env python
"""Seed test materials to database"""

from app.db.session import engine
from sqlalchemy.orm import Session
from app.models import Material

db = Session(engine)

# Create some test finished goods
materials = [
    Material(code='FG-001', name='Finished Good 1', material_type='FG', base_uom='PC', standard_cost=100),
    Material(code='FG-002', name='Finished Good 2', material_type='FG', base_uom='PC', standard_cost=150),
    Material(code='FG-BAG', name='Canvas Bag', material_type='FG', base_uom='PC', standard_cost=50),
    Material(code='RM-001', name='Raw Material 1', material_type='RM', base_uom='KG', standard_cost=10),
    Material(code='RM-002', name='Raw Material 2', material_type='RM', base_uom='KG', standard_cost=15),
]

for m in materials:
    existing = db.query(Material).filter(Material.code == m.code).first()
    if not existing:
        db.add(m)
        print(f"Added: {m.code}")
    else:
        print(f"Skipped: {m.code} (already exists)")

db.commit()
print("✓ Materials created successfully")
