#!/usr/bin/env python
"""Quick diagnostic script to check database state"""

from sqlalchemy import create_engine, inspect
from app.db.session import SessionLocal, engine
from app.models import Material, BOMHeader

# Use the configured engine instead of creating a new one
inspector = inspect(engine)
tables = inspector.get_table_names()

print('=== Database Tables ===')
print('Available tables:', tables)
print()

if 'materials' in tables:
    print('=== Materials in Database ===')
    db = SessionLocal()
    materials = db.query(Material).all()
    print(f'Total materials: {len(materials)}')
    for m in materials[:10]:
        print(f'  - ID: {m.id}, Name: {m.name}, Type: {m.material_type}')
    
    if len(materials) == 0:
        print('❌ NO MATERIALS FOUND IN DATABASE - Need to seed data!')
    db.close()
else:
    print('❌ Materials table not found')

if 'bom_headers' in tables:
    print('\n=== BOMs in Database ===')
    db = SessionLocal()
    boms = db.query(BOMHeader).all()
    print(f'Total BOMs: {len(boms)}')
    for b in boms[:5]:
        print(f'  - ID: {b.id}, Material ID: {b.material_id}')
    db.close()
else:
    print('❌ BOM Headers table not found')
