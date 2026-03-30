#!/usr/bin/env python3
"""
POST-RESTART CLEANUP SCRIPT
Run this immediately after restarting your computer
"""

import os
import sys
from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models import User
from app.core.security import get_password_hash

def cleanup_after_restart():
    """Clean up database after restart"""
    
    print("=" * 70)
    print("✅ POST-RESTART CLEANUP")
    print("=" * 70)
    
    db_file = "bopp_erp.db"
    
    # Check if database exists
    if not os.path.exists(db_file):
        print(f"\n✅ Database file not found - will be created fresh!")
        recreate_fresh_db()
    else:
        print(f"\n⚠️  Database file still exists: {db_file}")
        print("   Attempting to delete...")
        
        try:
            os.remove(db_file)
            print(f"   ✅ Deleted!")
            recreate_fresh_db()
        except Exception as e:
            print(f"   ❌ Could not delete: {e}")
            print(f"\n📋 Try manual deletion:")
            print(f"   1. Delete {os.path.abspath(db_file)} manually")
            print(f"   2. Restart and run this script again")
            sys.exit(1)

def recreate_fresh_db():
    """Recreate fresh database"""
    print("\n🔨 Creating fresh database...")
    
    db = SessionLocal()
    try:
        # Create all tables
        Base.metadata.create_all(bind=engine)
        
        # Create admin user
        admin = User(
            email="admin@test.com",
            hashed_password=get_password_hash("admin123"),
            is_active=True,
            username="admin"
        )
        db.add(admin)
        db.commit()
        
        print("✅ Fresh database created!")
        print(f"\n📊 Database Status:")
        print(f"   - Admin user: admin@test.com / admin123")
        print(f"   - BOMs: 0 (ready for new data)")
        print(f"   - Materials: 0 (ready for new data)")
        
        print("\n" + "=" * 70)
        print("✅ READY TO USE!")
        print("=" * 70)
        print("\nYour database is now clean and fresh!")
        print("You can now:")
        print("  1. Start the backend server")
        print("  2. Start the frontend")
        print("  3. Begin creating new BOMs")
        
    except Exception as e:
        print(f"❌ Error creating database: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
        sys.exit(1)
    finally:
        db.close()

if __name__ == "__main__":
    cleanup_after_restart()
