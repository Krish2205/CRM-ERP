import sqlite3
import os

def migrate():
    crm_path = 'bopp_crm.db'
    erp_path = 'bopp_erp.db'
    
    if not os.path.exists(crm_path):
        print(f"Source {crm_path} not found.")
        return
    
    print(f"Connecting to {crm_path} (source) and {erp_path} (target)...")
    src = sqlite3.connect(crm_path)
    dst = sqlite3.connect(erp_path)
    
    src_cur = src.cursor()
    dst_cur = dst.cursor()
    
    # 1. Migrate CRM Users
    print("Migrating users...")
    src_cur.execute("SELECT id, email, password FROM users")
    users = src_cur.fetchall()
    for u in users:
        try:
            dst_cur.execute("INSERT OR IGNORE INTO crm_users (id, email, password) VALUES (?, ?, ?)", u)
        except Exception as e:
            print(f"  Error migrating user {u[1]}: {e}")
            
    # 2. Migrate Campaigns
    print("Migrating campaigns...")
    src_cur.execute("SELECT * FROM campaigns")
    cols = [description[0] for description in src_cur.description]
    rows = src_cur.fetchall()
    placeholders = ",".join(["?"] * len(cols))
    dst_cur.executemany(f"INSERT OR IGNORE INTO campaigns ({','.join(cols)}) VALUES ({placeholders})", rows)
    
    # 3. Migrate Leads
    print("Migrating leads...")
    src_cur.execute("SELECT * FROM leads")
    cols = [description[0] for description in src_cur.description]
    rows = src_cur.fetchall()
    placeholders = ",".join(["?"] * len(cols))
    dst_cur.executemany(f"INSERT OR IGNORE INTO leads ({','.join(cols)}) VALUES ({placeholders})", rows)

    # 4. Migrate Quotations (if any)
    print("Migrating quotations...")
    try:
        src_cur.execute("SELECT * FROM quotations")
        cols = [description[0] for description in src_cur.description]
        rows = src_cur.fetchall()
        if rows:
            placeholders = ",".join(["?"] * len(cols))
            dst_cur.executemany(f"INSERT OR IGNORE INTO quotations ({','.join(cols)}) VALUES ({placeholders})", rows)
    except:
        print("  Quotations table might not exist or schema differs.")

    dst.commit()
    src.close()
    dst.close()
    print("Migration complete!")

if __name__ == "__main__":
    migrate()
