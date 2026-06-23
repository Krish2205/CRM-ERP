import sqlite3
import os

db_path = 'bopp_erp.db'
if not os.path.exists(db_path):
    print('DB not found')
    exit(1)

conn = sqlite3.connect(db_path)
c = conn.cursor()

# Check what tables exist
c.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = [r[0] for r in c.fetchall()]

# Delete SuperBOM
if 'super_boms' in tables:
    c.execute('DELETE FROM super_bom_components')
    c.execute('DELETE FROM super_boms')
    print('Deleted super_boms')

# Delete BOMHeader
if 'bom_headers' in tables:
    c.execute('DELETE FROM bom_components')
    c.execute('DELETE FROM bom_headers')
    print('Deleted bom_headers')

conn.commit()
conn.close()
print('Done!')
