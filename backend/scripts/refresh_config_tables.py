
import sys
import os

# Add the backend directory to sys.path
sys.path.append(os.getcwd())

from sqlalchemy import create_engine, text
from app.core.config import settings
from app.db.base import Base
# Import models to ensure they are registered with Base
from app.models.characteristics import (
    Characteristic, CharacteristicValue, ProductCharacteristic,
    SuperBOM, SuperBOMComponent, BOMConfiguration, ConfigurationBOM,
    ConfigurationBOMComponent
)
from app.models.material import Material
from app.models.bom import BOMHeader, BOMComponent
from app.models.approval import ApprovalLog

# Database Setup
engine = create_engine(settings.DATABASE_URL)

def refresh_tables():
    print("Refreshing configuration tables to apply new schema...")
    
    tables_to_refresh = [
        "configuration_bom_components",
        "configuration_boms",
        "bom_configurations",
        "super_bom_components",
        "super_boms"
    ]
    
    with engine.connect() as conn:
        conn.execute(text("PRAGMA foreign_keys = OFF;"))
        for table in tables_to_refresh:
            print(f"Dropping table {table}...")
            conn.execute(text(f"DROP TABLE IF EXISTS {table};"))
        conn.execute(text("PRAGMA foreign_keys = ON;"))
        conn.commit()
    
    print("Recreating tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Configuration tables refreshed successfully!")

if __name__ == "__main__":
    refresh_tables()
