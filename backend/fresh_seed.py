#!/usr/bin/env python3
"""Fresh seed script - clears old data and creates clean database with admin user only"""

from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models import User, Material, BOMSimple, BOMItem
from app.core.security import get_password_hash
import time

def recreate_fresh_database():
    """Recreate fresh database"""
    db = SessionLocal()
    
    try:
        print("=" * 70)
        print("🔄 RECREATING FRESH DATABASE")
        print("=" * 70)
        
        # Drop all tables
        print("\n🗑️  Dropping all tables...")
        Base.metadata.drop_all(bind=engine)
        print("✅ Tables dropped")
        
        # Recreate all tables
        print("🔨 Creating fresh tables...")
        Base.metadata.create_all(bind=engine)
        print("✅ Tables created")
        
        # Create admin user
        print("\n👤 Creating admin user...")
        admin = User(
            email="admin@test.com",
            hashed_password=get_password_hash("admin123"),
            is_active=True,
            username="admin"
        )
        db.add(admin)
        db.commit()
        print(f"✅ Admin user created: admin@test.com / admin123")
        
        # Verify
        user_count = db.query(User).count()
        material_count = db.query(Material).count()
        bom_count = db.query(BOMSimple).count()
        item_count = db.query(BOMItem).count()
        
        print("\n" + "=" * 70)
        print("✅ FRESH DATABASE READY!")
        print("=" * 70)
        print(f"Final database state:")
        print(f"  - Users: {user_count}")
        print(f"  - Materials: {material_count}")
        print(f"  - BOMs: {bom_count}")
        print(f"  - BOM Items: {item_count}")
        print("\n📝 Database is clean and ready for fresh data!")
        print("=" * 70)
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
        raise
    finally:
        db.close()

if __name__ == "__main__":
    recreate_fresh_database()
