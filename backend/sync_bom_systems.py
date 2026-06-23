
import sys
import os

# Add the backend directory to sys.path
sys.path.append(os.getcwd())

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app.core.config import settings
from app.models.material import Material, MaterialCharacteristicValue
from app.models.characteristics_v2 import GlobalCharacteristic, GlobalCharacteristicValue, CharacteristicClass, CharacteristicClassItem
from app.models.bom import BOMHeader, BOMComponent
from app.models.bom_item import BOMSimple, BOMItem, ItemType
from app.models.approval import ApprovalLog
from app.models.user import User

# Database Setup
engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
db = SessionLocal()

def populate_both_bom_systems():
    print("Populating both Standard (BOMHeader) and Simple (BOMSimple) systems...")
    
    # 1. Get Materials
    fg_configurable = db.query(Material).filter(Material.code == "FG-WB-001").first()
    fg_standard = db.query(Material).filter(Material.code == "FG-WB-STD").first()
    
    rm_pp = db.query(Material).filter(Material.code == "RM-PP-RAFFIA").first()
    rm_cc = db.query(Material).filter(Material.code == "RM-CC-FILLER").first()
    rm_mb_wht = db.query(Material).filter(Material.code == "RM-MB-WHITE").first()
    rm_thread = db.query(Material).filter(Material.code == "RM-THREAD-PP").first()
    
    if not fg_configurable or not fg_standard:
        print("Required materials not found. Please run the previous reset script first.")
        return

    # ==========================================
    # POPULATE SIMPLE BOM SYSTEM (BOMSimple)
    # This is what shows up in the 'BOM Management' page with Cards
    # ==========================================
    
    # Simple BOM for Standard Bag
    simple_std = BOMSimple(
        finished_good_id=fg_standard.id,
        bom_name="Standard Production Specification",
        description="Standard 50kg bag manufacturing spec",
        version="1.0",
        status="Active",
        is_active=True,
        is_primary=True,
        output_qty=1.0,
        output_uom="PCS"
    )
    db.add(simple_std)
    db.flush()
    
    # Hierarchy for Simple BOM
    # Assembly: Fabric
    simple_fab = BOMItem(
        bom_id=simple_std.id,
        item_type=ItemType.ASSEMBLY,
        name="Fabric Assembly",
        description="Base woven fabric section",
        quantity=1.0,
        uom="PCS",
        sequence=10
    )
    db.add(simple_fab)
    db.flush()
    
    db.add(BOMItem(
        bom_id=simple_std.id,
        parent_id=simple_fab.id,
        item_type=ItemType.COMPONENT,
        material_id=rm_pp.id,
        quantity=0.085,
        uom="KG",
        sequence=11
    ))
    db.add(BOMItem(
        bom_id=simple_std.id,
        parent_id=simple_fab.id,
        item_type=ItemType.COMPONENT,
        material_id=rm_cc.id,
        quantity=0.010,
        uom="KG",
        sequence=12
    ))
    
    # Simple BOM for Configurable Bag
    simple_cfg = BOMSimple(
        finished_good_id=fg_configurable.id,
        bom_name="Master Configurable Spec",
        description="Super BOM configuration for Elite bags",
        version="1.0",
        status="Active",
        is_active=True,
        is_primary=True,
        output_qty=1.0,
        output_uom="PCS"
    )
    db.add(simple_cfg)
    db.flush()
    
    db.add(BOMItem(
        bom_id=simple_cfg.id,
        item_type=ItemType.COMPONENT,
        material_id=rm_pp.id,
        quantity=0.090,
        uom="KG",
        sequence=10
    ))

    # ==========================================
    # ENSURE STANDARD BOM SYSTEM (BOMHeader) IS SYNCED
    # ==========================================
    # I already populated these in the previous step, 
    # but I'll ensure they are 'Active' and 'Primary'
    
    boms = db.query(BOMHeader).all()
    for b in boms:
        b.status = "Active"
        b.is_active = True
        b.is_primary = True
    
    db.commit()
    print("✅ BOM data populated in both Simple and Standard systems successfully!")

if __name__ == "__main__":
    try:
        populate_both_bom_systems()
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        db.close()
