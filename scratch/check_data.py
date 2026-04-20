import sqlite3
import os

db_path = r'backend/bopp_erp.db'
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

print("Leads:")
cursor.execute("SELECT id, name FROM leads;")
for r in cursor.fetchall():
    print(r)

print("\nLast 5 Quotations:")
cursor.execute("SELECT id, quote_number, lead_id FROM quotations ORDER BY id DESC LIMIT 5;")
for r in cursor.fetchall():
    print(r)

conn.close()
