from app.db.session import SessionLocal, engine
from sqlalchemy import inspect

inspector = inspect(engine)

# Check bom_header table
if 'bom_header' in inspector.get_table_names():
    columns = inspector.get_columns('bom_header')
    print('bom_header columns:')
    for col in columns:
        print(f'  {col["name"]}: {col["type"]}')

# Check bom_item table
if 'bom_item' in inspector.get_table_names():
    columns = inspector.get_columns('bom_item')
    print('\nbom_item columns:')
    for col in columns:
        print(f'  {col["name"]}: {col["type"]}')

# Check if bom_simple exists
if 'bom_simple' in inspector.get_table_names():
    columns = inspector.get_columns('bom_simple')
    print('\nbom_simple columns:')
    for col in columns:
        print(f'  {col["name"]}: {col["type"]}')

