import sqlite3
import os

db_path = r"c:\Users\krish\Desktop\CRM\backend\bopp_erp.db"
if not os.path.exists(db_path):
    print(f"DB not found at {db_path}")
else:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("PRAGMA table_info(production_orders);")
    columns = cursor.fetchall()
    for col in columns:
        print(col)
    conn.close()
