"""
Complete seed data for BOM Management System with:
1. Material Master (Raw Materials, Semi-Finished Goods, Finished Goods)
2. Characteristics (Color, Size, Material Type)
3. Characteristic Values (Red, Blue, Small, Large, etc.)
4. BOMs with Finished Goods
5. BOM Versions (Multiple versions with modifications)
6. Revision History (Track all changes)
"""

import sys
import os
from sqlalchemy.orm import Session

# Add the backend directory to the path
sys.path.insert(0, os.path.dirname(__file__))

from app.db.session import SessionLocal
from app.models.material import Material
from app.models.bom import BOMHeader, BOMComponent
from app.models.bom_characteristics import (
    BOMCharacteristic, BOMCharacteristicValue, 
    BOMVersion, BOMVersionRevision, BOMVersionComponent
)
from app.models.user import User
from app.core.security import get_password_hash
from datetime import datetime

def create_material_master(db: Session):
    """Create comprehensive material master"""
    
    # Always check if our specific materials exist
    if db.query(Material).filter_by(code="FG-PREMIUM-BAG").first():
        print("✓ Premium materials already exist, skipping material creation...")
        return
    
    print("\n📦 Creating Material Master...")
    
    # RAW MATERIALS
    raw_materials = [
        Material(
            code="RM-LEATHER-BLK",
            name="Premium Black Leather",
            material_type="RM",
            category="Leather",
            base_uom="SQ.M",
            standard_cost=450.00,
            scrap_percent=5.0,
            lead_time_days=7,
            notes="High-quality leather for premium bags"
        ),
        Material(
            code="RM-LEATHER-RED",
            name="Premium Red Leather",
            material_type="RM",
            category="Leather",
            base_uom="SQ.M",
            standard_cost=500.00,
            scrap_percent=5.0,
            lead_time_days=7,
            notes="Red leather for special orders"
        ),
        Material(
            code="RM-CANVAS",
            name="Cotton Canvas Fabric",
            material_type="RM",
            category="Fabric",
            base_uom="MTR",
            standard_cost=150.00,
            scrap_percent=3.0,
            lead_time_days=5,
            notes="Premium cotton canvas for bags"
        ),
        Material(
            code="RM-NYLON",
            name="Nylon Reinforcement",
            material_type="RM",
            category="Fabric",
            base_uom="MTR",
            standard_cost=80.00,
            scrap_percent=2.0,
            lead_time_days=5,
            notes="Nylon for durability"
        ),
        Material(
            code="RM-ZIPPER-MED",
            name="Medium Zipper (20cm)",
            material_type="RM",
            category="Hardware",
            base_uom="NOS",
            standard_cost=25.00,
            scrap_percent=1.0,
            lead_time_days=3,
            notes="Standard medium length zipper"
        ),
        Material(
            code="RM-ZIPPER-LRG",
            name="Large Zipper (30cm)",
            material_type="RM",
            category="Hardware",
            base_uom="NOS",
            standard_cost=35.00,
            scrap_percent=1.0,
            lead_time_days=3,
            notes="Large length zipper for big bags"
        ),
        Material(
            code="RM-THREAD",
            name="Industrial Polyester Thread",
            material_type="RM",
            category="Accessories",
            base_uom="KG",
            standard_cost=200.00,
            scrap_percent=0.5,
            lead_time_days=7,
            notes="High strength thread for stitching"
        ),
        Material(
            code="RM-BUCKLE",
            name="Metal Buckle",
            material_type="RM",
            category="Hardware",
            base_uom="NOS",
            standard_cost=15.00,
            scrap_percent=2.0,
            lead_time_days=4,
            notes="Chrome-plated metal buckle"
        ),
    ]
    
    for mat in raw_materials:
        db.add(mat)
    
    db.flush()
    print(f"  ✓ Created {len(raw_materials)} raw materials")
    
    # SEMI-FINISHED GOODS
    semi_finished = [
        Material(
            code="SF-LEATHER-PANEL-BLK",
            name="Leather Panel - Black (Cut & Shaped)",
            material_type="SF",
            category="Leather Components",
            base_uom="NOS",
            standard_cost=180.00,
            lead_time_days=2,
            notes="Cut and shaped leather panel ready for assembly"
        ),
        Material(
            code="SF-LEATHER-PANEL-RED",
            name="Leather Panel - Red (Cut & Shaped)",
            material_type="SF",
            category="Leather Components",
            base_uom="NOS",
            standard_cost=210.00,
            lead_time_days=2,
            notes="Cut and shaped red leather panel"
        ),
        Material(
            code="SF-STRAP-BLK",
            name="Leather Strap - Black (Pre-cut)",
            material_type="SF",
            category="Leather Components",
            base_uom="NOS",
            standard_cost=80.00,
            lead_time_days=1,
            notes="Pre-cut leather straps ready for sewing"
        ),
        Material(
            code="SF-STRAP-RED",
            name="Leather Strap - Red (Pre-cut)",
            material_type="SF",
            category="Leather Components",
            base_uom="NOS",
            standard_cost=90.00,
            lead_time_days=1,
            notes="Pre-cut red leather straps"
        ),
    ]
    
    for mat in semi_finished:
        db.add(mat)
    
    db.flush()
    print(f"  ✓ Created {len(semi_finished)} semi-finished goods")
    
    # FINISHED GOODS (Configurable)
    finished_goods = [
        Material(
            code="FG-PREMIUM-BAG",
            name="Premium Leather Handbag",
            material_type="FG",
            category="Bags",
            base_uom="NOS",
            standard_cost=1200.00,
            lead_time_days=5,
            is_configurable=True,
            notes="Customizable premium leather handbag"
        ),
        Material(
            code="FG-CASUAL-BAG",
            name="Casual Canvas Bag",
            material_type="FG",
            category="Bags",
            base_uom="NOS",
            standard_cost=600.00,
            lead_time_days=4,
            is_configurable=True,
            notes="Customizable casual canvas bag"
        ),
    ]
    
    for mat in finished_goods:
        db.add(mat)
    
    db.flush()
    print(f"  ✓ Created {len(finished_goods)} finished goods")
    
    db.commit()
    print("✅ Material Master created successfully!\n")


