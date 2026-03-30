#!/usr/bin/env python3
"""Delete the database file"""

import os

db_path = "bopp_erp.db"

if os.path.exists(db_path):
    os.remove(db_path)
    print(f"✅ Database file deleted: {db_path}")
else:
    print(f"⚠️  Database file not found: {db_path}")

print(f"📁 Remaining files: {os.listdir('.')}")
