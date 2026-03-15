"""
Migration script to move from PostgreSQL to SQLite
Run this AFTER updating all files
"""

import sys
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.base import Base
from app.models.material import Material
from app.models.bom import (
    BOMHeader, BOMComponent, BOMRevisionHistory,
    BOMChangeOrder, BOMAlternate, BOMSubstitute, BOMWhereUsed
)
from app.models.user import User

def migrate():
    print("=" * 60)
    print("🔄 MIGRATING TO SQLITE")
    print("=" * 60)
    
    # Create SQLite database
    sqlite_url = "sqlite:///./bopp_erp.db"
    engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
    
    print("\n📋 Creating all tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Tables created successfully!")
    
    # Create session
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    
    # Create admin user - CHECK IF EXISTS FIRST
    print("\n👤 Checking for admin user...")
    from app.core.security import get_password_hash
    
    existing_admin = db.query(User).filter(User.email == "admin@test.com").first()
    
    if existing_admin:
        print("✅ Admin user already exists - skipping creation")
    else:
        print("➕ Creating admin user...")
        admin = User(
            email="admin@test.com",
            hashed_password=get_password_hash("admin123"),
            full_name="System Administrator",
            is_active=True
        )
        db.add(admin)
        db.commit()
        print("✅ Admin user created!")
        print("   Email: admin@test.com")
        print("   Password: admin123")
    
    # Create sample materials
    print("\n📦 Creating sample materials...")
    
    # CHECK IF MATERIALS EXIST
    existing_materials = db.query(Material).count()
    if existing_materials > 0:
        print(f"⚠️  {existing_materials} materials already exist - skipping sample data creation")
        print("\n" + "=" * 60)
        print("✅ MIGRATION COMPLETE!")
        print("=" * 60)
        print("\n📊 Database Summary:")
        print(f"   Materials: {db.query(Material).count()}")
        print(f"   BOMs: {db.query(BOMHeader).count()}")
        print(f"   Users: {db.query(User).count()}")
        print("\n🗄️  Database Location: ./bopp_erp.db")
        print("\n🚀 Start the backend:")
        print("   python main.py")
        print("=" * 60)
        db.close()
        return
    print("=" * 60)
    print("🔄 MIGRATING TO SQLITE")
    print("=" * 60)
    
    # Create SQLite database
    sqlite_url = "sqlite:///./bopp_erp.db"
    engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
    
    print("\n📋 Creating all tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Tables created successfully!")
    
    # Create session
    SessionLocal = sessionmaker(bind=engine)
    db = SessionLocal()
    
    # Create admin user
    print("\n👤 Creating admin user...")
    from app.core.security import get_password_hash
    
    admin = User(
        email="admin@test.com",
        hashed_password=get_password_hash("admin123"),
        full_name="System Administrator",
        is_active=True
    )
    db.add(admin)
    db.commit()
    print("✅ Admin user created!")
    print("   Email: admin@test.com")
    print("   Password: admin123")
    
    # Create sample materials
    print("\n📦 Creating sample materials...")
    
    materials = [
        Material(
            code="RM-PP-001",
            name="PP Homopolymer Granules",
            material_type="RM",
            category="Polymers",
            base_uom="KG",
            standard_cost=120.00,
            scrap_percent=2.0,
            lead_time_days=7,
            notes="High-grade polypropylene for film production"
        ),
        Material(
            code="RM-PE-001",
            name="LDPE Granules",
            material_type="RM",
            category="Polymers",
            base_uom="KG",
            standard_cost=110.00,
            scrap_percent=2.0,
            lead_time_days=7,
            notes="Low-density polyethylene"
        ),
        Material(
            code="RM-ADDITIVE-001",
            name="Anti-Block Master Batch",
            material_type="RM",
            category="Additives",
            base_uom="KG",
            standard_cost=250.00,
            lead_time_days=14
        ),
        Material(
            code="SF-FILM-001",
            name="BOPP Base Film 20 Micron",
            material_type="SF",
            category="Films",
            base_uom="KG",
            standard_cost=180.00,
            lead_time_days=3,
            notes="Biaxially oriented polypropylene film"
        ),
        Material(
            code="SF-FILM-002",
            name="BOPP Printed Film",
            material_type="SF",
            category="Films",
            base_uom="KG",
            standard_cost=220.00,
            lead_time_days=5
        ),
        Material(
            code="FG-BAG-001",
            name="Laminated Shopping Bag - Medium",
            material_type="FG",
            category="Bags",
            base_uom="NOS",
            standard_cost=5.50,
            lead_time_days=2,
            notes="Size: 12x15 inches"
        ),
        Material(
            code="FG-BAG-002",
            name="Laminated Shopping Bag - Large",
            material_type="FG",
            category="Bags",
            base_uom="NOS",
            standard_cost=7.50,
            lead_time_days=2,
            notes="Size: 15x18 inches"
        ),
    ]
    
    for mat in materials:
        db.add(mat)
    
    db.commit()
    print(f"✅ Created {len(materials)} sample materials")
    
    # Create sample BOM
    print("\n📋 Creating sample BOMs...")
    
    # Get materials
    rm_pp = db.query(Material).filter(Material.code == "RM-PP-001").first()
    rm_additive = db.query(Material).filter(Material.code == "RM-ADDITIVE-001").first()
    sf_film = db.query(Material).filter(Material.code == "SF-FILM-001").first()
    fg_bag = db.query(Material).filter(Material.code == "FG-BAG-001").first()
    
    # BOM for SF-FILM-001 (Semi-Finished Film)
    if sf_film and rm_pp and rm_additive:
        bom_film = BOMHeader(
            bom_number="BOM-FILM-001",
            revision="A",
            bom_name="BOPP Base Film Production",
            material_id=sf_film.id,
            bom_type="Manufacturing",
            status="Active",
            output_qty=1000.0,
            output_uom="KG",
            batch_size=1000.0,
            effectivity_type="Immediate",
            process_scrap_percent=5.0,
            setup_time_hours=2.0,
            cycle_time_hours=8.0,
            drawing_number="DWG-FILM-001",
            drawing_revision="A",
            notes="Standard BOPP film extrusion process",
            is_primary=True,
            is_active=True
        )
        db.add(bom_film)
        db.flush()
        
        # Component 1: PP Granules
        comp1 = BOMComponent(
            bom_id=bom_film.id,
            component_id=rm_pp.id,
            sequence=10,
            find_number="1",
            quantity=1020.0,  # 1000 + 2% scrap
            uom="KG",
            scrap_percent=2.0,
            yield_percent=100.0,
            is_critical=True,
            component_type="Purchased",
            unit_cost=120.00,
            extended_cost=1020.0 * 120.00,
            notes="Primary raw material - PP resin"
        )
        db.add(comp1)
        
        # Component 2: Additive
        comp2 = BOMComponent(
            bom_id=bom_film.id,
            component_id=rm_additive.id,
            sequence=20,
            find_number="2",
            quantity=30.0,
            uom="KG",
            scrap_percent=0.0,
            yield_percent=100.0,
            is_critical=False,
            component_type="Purchased",
            unit_cost=250.00,
            extended_cost=30.0 * 250.00,
            notes="Anti-block additive - 3% concentration"
        )
        db.add(comp2)
        
        db.flush()
        
        # Calculate BOM cost
        bom_film.standard_cost = (comp1.extended_cost + comp2.extended_cost) * 1.05  # +5% process scrap
        
        print("✅ Created BOM for BOPP Base Film")
    
    # BOM for FG-BAG-001 (Finished Good Bag)
    if fg_bag and sf_film:
        bom_bag = BOMHeader(
            bom_number="BOM-BAG-001",
            revision="A",
            bom_name="Medium Shopping Bag Assembly",
            material_id=fg_bag.id,
            bom_type="Manufacturing",
            status="Active",
            output_qty=1000.0,
            output_uom="NOS",
            batch_size=1000.0,
            effectivity_type="Immediate",
            process_scrap_percent=3.0,
            setup_time_hours=1.0,
            cycle_time_hours=4.0,
            drawing_number="DWG-BAG-001",
            drawing_revision="A",
            specification="Customer Spec: CS-2024-001",
            notes="Standard laminated bag production",
            is_primary=True,
            is_active=True
        )
        db.add(bom_bag)
        db.flush()
        
        # Component: BOPP Film
        comp_film = BOMComponent(
            bom_id=bom_bag.id,
            component_id=sf_film.id,
            sequence=10,
            find_number="1",
            quantity=0.15,  # 150 grams per bag
            uom="KG",
            scrap_percent=3.0,
            yield_percent=100.0,
            is_critical=True,
            component_type="Manufactured",
            unit_cost=180.00,
            extended_cost=0.15 * 180.00 * 1000,  # For 1000 bags
            notes="BOPP film for lamination",
            reference_designator="FILM-001"
        )
        db.add(comp_film)
        
        db.flush()
        
        bom_bag.standard_cost = comp_film.extended_cost * 1.03 / 1000.0  # Cost per bag
        
        print("✅ Created BOM for Shopping Bag")
    
    db.commit()
    
    print("\n" + "=" * 60)
    print("✅ MIGRATION COMPLETE!")
    print("=" * 60)
    print("\n📊 Database Summary:")
    print(f"   Materials: {db.query(Material).count()}")
    print(f"   BOMs: {db.query(BOMHeader).count()}")
    print(f"   BOM Components: {db.query(BOMComponent).count()}")
    print(f"   Users: {db.query(User).count()}")
    print("\n🗄️  Database Location: ./bopp_erp.db")
    print("\n🔐 Login Credentials:")
    print("   Email: admin@test.com")
    print("   Password: admin123")
    print("\n🚀 Start the backend:")
    print("   python main.py")
    print("=" * 60)
    
    db.close()

if __name__ == "__main__":
    migrate()