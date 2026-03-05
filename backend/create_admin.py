"""
Create default admin user: admin@test.com / admin123
Run this once: python create_admin.py
"""

import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

from app.db.session import SessionLocal
from app.models.user import User
from app.core.security import get_password_hash

def create_admin_user():
    db = SessionLocal()
    
    try:
        # Check if admin already exists
        existing_admin = db.query(User).filter(User.email == "admin@test.com").first()
        
        if existing_admin:
            print("⚠️  Admin user already exists!")
            print("📧 Email: admin@test.com")
            print("🔑 Password: admin123")
            return
        
        # Create admin user
        admin_user = User(
            email="admin@test.com",
            password_hash=get_password_hash("admin123"),
            full_name="Admin User",
            role="Admin",
            is_active=True
        )
        
        db.add(admin_user)
        db.commit()
        
        print("=" * 50)
        print("✅ Admin user created successfully!")
        print("=" * 50)
        print("📧 Email:    admin@test.com")
        print("🔑 Password: admin123")
        print("=" * 50)
        print("\n⚠️  IMPORTANT: Change this password after first login!")
        print("\n🚀 You can now login at: http://localhost:5173/login")
        
    except Exception as e:
        print(f"❌ Error creating admin user: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    create_admin_user()