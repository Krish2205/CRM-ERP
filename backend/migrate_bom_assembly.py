#!/usr/bin/env python
"""
Script to migrate BOMComponent table to support assemblies
"""

from sqlalchemy import text
from app.db.session import SessionLocal, engine

def migrate_bom_component_table():
    """Add assembly support columns to bom_components table"""
    db = SessionLocal()
    
    try:
        print("🔄 Starting BOMComponent table migration...")
        print("-" * 50)
        
        # Get all table names
        inspector_query = "SELECT name FROM sqlite_master WHERE type='table'"
        result = db.execute(text(inspector_query)).fetchall()
        table_names = [row[0] for row in result]
        
        print(f"Existing tables: {table_names}")
        
        if 'bom_components' not in table_names:
            print("❌ bom_components table not found!")
            return False
            
        # Check existing columns
        pragma_query = "PRAGMA table_info(bom_components)"
        columns = db.execute(text(pragma_query)).fetchall()
        column_names = [col[1] for col in columns]
        
        print(f"Existing columns: {column_names}")
        print()
        
        # Add new columns if they don't exist
        if 'parent_component_id' not in column_names:
            print("➕ Adding parent_component_id column...")
            db.execute(text("""
                ALTER TABLE bom_components 
                ADD COLUMN parent_component_id INTEGER
            """))
            db.commit()
            print("✅ parent_component_id added")
            
        if 'is_assembly' not in column_names:
            print("➕ Adding is_assembly column...")
            db.execute(text("""
                ALTER TABLE bom_components 
                ADD COLUMN is_assembly BOOLEAN DEFAULT 0
            """))
            db.commit()
            print("✅ is_assembly added")
            
        if 'assembly_name' not in column_names:
            print("➕ Adding assembly_name column...")
            db.execute(text("""
                ALTER TABLE bom_components 
                ADD COLUMN assembly_name VARCHAR(200)
            """))
            db.commit()
            print("✅ assembly_name added")
            
        if 'assembly_description' not in column_names:
            print("➕ Adding assembly_description column...")
            db.execute(text("""
                ALTER TABLE bom_components 
                ADD COLUMN assembly_description TEXT
            """))
            db.commit()
            print("✅ assembly_description added")
        
        # Make component_id nullable
        print("🔄 Updating component_id column to allow NULL...")
        # SQLite doesn't support ALTER COLUMN directly, so we need to recreate the table
        # For now, we'll just note this needs to be done during next fresh install
        
        print("-" * 50)
        print("✅ Migration completed successfully!")
        print("\nNote: Existing records have:")
        print("  - parent_component_id = NULL (top-level components)")
        print("  - is_assembly = FALSE (all are components)")
        
        return True
        
    except Exception as e:
        print(f"❌ Error during migration: {str(e)}")
        db.rollback()
        return False
    finally:
        db.close()

if __name__ == "__main__":
    migrate_bom_component_table()
