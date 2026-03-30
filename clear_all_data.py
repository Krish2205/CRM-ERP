#!/usr/bin/env python3
"""Clear all seeded data from the database"""

import sys
import os

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))
os.chdir(os.path.join(os.path.dirname(__file__), 'backend'))

from app.db.session import SessionLocal
from app.models import Material, BOMSimple, BOMItem, User
from sqlalchemy import text

def clear_database():
    """Clear all seeded data while keeping schema"""
    db = SessionLocal()
    
    try:
        print("=" * 70)
        print("🗑️  CLEARING ALL SEEDED DATA")
        print("=" * 70)
        
        # Get counts before deletion
        bom_count = db.query(BOMSimple).count()
        item_count = db.query(BOMItem).count()
        material_count = db.query(Material).count()
        user_count = db.query(User).count()
        
        print(f"\nCurrent database state:")
        print(f"  - Materials: {material_count}")
        print(f"  - BOMs: {bom_count}")
        print(f"  - BOM Items: {item_count}")
        print(f"  - Users: {user_count}")
        
        # Delete in correct order (foreign key constraints)
        print(f"\n🔄 Deleting BOM Items...")
        deleted_items = db.query(BOMItem).delete(synchronize_session=False)
        print(f"   ✅ Deleted {deleted_items} BOM items")
        
        print(f"🔄 Deleting BOMs...")
        deleted_boms = db.query(BOMSimple).delete(synchronize_session=False)
        print(f"   ✅ Deleted {deleted_boms} BOMs")
        
        print(f"🔄 Deleting Materials...")
        deleted_materials = db.query(Material).delete(synchronize_session=False)
        print(f"   ✅ Deleted {deleted_materials} materials")
        
        # Keep admin user but delete others
        print(f"🔄 Cleaning Users...")
        deleted_users = db.query(User).filter(User.email != 'admin@test.com').delete(synchronize_session=False)
        print(f"   ✅ Deleted {deleted_users} users (kept admin@test.com)")
        
        # Commit all deletions
        db.commit()
        
        # Verify deletion
        print(f"\n✅ Database cleared successfully!")
        print(f"\nFinal database state:")
        print(f"  - Materials: {db.query(Material).count()}")
        print(f"  - BOMs: {db.query(BOMSimple).count()}")
        print(f"  - BOM Items: {db.query(BOMItem).count()}")
        print(f"  - Users: {db.query(User).count()}")
        
        print("\n" + "=" * 70)
        print("📝 Database is now clean and ready for fresh data!")
        print("=" * 70)
        
    except Exception as e:
        print(f"\n❌ Error clearing database: {e}")
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    clear_database()