def create_characteristics(db: Session):
    """Create characteristics and their values for products"""
    
    # Check if characteristics already exist
    if db.query(BOMCharacteristic).count() > 0:
        print("✓ Characteristics already exist, skipping...")
        return
    
    print("\n🎨 Creating Characteristics & Values...")
    
    # Get a finished good for adding characteristics
    fg_premium = db.query(Material).filter_by(code="FG-PREMIUM-BAG").first()
    
    if not fg_premium:
        print("❌ Premium bag not found!")
        return
    
    # Create a BOM first (we'll update this later)
    bom = BOMHeader(
        bom_number="BOM-PREMIUM-BAG-01",
        revision="A",
        bom_name="Premium Leather Handbag BOM",
        material_id=fg_premium.id,
        bom_type="Manufacturing",
        status="Active",
        output_qty=1.0,
        output_uom="NOS",
        batch_size=100.0,
        process_scrap_percent=3.0,
        is_configurable=True,
        notes="BOM for customizable premium leather handbag"
    )
    db.add(bom)
    db.flush()
    
    # COLOR CHARACTERISTIC
    char_color = BOMCharacteristic(
        bom_id=bom.id,
        characteristic_name="COLOR",
        characteristic_code="COLOR",
        data_type="STRING",
        is_required=True,
        description="Choose bag color",
        sequence=1
    )
    db.add(char_color)
    db.flush()
    
    color_values = [
        BOMCharacteristicValue(
            characteristic_id=char_color.id,
            value_code="BLACK",
            value_description="Classic Black",
            sequence=1
        ),
        BOMCharacteristicValue(
            characteristic_id=char_color.id,
            value_code="RED",
            value_description="Premium Red",
            sequence=2
        ),
        BOMCharacteristicValue(
            characteristic_id=char_color.id,
            value_code="BROWN",
            value_description="Rich Brown",
            sequence=3
        ),
    ]
    for val in color_values:
        db.add(val)
    
    db.flush()
    print(f"  ✓ COLOR characteristic with {len(color_values)} values")
    
    # SIZE CHARACTERISTIC
    char_size = BOMCharacteristic(
        bom_id=bom.id,
        characteristic_name="SIZE",
        characteristic_code="SIZE",
        data_type="STRING",
        is_required=True,
        description="Choose bag size",
        sequence=2
    )
    db.add(char_size)
    db.flush()
    
    size_values = [
        BOMCharacteristicValue(
            characteristic_id=char_size.id,
            value_code="SMALL",
            value_description="Small (25cm)",
            sequence=1
        ),
        BOMCharacteristicValue(
            characteristic_id=char_size.id,
            value_code="MEDIUM",
            value_description="Medium (35cm)",
            sequence=2
        ),
        BOMCharacteristicValue(
            characteristic_id=char_size.id,
            value_code="LARGE",
            value_description="Large (45cm)",
            sequence=3
        ),
    ]
    for val in size_values:
        db.add(val)
    
    db.flush()
    print(f"  ✓ SIZE characteristic with {len(size_values)} values")
    
    # MATERIAL TYPE CHARACTERISTIC
    char_material = BOMCharacteristic(
        bom_id=bom.id,
        characteristic_name="MATERIAL_TYPE",
        characteristic_code="MATERIAL_TYPE",
        data_type="STRING",
        is_required=True,
        description="Choose primary material",
        sequence=3
    )
    db.add(char_material)
    db.flush()
    
    material_values = [
        BOMCharacteristicValue(
            characteristic_id=char_material.id,
            value_code="LEATHER",
            value_description="Premium Leather",
            sequence=1
        ),
        BOMCharacteristicValue(
            characteristic_id=char_material.id,
            value_code="CANVAS",
            value_description="Cotton Canvas",
            sequence=2
        ),
        BOMCharacteristicValue(
            characteristic_id=char_material.id,
            value_code="NYLON",
            value_description="Nylon Blend",
            sequence=3
        ),
    ]
    for val in material_values:
        db.add(val)
    
    db.flush()
    print(f"  ✓ MATERIAL_TYPE characteristic with {len(material_values)} values")
    
    db.commit()
    print("✅ Characteristics & Values created successfully!\n")


