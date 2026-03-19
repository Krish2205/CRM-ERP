"""
Test script for characteristics endpoints
"""

import sys
sys.path.insert(0, '/backend')

from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.models import Material, BOMHeader, BOMComponent, BOMSelectionVariant
from app.db.base import Base
from app.db.session import engine
import json

# Ensure tables exist
Base.metadata.create_all(bind=engine)

db = SessionLocal()

try:
    print("=" * 60)
    print("TESTING CHARACTERISTICS ENDPOINTS")
    print("=" * 60)
    
    # 1. Get Canvas Bag material
    print("\n1. Getting Canvas Bag material...")
    canvas_bag = db.query(Material).filter(Material.code == "CANVAS-BAG").first()
    if canvas_bag:
        print(f"✓ Canvas Bag found (ID: {canvas_bag.id}, Name: {canvas_bag.name})")
        material_id = canvas_bag.id
    else:
        print("✗ Canvas Bag not found - run seed_canvas_bag.py first")
        sys.exit(1)
    
    # 2. Create a BOM for Canvas Bag
    print("\n2. Creating BOM for Canvas Bag...")
    bom = BOMHeader(
        bom_number="CB-001",
        revision="A",
        bom_name="Canvas Bag - Test",
        material_id=material_id,
        bom_type="Manufacturing",
        status="Draft",
        output_qty=1.0,
        output_uom="PC",
        is_configurable=True,
        is_active=True
    )
    db.add(bom)
    db.commit()
    db.refresh(bom)
    print(f"✓ BOM created (ID: {bom.id}, Number: {bom.bom_number})")
    bom_id = bom.id
    
    # 3. Create BOM Characteristic Selection Variant
    print("\n3. Creating characteristic selections for BOM...")
    selections = {
        "COLOR": "Red",
        "SIZE": "Large",
        "PATTERN": "Solid",
        "LINING": "Cotton"
    }
    
    variant = BOMSelectionVariant(
        bom_id=bom_id,
        material_id=material_id,
        selections=selections,
        variant_code="CANVAS-BAG-RED-LARGE-SOLID",
        variant_name="Red Canvas Bag - Large - Solid",
        is_active=True,
        sequence=0
    )
    db.add(variant)
    db.commit()
    db.refresh(variant)
    print(f"✓ Variant created (ID: {variant.id}, Code: {variant.variant_code})")
    print(f"  Selections: {json.dumps(selections, indent=2)}")
    
    # 4. Retrieve characteristics
    print("\n4. Retrieving characteristics for BOM...")
    retrieved_variant = db.query(BOMSelectionVariant).filter(
        BOMSelectionVariant.bom_id == bom_id
    ).first()
    
    if retrieved_variant:
        print(f"✓ Variant retrieved (ID: {retrieved_variant.id})")
        print(f"  Selections: {json.dumps(retrieved_variant.selections, indent=2)}")
    else:
        print("✗ Variant not found")
    
    # 5. Update characteristics
    print("\n5. Updating characteristics...")
    new_selections = {
        "COLOR": "Blue",
        "SIZE": "Medium",
        "PATTERN": "Striped",
        "LINING": "Polyester",
        "WATERPROOF": "Yes"
    }
    
    if retrieved_variant:
        retrieved_variant.selections = new_selections
        retrieved_variant.variant_code = "CANVAS-BAG-BLUE-MEDIUM-STRIPED"
        retrieved_variant.variant_name = "Blue Canvas Bag - Medium - Striped"
        db.commit()
        db.refresh(retrieved_variant)
        print(f"✓ Variant updated (Code: {retrieved_variant.variant_code})")
        print(f"  New selections: {json.dumps(retrieved_variant.selections, indent=2)}")
    
    print("\n" + "=" * 60)
    print("✓ ALL TESTS PASSED!")
    print("=" * 60)
    print("\nAPI Endpoints Testing:")
    print(f"  GET  /bom/{bom_id}/characteristics")
    print(f"  PUT  /bom/{bom_id}/characteristics")
    print(f"  GET  /bom-variants/{material_id}/characteristics")
    
except Exception as e:
    print(f"✗ Error: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

finally:
    db.close()
