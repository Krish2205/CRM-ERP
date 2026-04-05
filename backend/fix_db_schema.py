import sqlite3

def fix_schema():
    conn = sqlite3.connect('bopp_erp.db')
    cursor = conn.cursor()
    
    # Check if characteristic_id column exists in bom_items
    cursor.execute("PRAGMA table_info(bom_items)")
    columns = [col[1] for col in cursor.fetchall()]
    
    if 'characteristic_id' not in columns:
        print("Adding characteristic_id column to bom_items table...")
        cursor.execute("ALTER TABLE bom_items ADD COLUMN characteristic_id INTEGER")
        conn.commit()
        print("Column added successfully.")
    else:
        print("Column characteristic_id already exists in bom_items.")
    
    conn.close()

if __name__ == "__main__":
    fix_schema()