def create_bom_versions(db: Session):
    """Create BOM versions with revision history"""
    
    # Check if versions already exist
    if db.query(BOMVersion).count() > 0:
        print("✓ BOM Versions already exist, skipping...")
        return
    
    print("\n📋 Creating BOM Versions with Revision History...\n")
    
    # Get the BOM we created
    bom = db.query(BOMHeader).filter_by(bom_number="BOM-PREMIUM-BAG-01").first()
    if not bom:
        print("❌ BOM not found!")
        return
    
    # Get materials
    leather_panel_blk = db.query(Material).filter_by(code="SF-LEATHER-PANEL-BLK").first()
    leather_panel_red = db.query(Material).filter_by(code="SF-LEATHER-PANEL-RED").first()
    strap_blk = db.query(Material).filter_by(code="SF-STRAP-BLK").first()
    strap_red = db.query(Material).filter_by(code="SF-STRAP-RED").first()
    zipper_med = db.query(Material).filter_by(code="RM-ZIPPER-MED").first()
    zipper_lrg = db.query(Material).filter_by(code="RM-ZIPPER-LRG").first()
    thread = db.query(Material).filter_by(code="RM-THREAD").first()
    
    # ============ VERSION 1: Base Configuration ============
    version_1 = BOMVersion(
        bom_id=bom.id,
        version_number=1,
        version_name="Base Configuration - Black Leather Medium",
        characteristic_selections={"COLOR": "BLACK", "SIZE": "MEDIUM", "MATERIAL_TYPE": "LEATHER"},
        status="ACTIVE",
        description="Standard medium-sized black leather bag",
    )
    db.add(version_1)
    db.flush()
    
    # Add components for Version 1
    components_v1 = [
        BOMVersionComponent(
            bom_version_id=version_1.id,
            component_id=leather_panel_blk.id,
            sequence=1,
            quantity=2,
            uom="NOS",
            scrap_percent=5.0,
            condition_rule="COLOR='BLACK'",
            notes="Main body panels"
        ),
        BOMVersionComponent(
            bom_version_id=version_1.id,
            component_id=strap_blk.id,
            sequence=2,
            quantity=2,
            uom="NOS",
            scrap_percent=2.0,
            condition_rule="COLOR='BLACK'",
            notes="Shoulder straps"
        ),
        BOMVersionComponent(
            bom_version_id=version_1.id,
            component_id=zipper_med.id,
            sequence=3,
            quantity=1,
            uom="NOS",
            scrap_percent=1.0,
            condition_rule="SIZE='MEDIUM'",
            notes="Main compartment zipper"
        ),
        BOMVersionComponent(
            bom_version_id=version_1.id,
            component_id=thread.id,
            sequence=4,
            quantity=0.5,
            uom="KG",
            scrap_percent=0.5,
            notes="Stitching material"
        ),
    ]
    for comp in components_v1:
        db.add(comp)
    db.flush()
    
    # Create initial revision for Version 1
    revision_1_1 = BOMVersionRevision(
        bom_version_id=version_1.id,
        revision_number=1,
        revision_letter="A",
        change_type="CREATED",
        change_description="Created base configuration for Premium Leather Handbag",
        current_selections={"COLOR": "BLACK", "SIZE": "MEDIUM", "MATERIAL_TYPE": "LEATHER"},
    )
    db.add(revision_1_1)
    db.flush()
    
    print(f"  ✓ VERSION 1 (Base) with {len(components_v1)} components")
    print(f"    └─ Revision A: Initial creation")
    
    # ============ VERSION 2: Modified Configuration ============
    version_2 = BOMVersion(
        bom_id=bom.id,
        version_number=2,
        version_name="Premium Configuration - Black Leather Large",
        characteristic_selections={"COLOR": "BLACK", "SIZE": "LARGE", "MATERIAL_TYPE": "LEATHER"},
        status="ACTIVE",
        description="Upgraded large-sized black leather bag with extra zipper",
    )
    db.add(version_2)
    db.flush()
    
    # Add components for Version 2 (increased quantity and larger zipper)
    components_v2 = [
        BOMVersionComponent(
            bom_version_id=version_2.id,
            component_id=leather_panel_blk.id,
            sequence=1,
            quantity=3,  # Increased from 2 to 3
            uom="NOS",
            scrap_percent=5.0,
            condition_rule="COLOR='BLACK' AND SIZE='LARGE'",
            notes="Main body panels (increased for larger bag)"
        ),
        BOMVersionComponent(
            bom_version_id=version_2.id,
            component_id=strap_blk.id,
            sequence=2,
            quantity=2,
            uom="NOS",
            scrap_percent=2.0,
            condition_rule="COLOR='BLACK'",
            notes="Shoulder straps"
        ),
        BOMVersionComponent(
            bom_version_id=version_2.id,
            component_id=zipper_lrg.id,  # Changed from medium to large
            sequence=3,
            quantity=1,
            uom="NOS",
            scrap_percent=1.0,
            condition_rule="SIZE='LARGE'",
            notes="Main compartment zipper (large)"
        ),
        BOMVersionComponent(
            bom_version_id=version_2.id,
            component_id=zipper_med.id,
            sequence=4,
            quantity=2,  # Added extra pocket zippers
            uom="NOS",
            scrap_percent=1.0,
            is_optional=True,
            notes="Pocket zippers (new)"
        ),
        BOMVersionComponent(
            bom_version_id=version_2.id,
            component_id=thread.id,
            sequence=5,
            quantity=0.7,  # Increased thread for more stitching
            uom="KG",
            scrap_percent=0.5,
            notes="Stitching material (increased)"
        ),
    ]
    for comp in components_v2:
        db.add(comp)
    db.flush()
    
    # Create revisions for Version 2
    revision_2_1 = BOMVersionRevision(
        bom_version_id=version_2.id,
        revision_number=1,
        revision_letter="A",
        change_type="CREATED",
        change_description="Created Version 2 with larger bag configuration",
        current_selections={"COLOR": "BLACK", "SIZE": "LARGE", "MATERIAL_TYPE": "LEATHER"},
    )
    db.add(revision_2_1)
    
    revision_2_2 = BOMVersionRevision(
        bom_version_id=version_2.id,
        revision_number=2,
        revision_letter="B",
        change_type="COMPONENT_ADDED",
        change_description="Added extra pocket zippers for organizer compartments",
        previous_selections={"COLOR": "BLACK", "SIZE": "LARGE", "MATERIAL_TYPE": "LEATHER"},
        current_selections={"COLOR": "BLACK", "SIZE": "LARGE", "MATERIAL_TYPE": "LEATHER"},
        changed_fields={"added_component": "RM-ZIPPER-MED x2"}
    )
    db.add(revision_2_2)
    db.flush()
    
    print(f"  ✓ VERSION 2 (Premium Large) with {len(components_v2)} components")
    print(f"    ├─ Revision A: Created with leather panels (qty 3), large zipper")
    print(f"    └─ Revision B: Added 2x pocket zippers & increased thread")
    
    # ============ VERSION 3: Red Leather Variant ============
    version_3 = BOMVersion(
        bom_id=bom.id,
        version_number=3,
        version_name="Red Leather Configuration - Medium",
        characteristic_selections={"COLOR": "RED", "SIZE": "MEDIUM", "MATERIAL_TYPE": "LEATHER"},
        status="DRAFT",
        description="Red leather variant - currently in development"
    )
    db.add(version_3)
    db.flush()
    
    # Add components for Version 3
    components_v3 = [
        BOMVersionComponent(
            bom_version_id=version_3.id,
            component_id=leather_panel_red.id,
            sequence=1,
            quantity=2,
            uom="NOS",
            scrap_percent=5.0,
            condition_rule="COLOR='RED'",
            notes="Red leather body panels"
        ),
        BOMVersionComponent(
            bom_version_id=version_3.id,
            component_id=strap_red.id,
            sequence=2,
            quantity=2,
            uom="NOS",
            scrap_percent=2.0,
            condition_rule="COLOR='RED'",
            notes="Red leather straps"
        ),
        BOMVersionComponent(
            bom_version_id=version_3.id,
            component_id=zipper_med.id,
            sequence=3,
            quantity=1,
            uom="NOS",
            scrap_percent=1.0,
            notes="Main compartment zipper"
        ),
        BOMVersionComponent(
            bom_version_id=version_3.id,
            component_id=thread.id,
            sequence=4,
            quantity=0.5,
            uom="KG",
            scrap_percent=0.5,
            notes="Stitching material"
        ),
    ]
    for comp in components_v3:
        db.add(comp)
    db.flush()
    
    # Create revision for Version 3
    revision_3_1 = BOMVersionRevision(
        bom_version_id=version_3.id,
        revision_number=1,
        revision_letter="A",
        change_type="CREATED",
        change_description="Created Version 3 - Red leather variant for premium line",
        current_selections={"COLOR": "RED", "SIZE": "MEDIUM", "MATERIAL_TYPE": "LEATHER"},
    )
    db.add(revision_3_1)
    db.flush()
    
    print(f"  ✓ VERSION 3 (Red Leather) with {len(components_v3)} components")
    print(f"    └─ Revision A: Created with red leather panels & straps")
    
    db.commit()
    print("\n✅ BOM Versions & Revisions created successfully!\n")


