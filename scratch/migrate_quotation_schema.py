import sqlite3
import os

db_path = r'backend/bopp_erp.db'
conn = sqlite3.connect(db_path)
cursor = conn.cursor()

try:
    print("Recreating quotation_items table to remove foreign key on bom_id and add bom_type...")
    
    # 1. Start transaction
    cursor.execute("BEGIN TRANSACTION;")
    
    # 2. Check if we have any data to preserve
    cursor.execute("SELECT count(*) FROM quotation_items;")
    count = cursor.fetchone()[0]
    
    # 3. Rename old table
    cursor.execute("ALTER TABLE quotation_items RENAME TO quotation_items_old;")
    
    # 4. Create new table without FK on bom_id
    cursor.execute("""
    CREATE TABLE quotation_items (
        id INTEGER NOT NULL, 
        quotation_id INTEGER, 
        material_id INTEGER, 
        bom_id INTEGER, 
        bom_type VARCHAR(20),
        name VARCHAR(150), 
        description TEXT, 
        quantity INTEGER, 
        price FLOAT, 
        total FLOAT, 
        characteristic_selections TEXT, 
        matched_variant_code VARCHAR(100), 
        PRIMARY KEY (id), 
        FOREIGN KEY(quotation_id) REFERENCES quotations (id), 
        FOREIGN KEY(material_id) REFERENCES materials (id)
    );
    """)
    
    # 5. Copy data if any (mapping columns)
    if count > 0:
        cursor.execute("""
        INSERT INTO quotation_items (id, quotation_id, material_id, bom_id, name, description, quantity, price, total, characteristic_selections, matched_variant_code)
        SELECT id, quotation_id, material_id, bom_id, name, description, quantity, price, total, characteristic_selections, matched_variant_code
        FROM quotation_items_old;
        """)
        print(f"Copied {count} records to new table.")
    
    # 6. Drop old table
    cursor.execute("DROP TABLE quotation_items_old;")
    
    # 7. Commit
    cursor.execute("COMMIT;")
    print("Successfully updated quotation_items schema.")
    
except Exception as e:
    cursor.execute("ROLLBACK;")
    print(f"Error updating schema: {e}")
finally:
    conn.close()
