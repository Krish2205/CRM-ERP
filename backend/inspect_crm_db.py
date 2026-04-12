import sqlite3

def check_db():
    conn = sqlite3.connect('bopp_crm.db')
    cur = conn.cursor()
    cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cur.fetchall()
    print("Tables in bopp_crm.db:", tables)
    
    for table in tables:
        t_name = table[0]
        cur.execute(f"SELECT COUNT(*) FROM {t_name}")
        count = cur.fetchone()[0]
        print(f"  {t_name}: {count} rows")
    
    conn.close()

if __name__ == "__main__":
    check_db()
