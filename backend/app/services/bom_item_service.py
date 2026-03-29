from sqlalchemy.orm import Session
from sqlalchemy import and_
from typing import List, Optional, Dict, Any
from app.models.bom_item import BOMSimple, BOMItem, ItemType
from app.models import Material
from app.schemas.bom_item import (
    BOMSimpleCreate, BOMSimpleUpdate, BOMItemAssemblyCreate, 
    BOMItemComponentCreate, BOMItemUpdate, BOMItemTreeNode
)
from fastapi import HTTPException


class BOMItemService:
    """Service for managing hierarchical BOMs"""
    
    def __init__(self, db: Session):
        self.db = db
    
    # ==================== BOM OPERATIONS ====================
    
    def create_bom(self, data: BOMSimpleCreate, created_by: Optional[int] = None) -> BOMSimple:
        """Create a new BOM for a finished good"""
        
        # Verify finished good exists and is type FG
        fg = self.db.query(Material).filter(Material.id == data.finished_good_id).first()
        if not fg:
            raise HTTPException(status_code=404, detail="Finished Good not found")
        
        if fg.material_type != "FG":
            raise HTTPException(
                status_code=400, 
                detail=f"Material '{fg.code}' is not a Finished Good. Only FG type materials can have BOMs."
            )
        
        # Create BOM
        bom = BOMSimple(
            finished_good_id=data.finished_good_id,
            bom_name=data.bom_name,
            description=data.description,
            created_by=created_by
        )
        
        self.db.add(bom)
        self.db.commit()
        self.db.refresh(bom)
        
        return bom
    
    def get_bom(self, bom_id: int) -> Optional[BOMSimple]:
        """Get BOM by ID"""
        return self.db.query(BOMSimple).filter(BOMSimple.id == bom_id).first()
    
    def get_boms_for_finished_good(self, finished_good_id: int) -> List[BOMSimple]:
        """Get all BOMs for a finished good"""
        return self.db.query(BOMSimple).filter(
            BOMSimple.finished_good_id == finished_good_id,
            BOMSimple.is_active == True
        ).all()
    
    def list_boms(self, skip: int = 0, limit: int = 100) -> List[BOMSimple]:
        """List all active BOMs"""
        return self.db.query(BOMSimple).filter(
            BOMSimple.is_active == True
        ).offset(skip).limit(limit).all()
    
    def update_bom(self, bom_id: int, data: BOMSimpleUpdate) -> BOMSimple:
        """Update BOM metadata"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        if data.bom_name is not None:
            bom.bom_name = data.bom_name
        if data.description is not None:
            bom.description = data.description
        if data.status is not None:
            bom.status = data.status
        if data.version is not None:
            bom.version = data.version
        
        self.db.commit()
        self.db.refresh(bom)
        
        return bom
    
    def delete_bom(self, bom_id: int) -> bool:
        """Soft delete a BOM"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        bom.is_active = False
        self.db.commit()
        
        return True
    
    # ==================== ITEM OPERATIONS ====================
    
    def add_assembly(self, bom_id: int, data: BOMItemAssemblyCreate) -> BOMItem:
        """Add an assembly to a BOM"""
        
        # Verify BOM exists
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # If parent_id is specified, verify it's an ASSEMBLY
        if data.parent_id:
            parent = self.db.query(BOMItem).filter(BOMItem.id == data.parent_id).first()
            if not parent:
                raise HTTPException(status_code=404, detail="Parent item not found")
            if parent.item_type != ItemType.ASSEMBLY:
                raise HTTPException(status_code=400, detail="Parent item must be an assembly")
            if parent.bom_id != bom_id:
                raise HTTPException(status_code=400, detail="Parent item not in this BOM")
        
        # Get next sequence
        max_seq = self.db.query(BOMItem).filter(
            BOMItem.bom_id == bom_id,
            BOMItem.parent_id == data.parent_id
        ).count()
        
        # Create assembly item
        item = BOMItem(
            bom_id=bom_id,
            parent_id=data.parent_id,
            item_type=ItemType.ASSEMBLY,
            name=data.name,
            description=data.description,
            quantity=data.quantity,
            sequence=max_seq + 1,
            notes=data.notes
        )
        
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        
        return item
    
    def add_component(self, bom_id: int, data: BOMItemComponentCreate) -> BOMItem:
        """Add a component to a BOM"""
        
        # Verify BOM exists
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Verify material exists
        material = self.db.query(Material).filter(Material.id == data.material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        # If parent_id is specified, verify it's an ASSEMBLY
        if data.parent_id:
            parent = self.db.query(BOMItem).filter(BOMItem.id == data.parent_id).first()
            if not parent:
                raise HTTPException(status_code=404, detail="Parent item not found")
            if parent.item_type != ItemType.ASSEMBLY:
                raise HTTPException(status_code=400, detail="Parent item must be an assembly")
            if parent.bom_id != bom_id:
                raise HTTPException(status_code=400, detail="Parent item not in this BOM")
        
        # Get next sequence
        max_seq = self.db.query(BOMItem).filter(
            BOMItem.bom_id == bom_id,
            BOMItem.parent_id == data.parent_id
        ).count()
        
        # Create component item
        item = BOMItem(
            bom_id=bom_id,
            parent_id=data.parent_id,
            item_type=ItemType.COMPONENT,
            material_id=data.material_id,
            quantity=data.quantity,
            sequence=max_seq + 1,
            notes=data.notes
        )
        
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        
        return item
    
    def get_item(self, item_id: int) -> Optional[BOMItem]:
        """Get a BOM item by ID"""
        return self.db.query(BOMItem).filter(BOMItem.id == item_id).first()
    
    def update_item(self, item_id: int, data: BOMItemUpdate) -> BOMItem:
        """Update a BOM item"""
        item = self.get_item(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        if data.quantity is not None:
            item.quantity = data.quantity
        if data.sequence is not None:
            item.sequence = data.sequence
        if data.notes is not None:
            item.notes = data.notes
        
        # Only allow name/description updates for assemblies
        if item.item_type == ItemType.ASSEMBLY:
            if data.name is not None:
                item.name = data.name
            if data.description is not None:
                item.description = data.description
        
        self.db.commit()
        self.db.refresh(item)
        
        return item
    
    def delete_item(self, item_id: int) -> bool:
        """Delete a BOM item and its children"""
        item = self.get_item(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        # Delete all children recursively
        self._delete_item_recursive(item_id)
        
        return True
    
    def _delete_item_recursive(self, item_id: int):
        """Helper to recursively delete items"""
        # Find all children
        children = self.db.query(BOMItem).filter(BOMItem.parent_id == item_id).all()
        
        # Delete children first
        for child in children:
            self._delete_item_recursive(child.id)
        
        # Delete the item
        item = self.get_item(item_id)
        if item:
            self.db.delete(item)
            self.db.commit()
    
    # ==================== TREE OPERATIONS ====================
    
    def get_bom_tree(self, bom_id: int) -> Optional[Dict[str, Any]]:
        """Get BOM as a hierarchical tree"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Get root items (parent_id is NULL)
        root_items = self.db.query(BOMItem).filter(
            BOMItem.bom_id == bom_id,
            BOMItem.parent_id == None
        ).order_by(BOMItem.sequence).all()
        
        # Build tree
        tree_items = []
        for item in root_items:
            tree_items.append(self._build_tree_node(item))
        
        return {
            "bom": {
                "id": bom.id,
                "finished_good_id": bom.finished_good_id,
                "finished_good_code": bom.finished_good.code if bom.finished_good else None,
                "finished_good_name": bom.finished_good.name if bom.finished_good else None,
                "bom_name": bom.bom_name,
                "description": bom.description,
                "version": bom.version,
                "status": bom.status,
                "created_at": bom.created_at,
                "updated_at": bom.updated_at
            },
            "items": tree_items
        }
    
    def _build_tree_node(self, item: BOMItem) -> Dict[str, Any]:
        """Recursively build tree node"""
        node = {
            "id": item.id,
            "bom_id": item.bom_id,
            "parent_id": item.parent_id,
            "item_type": item.item_type.value,
            "sequence": item.sequence,
            "quantity": item.quantity,
            "notes": item.notes,
            "created_at": item.created_at,
            "updated_at": item.updated_at
        }
        
        if item.item_type == ItemType.ASSEMBLY:
            node["name"] = item.name
            node["description"] = item.description
        else:  # COMPONENT
            node["material_id"] = item.material_id
            node["material_code"] = item.material.code if item.material else None
            node["material_name"] = item.material.name if item.material else None
        
        # Get children
        children = self.db.query(BOMItem).filter(
            BOMItem.parent_id == item.id
        ).order_by(BOMItem.sequence).all()
        
        node["children"] = [self._build_tree_node(child) for child in children]
        
        return node
