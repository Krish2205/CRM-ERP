#!/usr/bin/env python
from app.db.session import engine
from sqlalchemy.orm import Session
from app.models.bom_item import BOMSimple, BOMItem
from app.models import Material

db = Session(engine)

# Get BOMSimple
boms = db.query(BOMSimple).all()
print(f"BOMSimple records: {len(boms)}")
for bom in boms:
    fg = db.query(Material).filter(Material.id == bom.finished_good_id).first()
    print(f"  ID={bom.id}, Name={bom.bom_name}, FG={fg.code if fg else 'NOT FOUND'}, Status={bom.status}")
    
print("\nAttempting to add assembly to BOM...")
if boms:
    bom = boms[0]
    try:
        item = BOMItem(
            bom_id=bom.id,
            parent_id=None,
            item_type='ASSEMBLY',
            name='Test Assembly',
            description='Test assembly',
            quantity=1.0,
            sequence=1
        )
        db.add(item)
        db.commit()
        print(f"✓ Successfully added assembly to BOM {bom.id}")
    except Exception as e:
        print(f"✗ Error: {str(e)}")
        db.rollback()
