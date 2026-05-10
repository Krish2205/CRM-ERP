from sqlalchemy.orm import Session
from app.db import model_registry  # noqa: F401
from app.db.base import Base
from app.db.session import engine
from app.models.material import Material
from app.models.bom import (
    BOMHeader, BOMComponent, BOMRevisionHistory, 
    BOMChangeOrder, BOMAlternate, BOMSubstitute, BOMWhereUsed
)
from app.models.characteristics import (
    Characteristic, CharacteristicValue, ProductCharacteristic,
    SuperBOM, SuperBOMComponent, BOMConfiguration, ConfigurationBOM,
    ConfigurationBOMComponent
)
from app.models.user import User
from app.core.security import get_password_hash

def init_db():
    """Initialize database tables"""
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Database tables created successfully!")

def create_sample_data(db: Session):
    """Create sample data for testing"""
    
    # Check if data already exists
    if db.query(Material).count() > 0:
        print("Sample data already exists. Skipping...")
        return
    
    print("Creating sample data...")
    
    # Create sample materials
    materials = [
        Material(
            code="RM-PP-001",
            name="PP Homopolymer Granules",
            material_type="RM",
            category="Polymers",
            base_uom="KG",
            standard_cost=120.00,
            scrap_percent=2.0,
            lead_time_days=7
        ),
        Material(
            code="RM-PE-001",
            name="LDPE Granules",
            material_type="RM",
            category="Polymers",
            base_uom="KG",
            standard_cost=110.00,
            scrap_percent=2.0,
            lead_time_days=7
        ),
        Material(
            code="SF-FILM-001",
            name="BOPP Base Film",
            material_type="SF",
            category="Films",
            base_uom="KG",
            standard_cost=180.00,
            lead_time_days=3
        ),
        Material(
            code="FG-BAG-001",
            name="Laminated Shopping Bag",
            material_type="FG",
            category="Bags",
            base_uom="NOS",
            standard_cost=5.50,
            lead_time_days=2
        ),
    ]
    
    for mat in materials:
        db.add(mat)
    
    db.commit()
    print("✅ Sample materials created!")
    
    # Create sample BOM
    rm_pp = db.query(Material).filter(Material.code == "RM-PP-001").first()
    sf_film = db.query(Material).filter(Material.code == "SF-FILM-001").first()
    
    if sf_film and rm_pp:
        bom = BOMHeader(
            bom_number="BOM-FILM-001",
            revision="A",
            bom_name="BOPP Film Production BOM",
            material_id=sf_film.id,
            bom_type="Manufacturing",
            status="Active",
            output_qty=1000.0,
            output_uom="KG",
            batch_size=1000.0,
            process_scrap_percent=5.0,
            notes="Standard BOPP film production",
            is_primary=True
        )
        db.add(bom)
        db.commit()
        
        # Add component
        component = BOMComponent(
            bom_id=bom.id,
            component_id=rm_pp.id,
            sequence=10,
            find_number="1",
            quantity=1050.0,  # Including 5% scrap
            uom="KG",
            scrap_percent=5.0,
            is_critical=True,
            notes="Primary raw material"
        )
        db.add(component)
        db.commit()
        
        print("✅ Sample BOM created!")

if __name__ == "__main__":
    print("Initializing database...")
    init_db()
    print("✅ Database initialization complete!")
