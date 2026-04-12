import sqlite3

def check_erp():
    conn = sqlite3.connect('bopp_erp.db')
    cur = conn.cursor()
    
    try:
        cur.execute("SELECT COUNT(*) FROM bom_headers")
        print("BOMHeader count:", cur.fetchone()[0])
        
        cur.execute("SELECT COUNT(*) FROM bom_simple")
        print("BOMSimple count:", cur.fetchone()[0])
        
        cur.execute("SELECT id, bom_number, bom_name, is_active FROM bom_headers")
        print("BOMHeader sample:", cur.fetchall())
        
        cur.execute("SELECT id, bom_name, is_active FROM bom_simple")
        print("BOMSimple sample:", cur.fetchall())
    except Exception as e:
        print("Error:", e)
    
    conn.close()

if __name__ == "__main__":
    check_erp()
