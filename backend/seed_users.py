#!/usr/bin/env python
"""Seed admin user to database"""

from app.db.session import engine
from sqlalchemy.orm import Session
from app.models import User
from app.core.security import get_password_hash

db = Session(engine)

# Check if admin already exists
admin = db.query(User).filter(User.email == 'admin@test.com').first()

if not admin:
    # Create admin user
    admin_user = User(
        email='admin@test.com',
        hashed_password=get_password_hash('admin123'),
        full_name='Admin User',
        is_active=True
    )
    db.add(admin_user)
    db.commit()
    db.refresh(admin_user)
    print(f"✓ Admin user created: {admin_user.email}")
else:
    print(f"ℹ Admin user already exists: {admin.email}")

db.close()
