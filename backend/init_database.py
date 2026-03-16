#!/usr/bin/env python
"""Initialize database with all tables and seed data"""

import sys
import os

# Make sure we're using the local app package
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import BEFORE creating tables to ensure all models are registered
from app.models import Material, User
from app.models.bom import (
    BOMHeader, BOMComponent, BOMRevisionHistory,
    BOMChangeOrder, BOMAlternate, BOMSubstitute, BOMWhereUsed
)
from app.models.characteristics import (
    Characteristic, CharacteristicValue, ProductCharacteristic,
    SuperBOM, SuperBOMComponent, BOMConfiguration, ConfigurationBOM,
    ConfigurationBOMComponent
)

from app.db.base import Base
from app.db.session import engine, SessionLocal
from app.db.init_db import init_db, create_sample_data

print("=" * 60)
print("DATABASE INITIALIZATION")
print("=" * 60)

# Step 1: Create all tables
print("\n[1/3] Creating database tables...")
Base.metadata.create_all(bind=engine)
print("✓ Tables created successfully")

# Step 2: Verify tables
from sqlalchemy import inspect
inspector = inspect(engine)
tables = inspector.get_table_names()
print(f"✓ {len(tables)} tables created: {', '.join(sorted(tables)[:5])}...")

# Step 3: Seed sample data
print("\n[2/3] Seeding sample materials...")
db = SessionLocal()
create_sample_data(db)
db.close()
print("✓ Sample data created")

# Step 4: Verify data
print("\n[3/3] Verifying data...")
db = SessionLocal()
materials = db.query(Material).all()
print(f"✓ {len(materials)} materials in database")
if len(materials) > 0:
    print(f"  - Sample material: {materials[0].name} ({materials[0].code})")
db.close()

print("\n" + "=" * 60)
print("✓ DATABASE READY")
print("=" * 60)
