import sqlite3

def check():
    erp_path = 'bopp_erp.db'
    conn = sqlite3.connect(erp_path)
    cur = conn.cursor()
    
    tables = ["crm_users", "campaigns", "leads", "quotations", "quotation_items", "invoices"]
    
    for t in tables:
        try:
            cur.execute(f"SELECT COUNT(*) FROM {t}")
            count = cur.fetchone()[0]
            print(f"Table {t}: {count} rows")
        except Exception as e:
            print(f"Table {t} Error: {e}")
            
    conn.close()

if __name__ == "__main__":
    check()
