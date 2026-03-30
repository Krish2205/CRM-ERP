#!/usr/bin/env python
from app.db.session import engine
from sqlalchemy.orm import Session
from app.models.bom_item import BOMSimple, BOMItem
from app.models.bom import BOMHeader, BOMComponent

db = Session(engine)

bom_simple_count = db.query(BOMSimple).count()
bom_item_count = db.query(BOMItem).count()
bom_header_count = db.query(BOMHeader).count()
bom_component_count = db.query(BOMComponent).count()

print("Database status:")
print(f"  BOMSimple: {bom_simple_count}")
print(f"  BOMItem: {bom_item_count}")
print(f"  BOMHeader: {bom_header_count}")
print(f"  BOMComponent: {bom_component_count}")
