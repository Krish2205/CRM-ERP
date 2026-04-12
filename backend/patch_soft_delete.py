import sqlite3

def patch_db():
    conn = sqlite3.connect('bopp_erp.db')
    cur = conn.cursor()
    
    tables = ['campaigns', 'leads', 'quotations']
    
    for table in tables:
        try:
            print(f"Adding is_active column to {table}...")
            cur.execute(f"ALTER TABLE {table} ADD COLUMN is_active BOOLEAN DEFAULT 1")
            print(f"  Success!")
        except Exception as e:
            if "duplicate column name" in str(e).lower():
                print(f"  Column already exists in {table}.")
            else:
                print(f"  Error on {table}: {e}")
                
    conn.commit()
    conn.close()

if __name__ == "__main__":
    patch_db()
