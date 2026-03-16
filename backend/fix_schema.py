#!/usr/bin/env python
"""Fix database schema by adding missing columns"""

import sqlite3
import os

db_path = "./bopp_erp.db"

# Check if database exists
if not os.path.exists(db_path):
    print("Database doesn't exist yet. Run this after initial creation.")
    exit(1)

print("Connecting to database...")
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

# Check if is_configurable column exists in materials table
cursor.execute("PRAGMA table_info(materials)")
columns = [row[1] for row in cursor.fetchall()]

print(f"Current columns in materials table: {columns}")

if 'is_configurable' not in columns:
    print("\nAdding missing 'is_configurable' column...")
    try:
        cursor.execute("ALTER TABLE materials ADD COLUMN is_configurable BOOLEAN DEFAULT 0 NOT NULL")
        conn.commit()
        print("✓ Column added successfully")
    except sqlite3.Error as e:
        print(f"✗ Error adding column: {e}")
        conn.close()
        exit(1)
else:
    print("✓ Column 'is_configurable' already exists")

conn.close()
print("✓ Database schema fixed")
