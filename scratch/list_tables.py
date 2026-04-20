import sqlite3
import os

db_path = r'backend/bopp_erp.db'
if not os.path.exists(db_path):
    print(f"Database not found at {db_path}")
    exit(1)

conn = sqlite3.connect(db_path)
cursor = conn.cursor()
cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = cursor.fetchall()
print("Tables in bopp_erp.db:")
for t in tables:
    print(f"- {t[0]}")
conn.close()
