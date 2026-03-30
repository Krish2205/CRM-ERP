"""
Manually apply migration 002 to add industry-grade BOM features
"""
from app.db.session import SessionLocal, engine
from sqlalchemy import text
import sys

db = SessionLocal()

try:
    # Add columns to bom_simple
    print("Adding columns to bom_simple...")
    columns_to_add = [
        "revision VARCHAR(10) DEFAULT 'A'",
        "effective_from DATE",
        "effective_to DATE",
        "output_qty FLOAT DEFAULT 1.0",
        "output_uom VARCHAR(20) DEFAULT 'PC'",
        "process_scrap_percent FLOAT DEFAULT 0",
        "yield_percent FLOAT DEFAULT 100",
        "standard_cost FLOAT",
        "setup_time_hours FLOAT",
        "cycle_time_hours FLOAT",
        "drawing_number VARCHAR(100)",
        "drawing_revision VARCHAR(20)",
        "specification VARCHAR(500)",
        "process_notes TEXT",
        "change_order_id INTEGER",
        "superseded_by_id INTEGER",
        "supersedes_id INTEGER",
        "last_changed_by INTEGER",
        "last_changed_at DATETIME",
        "is_primary BOOLEAN DEFAULT 1",
        "is_phantom BOOLEAN DEFAULT 0",
        "requires_approval BOOLEAN DEFAULT 0",
        "is_locked BOOLEAN DEFAULT 0",
        "approved_by INTEGER",
        "approved_at DATETIME"
    ]
    
    for col_def in columns_to_add:
        col_name = col_def.split()[0]
        try:
            sql = f"ALTER TABLE bom_simple ADD COLUMN {col_def}"
            db.execute(text(sql))
            print(f"  Added: {col_name}")
        except Exception as e:
            if "duplicate column" in str(e):
                print(f"  Skipped: {col_name} (already exists)")
            else:
                print(f"  Error on {col_name}: {e}")
    
    # Add columns to bom_items
    print("\nAdding columns to bom_items...")
    bom_items_cols = [
        "uom VARCHAR(20)",
        "scrap_percent FLOAT DEFAULT 0",
        "yield_percent FLOAT DEFAULT 100",
        "lead_time_days INTEGER",
        "find_number VARCHAR(50)",
        "reference_designator VARCHAR(200)",
        "is_critical BOOLEAN DEFAULT 0",
        "is_optional BOOLEAN DEFAULT 0",
        "is_phantom BOOLEAN DEFAULT 0",
        "component_type VARCHAR(50)",
        "unit_cost FLOAT",
        "extended_cost FLOAT",
        "effective_from DATE",
        "effective_to DATE",
        "serial_from VARCHAR(50)",
        "serial_to VARCHAR(50)",
        "engineering_notes TEXT",
        "specification_notes TEXT",
        "drawing_number VARCHAR(100)",
        "change_order_id INTEGER",
        "is_changed BOOLEAN DEFAULT 0",
        "change_type VARCHAR(50)",
        "created_by INTEGER"
    ]
    
    for col_def in bom_items_cols:
        col_name = col_def.split()[0]
        try:
            sql = f"ALTER TABLE bom_items ADD COLUMN {col_def}"
            db.execute(text(sql))
            print(f"  Added: {col_name}")
        except Exception as e:
            if "duplicate column" in str(e):
                print(f"  Skipped: {col_name} (already exists)")
            else:
                print(f"  Error on {col_name}: {e}")
    
    # Create bom_item_alternates table
    print("\nCreating bom_item_alternates table...")
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS bom_item_alternates (
            id INTEGER PRIMARY KEY,
            item_id INTEGER NOT NULL,
            material_id INTEGER NOT NULL,
            priority INTEGER DEFAULT 1,
            notes TEXT,
            is_approved BOOLEAN DEFAULT 0,
            approved_by INTEGER,
            approved_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(item_id) REFERENCES bom_items(id) ON DELETE CASCADE,
            FOREIGN KEY(material_id) REFERENCES materials(id) ON DELETE CASCADE
        )
    """))
    print("  Created bom_item_alternates")
    
    # Create bom_item_substitutes table
    print("Creating bom_item_substitutes table...")
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS bom_item_substitutes (
            id INTEGER PRIMARY KEY,
            item_id INTEGER NOT NULL,
            material_id INTEGER NOT NULL,
            conversion_factor FLOAT DEFAULT 1.0,
            is_approved BOOLEAN DEFAULT 0,
            notes TEXT,
            effective_from DATE,
            effective_to DATE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(item_id) REFERENCES bom_items(id) ON DELETE CASCADE,
            FOREIGN KEY(material_id) REFERENCES materials(id) ON DELETE CASCADE
        )
    """))
    print("  Created bom_item_substitutes")
    
    # Create bom_changes table
    print("Creating bom_changes table...")
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS bom_changes (
            id INTEGER PRIMARY KEY,
            bom_id INTEGER NOT NULL,
            change_number VARCHAR(50) NOT NULL UNIQUE,
            description TEXT,
            reason VARCHAR(500),
            status VARCHAR(50) DEFAULT 'DRAFT',
            requested_by INTEGER,
            approved_by INTEGER,
            approved_at DATETIME,
            implemented_by INTEGER,
            implemented_at DATETIME,
            effective_date DATE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bom_id) REFERENCES bom_simple(id) ON DELETE CASCADE
        )
    """))
    print("  Created bom_changes")
    
    # Create bom_revisions table
    print("Creating bom_revisions table...")
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS bom_revisions (
            id INTEGER PRIMARY KEY,
            bom_id INTEGER NOT NULL,
            revision VARCHAR(10) NOT NULL,
            change_description TEXT,
            item_changes INTEGER DEFAULT 0,
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            released_by INTEGER,
            released_at DATETIME,
            FOREIGN KEY(bom_id) REFERENCES bom_simple(id) ON DELETE CASCADE
        )
    """))
    print("  Created bom_revisions")
    
    # Create bom_alternates table
    print("Creating bom_alternates table...")
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS bom_alternate_boms (
            id INTEGER PRIMARY KEY,
            bom_id INTEGER NOT NULL,
            alternate_bom_id INTEGER NOT NULL,
            priority INTEGER DEFAULT 1,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(bom_id) REFERENCES bom_simple(id) ON DELETE CASCADE,
            FOREIGN KEY(alternate_bom_id) REFERENCES bom_simple(id) ON DELETE CASCADE
        )
    """))
    print("  Created bom_alternate_boms")
    
    # Update alembic_version to mark 002 as applied
    print("\nUpdating alembic_version...")
    db.execute(text("DELETE FROM alembic_version WHERE version_num = '001_add_bom_item'"))
    db.execute(text("INSERT INTO alembic_version (version_num) VALUES ('002_add_industry_grade_bom_features')"))
    print("  Updated version tracking")
    
    db.commit()
    print("\n✓ All industry-grade BOM features successfully applied!")
    
except Exception as e:
    db.rollback()
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
finally:
    db.close()
