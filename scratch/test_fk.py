import sqlite3
import os

db_path = r'backend/bopp_erp.db'
conn = sqlite3.connect(db_path)
cursor = conn.cursor()
cursor.execute("PRAGMA foreign_keys=ON")

try:
    # Try to insert a quotation item with a non-existent BOM header ID
    # First need a quotation
    cursor.execute("INSERT INTO quotations (quote_number, lead_id, status) VALUES ('TEST-001', 1, 'Draft')")
    quote_id = cursor.lastrowid
    
    print(f"Created test quotation ID: {quote_id}")
    
    # Now try to insert item with bom_id = 99 (doesn't exist in bom_headers)
    cursor.execute("""
        INSERT INTO quotation_items (quotation_id, name, quantity, price, total, bom_id)
        VALUES (?, 'Test Item', 1, 100, 100, 99)
    """, (quote_id,))
    
    conn.commit()
    print("Success (unexpected if FK is working)")
except Exception as e:
    print(f"Error as expected: {e}")
finally:
    conn.close()