def create_admin_user(db: Session):
    """Create admin user for testing"""
    
    if db.query(User).filter_by(email="admin@crm.local").first():
        print("✓ Admin user already exists, skipping...")
        return
    
    print("👤 Creating admin user...")
    admin = User(
        email="admin@crm.local",
        full_name="System Administrator",
        hashed_password=get_password_hash("admin123"),
        is_active=True,
        is_superuser=True
    )
    db.add(admin)
    db.commit()
    print("✅ Admin user created (email: admin@crm.local, password: admin123)\n")


def main():
    """Run complete seed data creation"""
    db = SessionLocal()
    
    try:
        print("\n" + "="*60)
        print("  🌱 SEEDING COMPLETE BOM MANAGEMENT SYSTEM")
        print("="*60)
        
        create_material_master(db)
        create_characteristics(db)
        create_bom_versions(db)
        create_admin_user(db)
        
        # Summary
        print("\n" + "="*60)
        print("  ✅ SEED DATA CREATION COMPLETED SUCCESSFULLY!")
        print("="*60)
        print("\n📊 Summary:")
        print(f"  • Materials: {db.query(Material).count()}")
        print(f"  • BOMs: {db.query(BOMHeader).count()}")
        print(f"  • Characteristics: {db.query(BOMCharacteristic).count()}")
        print(f"  • BOM Versions: {db.query(BOMVersion).count()}")
        print(f"  • Version Revisions: {db.query(BOMVersionRevision).count()}")
        print("\n🎯 Test Data Created:")
        print("  ✓ Material Master with Raw Materials, Semi-Finished & Finished Goods")
        print("  ✓ Premium Leather Handbag BOM (Configurable)")
        print("  ✓ Characteristics: COLOR, SIZE, MATERIAL_TYPE")
        print("  ✓ 3 BOM Versions with complete revision history")
        print("\n🔐 Admin Account:")
        print("  • Username: admin")
        print("  • Password: admin123")
        print("\n" + "="*60 + "\n")
        
    except Exception as e:
        print(f"\n❌ Error during seeding: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()


if __name__ == "__main__":
    main()
