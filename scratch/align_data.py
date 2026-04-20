
import sqlite3

def align_data():
    conn = sqlite3.connect('bopp_erp.db')
    cur = conn.cursor()
    
    # Material ID mapping:
    # 7: FABRIC_85_GSM  -> BAG-SIZE: MID
    # 8: FABRIC 57 GSM  -> BAG-SIZE: SMALL
    # 1: PP Granules    -> FABRIC-COLOR: RED
    # 2: RAW2          -> FABRIC-COLOR: GREEN
    # 3: SEMI 1        -> FABRIC-COLOR: BLUE
    
    updates = [
        ("UPDATE materials SET characteristic_value='MID' WHERE id=7",),
        ("UPDATE materials SET characteristic_value='SMALL' WHERE id=8",),
        ("UPDATE materials SET characteristic='FABRIC-COLOR', characteristic_value='RED' WHERE id=1",),
        ("UPDATE materials SET characteristic='FABRIC-COLOR', characteristic_value='GREEN' WHERE id=2",),
        ("UPDATE materials SET characteristic='FABRIC-COLOR', characteristic_value='BLUE' WHERE id=3",)
    ]
    
    for sql in updates:
        cur.execute(sql[0])
        
    conn.commit()
    print("Database data aligned successfully.")
    conn.close()

if __name__ == "__main__":
    align_data()
