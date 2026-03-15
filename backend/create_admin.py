"""
Create admin user for the BOPP ERP system
Run this after migration to create initial admin account
"""

from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models.user import User
from app.models.material import Material
from app.models.bom import (
    BOMHeader, BOMComponent, BOMRevisionHistory,
    BOMChangeOrder, BOMAlternate, BOMSubstitute, BOMWhereUsed
)
from app.core.security import get_password_hash

def create_admin():
    """Create admin user and initialize database"""
    print("=" * 60)
    print("👤 CREATING ADMIN USER & INITIALIZING DATABASE")
    print("=" * 60)
    
    # Create ALL tables
    print("\n📋 Creating all database tables...")
    Base.metadata.create_all(bind=engine)
    print("✅ Tables created successfully!")
    
    db = SessionLocal()
    
    try:
        # Check if admin already exists
        existing_admin = db.query(User).filter(User.email == "admin@test.com").first()
        
        if existing_admin:
            print("\n⚠️  Admin user already exists!")
            print(f"   Email: {existing_admin.email}")
            print("\n🔄 Resetting password to: admin123")
            existing_admin.hashed_password = get_password_hash("admin123")
            db.commit()
            print("✅ Password reset successful!")
        else:
            # Create new admin
            print("\n➕ Creating new admin user...")
            admin = User(
                email="admin@test.com",
                hashed_password=get_password_hash("admin123"),
                full_name="System Administrator",
                is_active=True,
                is_superuser=True
            )
            db.add(admin)
            db.commit()
            db.refresh(admin)
            
            print("✅ Admin user created successfully!")
        
        print("\n" + "=" * 60)
        print("🔐 LOGIN CREDENTIALS:")
        print("=" * 60)
        print("   Email: admin@test.com")
        print("   Password: admin123")
        print("=" * 60)
        print("\n⚠️  IMPORTANT: Change this password in production!")
        print("\n📊 Database Summary:")
        print(f"   Users: {db.query(User).count()}")
        print(f"   Materials: {db.query(Material).count()}")
        print(f"   BOMs: {db.query(BOMHeader).count()}")
        print("\n🚀 You can now start the backend:")
        print("   python main.py")
        print("\n💡 To add sample data, run:")
        print("   python migrate_to_sqlite.py")
        print("=" * 60)
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin()