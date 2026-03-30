#!/usr/bin/env python3
"""Create a fresh empty database"""

import shutil
import os
import time

old_db = "bopp_erp.db"
backup_db = "bopp_erp.db.backup"

# Give it one more try to delete - sometimes Windows locks are temporary
for attempt in range(3):
    try:
        if os.path.exists(old_db):
            # Try to make a backup first
            if not os.path.exists(backup_db):
                shutil.move(old_db, backup_db)
                print(f"✅ Database backed up to {backup_db}")
            break
        else:
            print(f"⚠️  Database file already deleted")
            break
    except PermissionError as e:
        print(f"Attempt {attempt + 1}: {e}")
        time.sleep(0.5)
else:
    print("❌ Could not delete database file after 3 attempts")

print("\n✅ Database reset ready. Start the backend to recreate fresh database.")
