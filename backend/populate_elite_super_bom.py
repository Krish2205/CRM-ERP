
import sys
import os

# Add the backend directory to sys.path
sys.path.append(os.getcwd())

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.models.material import Material
from app.models.characteristics import (
    Characteristic, CharacteristicValue, ProductCharacteristic,
    SuperBOM, SuperBOMComponent
)
from app.models.bom import BOMHeader
from app.models.approval import ApprovalLog

# Database Setup
engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
db = SessionLocal()

def populate_elite_super_bom():
    print("Populating Elite Woven Bag Hierarchical Super BOM...")
    
    # 1. Get/Create Configurable Finished Good
    fg = db.query(Material).filter(Material.code == "FG-WB-001").first()
    if not fg:
        print("Creating Configurable FG-WB-001...")
        fg = Material(
            code="FG-WB-001", 
            name="Elite Configurable Woven Bag", 
            material_type="FG", 
            base_uom="PCS",
            is_configurable=True,
            standard_cost=0.0
        )
        db.add(fg)
        db.flush()

    # 2. Setup Characteristics for this Product
    char_defs = [
        {"code": "PRINT_TYPE", "name": "Printing Type", "values": ["Flexo", "BOPP Laminated", "None"]},
        {"code": "LINER", "name": "Inner Liner", "values": ["None", "PE Liner"]},
        {"code": "BAG_COLOR", "name": "Bag Color", "values": ["White", "Yellow", "Blue"]},
        {"code": "GSM", "name": "Fabric GSM", "values": ["60", "70", "80"], "type": "Number"}
    ]
    
    for cdef in char_defs:
        char = db.query(Characteristic).filter(Characteristic.char_code == cdef["code"]).first()
        if not char:
            char = Characteristic(
                char_code=cdef["code"], 
                char_name=cdef["name"], 
                data_type=cdef.get("type", "String"),
                is_active=True
            )
            db.add(char)
            db.flush()
            
            for vcode in cdef["values"]:
                db.add(CharacteristicValue(
                    char_id=char.id, 
                    value_code=vcode, 
                    numeric_value=float(vcode) if cdef.get("type") == "Number" else None
                ))
            db.flush()
        
        # Assign to product if not assigned
        existing_pc = db.query(ProductCharacteristic).filter(
            ProductCharacteristic.product_id == fg.id,
            ProductCharacteristic.char_id == char.id
        ).first()
        if not existing_pc:
            db.add(ProductCharacteristic(product_id=fg.id, char_id=char.id))
    
    db.flush()

    # 3. Create Super BOM
    sb_number = "SBOM-WB-ELITE"
    existing_sb = db.query(SuperBOM).filter(SuperBOM.super_bom_number == sb_number).first()
    if existing_sb:
        db.delete(existing_sb)
        db.commit()
    
    sb = SuperBOM(
        product_id=fg.id,
        super_bom_number=sb_number,
        version="1.0",
        description="Hierarchical Super BOM for Elite Woven Bags",
        status="Active"
    )
    db.add(sb)
    db.flush()

    # 4. Create Components & Assemblies
    # Ensure raw materials exist
    rm_data = [
        {"code": "RM-PP-RAFFIA", "name": "PP Raffia Granules", "type": "RM", "uom": "KG", "cost": 95.0},
        {"code": "RM-CC-FILLER", "name": "Calcium Filler", "type": "RM", "uom": "KG", "cost": 25.0},
        {"code": "RM-INK-FLEXO", "name": "Flexo Printing Ink", "type": "RM", "uom": "KG", "cost": 350.0},
        {"code": "RM-BOPP-FILM", "name": "BOPP Lamination Film", "type": "RM", "uom": "KG", "cost": 180.0},
        {"code": "RM-PE-LINER", "name": "PE Inner Liner", "type": "RM", "uom": "PCS", "cost": 4.5},
        {"code": "RM-THREAD-PP", "name": "PP Sewing Thread", "type": "RM", "uom": "KG", "cost": 210.0}
    ]
    
    for r in rm_data:
        m = db.query(Material).filter(Material.code == r["code"]).first()
        if not m:
            db.add(Material(code=r["code"], name=r["name"], material_type=r["type"], base_uom=r["uom"], standard_cost=r["cost"]))
    db.flush()

    # Get component materials
    rm_pp = db.query(Material).filter(Material.code == "RM-PP-RAFFIA").first()
    rm_cc = db.query(Material).filter(Material.code == "RM-CC-FILLER").first()
    rm_ink = db.query(Material).filter(Material.code == "RM-INK-FLEXO").first()
    rm_film = db.query(Material).filter(Material.code == "RM-BOPP-FILM").first()
    rm_liner = db.query(Material).filter(Material.code == "RM-PE-LINER").first()
    rm_thread = db.query(Material).filter(Material.code == "RM-THREAD-PP").first()

    # --- Assembly: Fabric Section ---
    fabric_asm = SuperBOMComponent(
        super_bom_id=sb.id,
        is_assembly=True,
        assembly_name="Fabric Section",
        sequence=10,
        quantity=1.0,
        uom="PCS",
        notes="Base fabric structure"
    )
    db.add(fabric_asm)
    db.flush()

    # PP Granules (Qty depends on GSM)
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=fabric_asm.id,
        material_id=rm_pp.id,
        sequence=11,
        quantity=0.080, # Default
        quantity_formula="GSM * 0.0012", # Formula based on GSM selection
        uom="KG"
    ))

    # Filler
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=fabric_asm.id,
        material_id=rm_cc.id,
        sequence=12,
        quantity=0.010,
        uom="KG"
    ))

    # --- Assembly: Printing Section ---
    print_asm = SuperBOMComponent(
        super_bom_id=sb.id,
        is_assembly=True,
        assembly_name="Printing Section",
        sequence=20,
        quantity=1.0,
        uom="PCS",
        dependency_rule="PRINT_TYPE != 'None'"
    )
    db.add(print_asm)
    db.flush()

    # Flexo Ink
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=print_asm.id,
        material_id=rm_ink.id,
        sequence=21,
        quantity=0.002,
        uom="KG",
        dependency_rule="PRINT_TYPE == 'Flexo'"
    ))

    # BOPP Film
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=print_asm.id,
        material_id=rm_film.id,
        sequence=22,
        quantity=0.015,
        uom="KG",
        dependency_rule="PRINT_TYPE == 'BOPP Laminated'"
    ))

    # --- Assembly: Finishing ---
    finish_asm = SuperBOMComponent(
        super_bom_id=sb.id,
        is_assembly=True,
        assembly_name="Finishing Section",
        sequence=30,
        quantity=1.0,
        uom="PCS"
    )
    db.add(finish_asm)
    db.flush()

    # PE Liner
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=finish_asm.id,
        material_id=rm_liner.id,
        sequence=31,
        quantity=1.0,
        uom="PCS",
        dependency_rule="LINER == 'PE Liner'"
    ))

    # Thread
    db.add(SuperBOMComponent(
        super_bom_id=sb.id,
        parent_id=finish_asm.id,
        material_id=rm_thread.id,
        sequence=32,
        quantity=0.001,
        uom="KG"
    ))

    db.commit()
    print("SUCCESS: Elite Hierarchical Super BOM populated successfully!")

if __name__ == "__main__":
    try:
        populate_elite_super_bom()
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()
