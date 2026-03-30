import sqlite3

conn = sqlite3.connect('instance/crm.db')
cursor = conn.cursor()
cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [row[0] for row in cursor.fetchall()]
print('Existing tables:', tables)

if 'alembic_version' in tables:
    cursor.execute("SELECT * FROM alembic_version")
    print('Alembic versions:', cursor.fetchall())

conn.close()
