import sqlite3

def find_usage(material_id):
    conn = sqlite3.connect('backend/bopp_erp.db')
    cursor = conn.cursor()
    
    print(f"--- Usage Report for Material ID: {material_id} ---")
    
    # 1. BOM Components
    cursor.execute("SELECT bom_id, sequence FROM bom_components WHERE component_id = ?", (material_id,))
    rows = cursor.fetchall()
    if rows:
        print(f"Found in {len(rows)} BOM Component records:")
        for r in rows:
            cursor.execute("SELECT bom_number, bom_name FROM bom_headers WHERE id = ?", (r[0],))
            bom = cursor.fetchone()
            print(f"  - BOM ID {r[0]} ({bom[0] if bom else 'N/A'}: {bom[1] if bom else 'N/A'}), Seq: {r[1]}")
    else:
        print("No usage in BOM Components.")

    # 2. BOM Headers (as parent)
    cursor.execute("SELECT id, bom_number FROM bom_headers WHERE material_id = ?", (material_id,))
    rows = cursor.fetchall()
    if rows:
        print(f"Found as Parent in {len(rows)} BOM Headers:")
        for r in rows:
            print(f"  - BOM ID {r[0]}, Number: {r[1]}")
            
    # 3. Simple BOMs
    try:
        cursor.execute("SELECT id FROM bom_simple WHERE finished_good_id = ?", (material_id,))
        rows = cursor.fetchall()
        if rows:
            print(f"Found as Parent in {len(rows)} Simple BOMs.")
    except: pass
    
    conn.close()

if __name__ == "__main__":
    import sys
    mid = sys.argv[1] if len(sys.argv) > 1 else 1
    find_usage(mid)
