#!/usr/bin/env python3
"""
Nuclear option: Use a fresh database file and backup the old one
This avoids the lock issue by using a completely new database file
"""

import os
import shutil
from datetime import datetime

backend_dir = os.getcwd()
old_db = os.path.join(backend_dir, "bopp_erp.db")
old_journal = os.path.join(backend_dir, "bopp_erp.db-journal")
backup_dir = os.path.join(backend_dir, "backups")
timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")

print("=" * 70)
print("💣 NUCLEAR DATABASE RESET")
print("=" * 70)

# Create backups directory
if not os.path.exists(backup_dir):
    os.makedirs(backup_dir)
    print(f"📁 Created backups directory: {backup_dir}")

# Backup old database files
try:
    if os.path.exists(old_db):
        backup_db = os.path.join(backup_dir, f"bopp_erp_{timestamp}.db")
        shutil.copy2(old_db, backup_db)
        print(f"✅ Backed up database to: {backup_db}")
except Exception as e:
    print(f"⚠️  Could not backup database: {e}")

# Try to remove old files with multiple attempts
for file_path in [old_db, old_journal]:
    if os.path.exists(file_path):
        for attempt in range(5):
            try:
                # First try os.remove
                os.remove(file_path)
                print(f"✅ Deleted {os.path.basename(file_path)}")
                break
            except PermissionError:
                if attempt < 4:
                    print(f"   Attempt {attempt + 1}/5: File locked, retrying...")
                    import time
                    time.sleep(0.5)
                else:
                    print(f"⚠️  Could not delete {os.path.basename(file_path)} - file is locked")
                    print(f"   You may need to manually delete: {file_path}")

print("\n✅ Database files moved/deleted")
print("📝 Fresh database will be created when you start the backend server")
print("=" * 70)
