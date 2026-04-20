import sqlite3
import os

db_path = r'backend/bopp_erp.db'
conn = sqlite3.connect(db_path)
cursor = conn.cursor()
cursor.execute("PRAGMA table_info(quotation_items);")
columns = cursor.fetchall()
print("Columns in quotation_items:")
for col in columns:
    print(f"- {col[1]} ({col[2]})")
conn.close()
