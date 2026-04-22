import sqlite3

def migrate():
    conn = sqlite3.connect('bopp_erp.db')
    cursor = conn.cursor()

    print("Starting migration of 'quotations' table...")

    try:
        # 1. Create a new table with the desired schema
        cursor.execute('''
        CREATE TABLE quotations_new (
            id INTEGER PRIMARY KEY,
            quote_number VARCHAR(50) UNIQUE,
            lead_id INTEGER NOT NULL,
            campaign_id INTEGER,
            status VARCHAR(50),
            reference_number VARCHAR(100),
            shipping_address TEXT,
            contact_person VARCHAR(150),
            subtotal FLOAT,
            tax FLOAT DEFAULT 0,
            discount FLOAT DEFAULT 0,
            total FLOAT DEFAULT 0,
            valid_from VARCHAR(20),
            valid_to VARCHAR(20),
            notes TEXT,
            created_at DATETIME,
            updated_at DATETIME,
            is_active BOOLEAN DEFAULT 1,
            FOREIGN KEY(lead_id) REFERENCES leads(id),
            FOREIGN KEY(campaign_id) REFERENCES campaigns(id)
        )
        ''')

        # 2. Copy data from the old table
        # We preserve existing validity data into valid_to
        cursor.execute('''
        INSERT INTO quotations_new (
            id, quote_number, lead_id, campaign_id, status, reference_number,
            shipping_address, contact_person, subtotal, tax, discount, total,
            valid_to, notes, created_at, updated_at, is_active
        )
        SELECT 
            id, quote_number, lead_id, campaign_id, status, reference_number,
            shipping_address, contact_person, subtotal, tax, discount, total,
            valid_until, notes, created_at, updated_at, is_active
        FROM quotations
        ''')

        # 3. Drop the old table
        cursor.execute('DROP TABLE quotations')

        # 4. Rename the new table
        cursor.execute('ALTER TABLE quotations_new RENAME TO quotations')

        conn.commit()
        print("✅ Database migration successful! Schema synchronized with models.")
    except Exception as e:
        conn.rollback()
        print(f"❌ Migration failed: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()
