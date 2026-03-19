"""
Script to seed Canvas Bag material with configurable characteristics
This sets up the entire Canvas Bag multi-BOM system in one command.
"""

import sys
sys.path.insert(0, '/backend')

from sqlalchemy.orm import Session
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import (
    Material,
    Characteristic,
    CharacteristicValue,
    ProductCharacteristic
)
from datetime import datetime


def seed_canvas_bag_system():
    """Create Canvas Bag material with all configurable characteristics"""
    
    db = SessionLocal()
    
    try:
        # 1. Create Canvas Bag Material
        print("✓ Creating Canvas Bag Material...")
        canvas_bag = Material(
            code="CANVAS-BAG",
            name="Canvas Bag",
            material_type="FG",  # Finished Good
            category="Finished Goods",
            base_uom="PC",
            standard_cost=100.00,
            is_configurable=True,
            is_active=True,
            notes="Configurable Canvas Bag with multiple characteristics"
        )
        db.add(canvas_bag)
        db.flush()
        canvas_bag_id = canvas_bag.id
        print(f"  ✅ Canvas Bag created successfully (ID: {canvas_bag_id})")
        
        # 2. Create Characteristics
        print("\n✓ Creating Characteristics...")
        
        characteristics_data = [
            {
                "code": "COLOR",
                "name": "Color",
                "data_type": "String",
                "is_mandatory": True,
                "values": [
                    ("RED", "Red Color", 1),
                    ("BLUE", "Blue Color", 2),
                    ("GREEN", "Green Color", 3),
                    ("BLACK", "Black Color", 4),
                    ("NAVY", "Navy Blue", 5),
                    ("WHITE", "White Color", 6),
                    ("BROWN", "Brown Color", 7),
                ]
            },
            {
                "code": "SIZE",
                "name": "Bag Size",
                "data_type": "String",
                "unit": "L",
                "is_mandatory": True,
                "values": [
                    ("SMALL", "Small Size (20L)", 1),
                    ("MEDIUM", "Medium Size (30L)", 2),
                    ("LARGE", "Large Size (40L)", 3),
                    ("XLARGE", "Extra Large Size (50L)", 4),
                ]
            },
            {
                "code": "PATTERN",
                "name": "Pattern Design",
                "data_type": "String",
                "is_mandatory": False,
                "values": [
                    ("SOLID", "Solid Color", 1),
                    ("STRIPED", "Striped Pattern", 2),
                    ("CHECKERED", "Checkered Pattern", 3),
                    ("PRINTED", "Printed Design", 4),
                ]
            },
            {
                "code": "LINING",
                "name": "Lining Material",
                "data_type": "String",
                "is_mandatory": False,
                "values": [
                    ("NONE", "No Lining", 0),
                    ("COTTON", "Cotton Lining", 1),
                    ("POLYESTER", "Polyester Lining", 2),
                    ("SATIN", "Satin Lining", 3),
                    ("NYLON", "Nylon Lining", 4),
                ]
            },
            {
                "code": "WATERPROOF",
                "name": "Waterproof Coating",
                "data_type": "String",
                "is_mandatory": False,
                "values": [
                    ("NO", "No Waterproof", 1),
                    ("YES", "Waterproof Coating", 2),
                ]
            },
            {
                "code": "STRAP_TYPE",
                "name": "Strap Type",
                "data_type": "String",
                "is_mandatory": False,
                "values": [
                    ("SINGLE", "Single Strap", 1),
                    ("DOUBLE", "Double Strap", 2),
                    ("CROSSBODY", "Crossbody Strap", 3),
                ]
            },
            {
                "code": "HANDLE_STYLE",
                "name": "Handle Style",
                "data_type": "String",
                "is_mandatory": False,
                "values": [
                    ("SHORT", "Short Handle", 1),
                    ("LONG", "Long Handle", 2),
                    ("SHOULDER", "Shoulder Handle", 3),
                ]
            }
        ]
        
        char_map = {}
        for char_data in characteristics_data:
            # Check if characteristic already exists
            existing_char = db.query(Characteristic).filter(
                Characteristic.char_code == char_data["code"]
            ).first()
            
            if existing_char:
                print(f"  ⚠️  Characteristic '{char_data['code']}' already exists, skipping...")
                char_map[char_data["code"]] = existing_char.id
                continue
            
            characteristic = Characteristic(
                char_code=char_data["code"],
                char_name=char_data["name"],
                data_type=char_data["data_type"],
                unit=char_data.get("unit"),
                is_mandatory=char_data["is_mandatory"],
                is_active=True
            )
            db.add(characteristic)
            db.flush()
            char_map[char_data["code"]] = characteristic.id
            print(f"  ✅ Created characteristic: {char_data['code']} - {char_data['name']}")
            
            # Create characteristic values
            for value_code, value_desc, sort_order in char_data["values"]:
                # Check if value already exists
                existing_value = db.query(CharacteristicValue).filter(
                    CharacteristicValue.char_id == characteristic.id,
                    CharacteristicValue.value_code == value_code
                ).first()
                
                if not existing_value:
                    char_value = CharacteristicValue(
                        char_id=characteristic.id,
                        value_code=value_code,
                        value_description=value_desc,
                        sort_order=sort_order,
                        is_default=(value_code == "SOLID") if char_data["code"] == "PATTERN" else False,
                        is_active=True
                    )
                    db.add(char_value)
            
            print(f"    • Added {len(char_data['values'])} values")
        
        db.commit()
        
        # 3. Link Characteristics to Canvas Bag
        print("\n✓ Linking Characteristics to Canvas Bag...")
        sequence = 1
        for char_code in ["COLOR", "SIZE", "PATTERN", "LINING", "WATERPROOF", "STRAP_TYPE", "HANDLE_STYLE"]:
            if char_code not in char_map:
                print(f"  ⚠️  Characteristic {char_code} not found, skipping...")
                continue
            
            # Check if already linked
            existing_link = db.query(ProductCharacteristic).filter(
                ProductCharacteristic.product_id == canvas_bag_id,
                ProductCharacteristic.char_id == char_map[char_code]
            ).first()
            
            if existing_link:
                print(f"  ⚠️  {char_code} already linked to Canvas Bag, skipping...")
                continue
            
            is_required = char_code in ["COLOR", "SIZE"]  # Color and Size are required
            product_char = ProductCharacteristic(
                product_id=canvas_bag_id,
                char_id=char_map[char_code],
                is_required=is_required,
                allow_multiple_values=False,
                sequence=sequence
            )
            db.add(product_char)
            print(f"  ✅ Linked {char_code} to Canvas Bag (Required: {is_required})")
            sequence += 1
        
        db.commit()
        
        print("\n" + "="*60)
        print("✨ SETUP COMPLETE!")
        print("="*60)
        print(f"""
Canvas Bag Multi-BOM System is now ready to use!

📦 Material Created:
  • Code: CANVAS-BAG
  • Name: Canvas Bag
  • Type: Finished Good (FG)
  • Configurable: YES

🎨 Characteristics Created:
  • COLOR (Required) - Red, Blue, Green, Black, Navy, White, Brown
  • SIZE (Required) - Small, Medium, Large, Extra Large
  • PATTERN (Optional) - Solid, Striped, Checkered, Printed
  • LINING (Optional) - None, Cotton, Polyester, Satin, Nylon
  • WATERPROOF (Optional) - Yes, No
  • STRAP_TYPE (Optional) - Single, Double, Crossbody
  • HANDLE_STYLE (Optional) - Short, Long, Shoulder

📋 Next Steps:
1. Create BOMs with characteristic selections using:
   POST /api/bom-variants/

2. Get all variants for Canvas Bag using:
   GET /api/bom-variants/1

3. See CANVAS_BAG_MULTI_BOM_GUIDE.md for detailed API documentation

Example API Call:
POST /api/bom-variants/
{{
  "material_id": {canvas_bag_id},
  "variant_name": "Red Large Canvas Bag",
  "selections": {{
    "COLOR": "RED",
    "SIZE": "LARGE",
    "PATTERN": "SOLID"
  }},
  "bom_components": []
}}
        """)
        
    except Exception as e:
        db.rollback()
        print(f"\n❌ Error: {str(e)}")
        import traceback
        traceback.print_exc()
        return False
    
    finally:
        db.close()
    
    return True


if __name__ == "__main__":
    print("🚀 Starting Canvas Bag Multi-BOM System Setup...\n")
    success = seed_canvas_bag_system()
    if success:
        print("\n✅ Seeding completed successfully!")
        sys.exit(0)
    else:
        print("\n❌ Seeding failed!")
        sys.exit(1)
