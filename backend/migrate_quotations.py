import sqlite3

def migrate():
    conn = sqlite3.connect('bopp_erp.db')
    cursor = conn.cursor()
    
    # Check current columns
    cursor.execute("PRAGMA table_info(quotations)")
    columns = [row[1] for row in cursor.fetchall()]
    
    new_columns = [
        ("reference_number", "VARCHAR(100)"),
        ("payment_terms", "VARCHAR(200)"),
        ("delivery_terms", "VARCHAR(200)"),
        ("lead_time", "VARCHAR(100)"),
        ("shipping_address", "TEXT"),
        ("contact_person", "VARCHAR(150)")
    ]
    
    for col_name, col_type in new_columns:
        if col_name not in columns:
            print(f"Adding column {col_name} to quotations...")
            try:
                cursor.execute(f"ALTER TABLE quotations ADD COLUMN {col_name} {col_type}")
            except Exception as e:
                print(f"Error adding {col_name}: {e}")
        else:
            print(f"Column {col_name} already exists.")
            
    conn.commit()
    conn.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
