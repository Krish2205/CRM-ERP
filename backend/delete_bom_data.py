#!/usr/bin/env python
"""
Script to delete all BOM data from the database
"""

from app.db.session import SessionLocal
from app.models import (
    BOMHeader,
    BOMComponent,
    BOMRevisionHistory,
    BOMChangeOrder,
    BOMAlternate,
    BOMSubstitute,
    BOMWhereUsed,
    BOMCharacteristic,
    BOMCharacteristicValue,
    BOMVersion,
    BOMVersionRevision,
    BOMVersionComponent,
    BOMSelectionVariant,
    ConfigurationBOM,
    ConfigurationBOMComponent,
    SuperBOM,
    SuperBOMComponent
)

def delete_all_bom_data():
    """Delete all BOM-related data from the database"""
    db = SessionLocal()
    try:
        print("🗑️  Starting BOM data deletion...")
        print("-" * 50)
        
        # List of models to delete (order matters - delete children first)
        models_to_delete = [
            (BOMSelectionVariant, "BOMSelectionVariant"),
            (BOMVersionComponent, "BOMVersionComponent"),
            (BOMVersionRevision, "BOMVersionRevision"),
            (BOMVersion, "BOMVersion"),
            (BOMCharacteristicValue, "BOMCharacteristicValue"),
            (BOMCharacteristic, "BOMCharacteristic"),
            (ConfigurationBOMComponent, "ConfigurationBOMComponent"),
            (ConfigurationBOM, "ConfigurationBOM"),
            (SuperBOMComponent, "SuperBOMComponent"),
            (SuperBOM, "SuperBOM"),
            (BOMWhereUsed, "BOMWhereUsed"),
            (BOMSubstitute, "BOMSubstitute"),
            (BOMAlternate, "BOMAlternate"),
            (BOMChangeOrder, "BOMChangeOrder"),
            (BOMRevisionHistory, "BOMRevisionHistory"),
            (BOMComponent, "BOMComponent"),
            (BOMHeader, "BOMHeader"),
        ]
        
        total_deleted = 0
        
        for model, name in models_to_delete:
            count = db.query(model).delete(synchronize_session=False)
            if count > 0:
                print(f"✅ Deleted {count} records from {name}")
                total_deleted += count
            else:
                print(f"ℹ️  No records found in {name}")
        
        db.commit()
        print("-" * 50)
        print(f"🎉 Successfully deleted {total_deleted} total BOM records!")
        
    except Exception as e:
        db.rollback()
        print(f"❌ Error during deletion: {str(e)}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    delete_all_bom_data()
