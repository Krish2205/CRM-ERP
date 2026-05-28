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
    
    def delete_bom(self, bom_id: int, permanent: bool = False) -> bool:
        """Soft delete a BOM (or permanent purge)"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        if permanent:
            self.db.delete(bom)
        else:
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
        
        # If parent_id is specified, verify it exists in the same BOM
        if data.parent_id:
            parent = self.db.query(BOMItem).filter(BOMItem.id == data.parent_id).first()
            if not parent:
                raise HTTPException(status_code=404, detail="Parent item not found")
            # Parent can be either an assembly or a component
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
            is_optional=data.is_optional,
            sequence=max_seq + 1,
            characteristic_id=data.characteristic_id,
            characteristic_is_optional=data.characteristic_is_optional,
            engineering_notes=data.notes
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
        
        # If parent_id is specified, verify it exists in the same BOM
        if data.parent_id:
            parent = self.db.query(BOMItem).filter(BOMItem.id == data.parent_id).first()
            if not parent:
                raise HTTPException(status_code=404, detail="Parent item not found")
            # Parent can be either an assembly or a component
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
            is_optional=data.is_optional,
            sequence=max_seq + 1,
            characteristic_id=data.characteristic_id,
            characteristic_is_optional=data.characteristic_is_optional,
            engineering_notes=data.notes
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
        if data.is_optional is not None:
            item.is_optional = data.is_optional
        if data.sequence is not None:
            item.sequence = data.sequence
        if data.notes is not None:
            item.engineering_notes = data.notes
        if "characteristic_id" in data.__fields_set__:
            item.characteristic_id = data.characteristic_id
        if "characteristic_is_optional" in data.__fields_set__:
            item.characteristic_is_optional = bool(data.characteristic_is_optional)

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
                "finished_good_characteristic_class_code": bom.finished_good.characteristic_class.code if bom.finished_good and bom.finished_good.characteristic_class else None,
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
            "is_optional": item.is_optional,
            "notes": item.engineering_notes,
            "created_at": item.created_at,
            "updated_at": item.updated_at
        }
        
        if item.item_type == ItemType.ASSEMBLY:
            node["name"] = item.name
            node["description"] = item.description
            node["characteristic_id"] = item.characteristic_id
            node["characteristic_is_optional"] = bool(getattr(item, "characteristic_is_optional", False))
            node["characteristic_code"] = item.characteristic_code
        else:  # COMPONENT
            node["material_id"] = item.material_id
            node["material_code"] = item.material.code if item.material else None
            node["material_name"] = item.material.name if item.material else None
            node["characteristic_id"] = item.characteristic_id
            node["characteristic_is_optional"] = bool(getattr(item, "characteristic_is_optional", False))
            node["characteristic_code"] = item.characteristic_code
            node["characteristic"] = item.characteristic
            node["characteristic_value"] = item.characteristic_value
        
        # Get children
        children = self.db.query(BOMItem).filter(
            BOMItem.parent_id == item.id
        ).order_by(BOMItem.sequence).all()
        
        node["children"] = [self._build_tree_node(child) for child in children]
        
        return node

    # ==================== INDUSTRY-GRADE OPERATIONS ====================

    def calculate_bom_cost(self, bom_id: int) -> Dict[str, Any]:
        """Calculate total BOM cost with scrap and yield adjustments"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        cost_breakdown = []
        total_cost = 0.0
        
        # Get all components
        components = self.db.query(BOMItem).filter(
            BOMItem.bom_id == bom_id,
            BOMItem.item_type == ItemType.COMPONENT
        ).all()
        
        for component in components:
            if not component.material or not component.material.standard_cost:
                continue
            
            # Calculate adjusted quantity (base qty + scrap)
            scrap_adjusted_qty = component.quantity * (1 + component.scrap_percent / 100)
            
            # Calculate cost
            component_cost = scrap_adjusted_qty * component.material.standard_cost
            total_cost += component_cost
            
            cost_breakdown.append({
                "item_id": component.id,
                "material_id": component.material_id,
                "material_code": component.material.code,
                "material_name": component.material.name,
                "qty": component.quantity,
                "scrap_percent": component.scrap_percent,
                "unit_cost": component.material.standard_cost,
                "extended_cost": component_cost
            })
        
        return {
            "total_cost": total_cost,
            "bom_output_qty": bom.output_qty or 1.0,
            "cost_per_output": total_cost / (bom.output_qty or 1.0),
            "breakdown": cost_breakdown
        }

    def get_bom_explosion(self, bom_id: int, qty: float = 1.0) -> List[Dict[str, Any]]:
        """Explode BOM to show all components needed for given quantity"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        components = []
        bom_output_qty = bom.output_qty or 1.0
        multiplier = qty / bom_output_qty
        
        # Get root items
        root_items = self.db.query(BOMItem).filter(
            BOMItem.bom_id == bom_id,
            BOMItem.parent_id == None
        ).all()
        
        for item in root_items:
            self._explode_item(item, multiplier, components)
        
        # Aggregate same materials
        aggregated = {}
        for comp in components:
            key = comp["material_id"]
            if key in aggregated:
                aggregated[key]["total_qty"] += comp["qty"]
            else:
                aggregated[key] = comp
        
        return list(aggregated.values())

    def _explode_item(self, item: BOMItem, multiplier: float, components: List):
        """Recursively explode items"""
        if item.item_type == ItemType.COMPONENT:
            # Calculate quantity with scrap
            qty = item.quantity * multiplier
            adjusted_qty = qty * (1 + item.scrap_percent / 100)
            
            components.append({
                "item_id": item.id,
                "material_id": item.material_id,
                "material_code": item.material.code if item.material else "Unknown",
                "material_name": item.material.name if item.material else "Unknown",
                "qty": adjusted_qty,
                "uom": item.uom or "PC",
                "scrap_percent": item.scrap_percent
            })
        else:
            # Assembly - explode children
            children = self.db.query(BOMItem).filter(BOMItem.parent_id == item.id).all()
            child_multiplier = item.quantity * multiplier
            for child in children:
                self._explode_item(child, child_multiplier, components)

    def get_where_used(self, material_id: int) -> List[Dict[str, Any]]:
        """Find all BOMs where material is used"""
        from app.models import Material as MatModel
        
        where_used = []
        
        # Find all BOM items with this material
        items = self.db.query(BOMItem).filter(BOMItem.material_id == material_id).all()
        
        for item in items:
            bom = self.get_bom(item.bom_id)
            fg = self.db.query(MatModel).filter(MatModel.id == bom.finished_good_id).first()
            
            where_used.append({
                "bom_id": bom.id,
                "bom_name": bom.bom_name,
                "bom_version": bom.version,
                "finished_good_id": fg.id,
                "finished_good_code": fg.code,
                "finished_good_name": fg.name,
                "usage_qty": item.quantity,
                "uom": item.uom or "PC"
            })
        
        return where_used

    def add_alternate_component(self, item_id: int, material_id: int, priority: int = 1, notes: str = None):
        """Add an alternate component option"""
        from app.models.bom_item import BOMItemAlternate
        
        item = self.get_item(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        # Verify material exists
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        alternate = BOMItemAlternate(
            item_id=item_id,
            material_id=material_id,
            priority=priority,
            notes=notes
        )
        
        self.db.add(alternate)
        self.db.commit()
        self.db.refresh(alternate)
        
        return alternate

    def get_alternates_for_item(self, item_id: int):
        """Get all approved alternates for item"""
        from app.models.bom_item import BOMItemAlternate
        
        return self.db.query(BOMItemAlternate).filter(
            BOMItemAlternate.item_id == item_id
        ).order_by(BOMItemAlternate.priority).all()

    def add_substitute(self, item_id: int, material_id: int, conversion_factor: float = 1.0, notes: str = None):
        """Add a substitute component (different UOM conversion)"""
        from app.models.bom_item import BOMItemSubstitute
        
        item = self.get_item(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        substitute = BOMItemSubstitute(
            item_id=item_id,
            material_id=material_id,
            conversion_factor=conversion_factor,
            notes=notes
        )
        
        self.db.add(substitute)
        self.db.commit()
        self.db.refresh(substitute)
        
        return substitute

    def create_change_order(self, bom_id: int, change_number: str, description: str, reason: str = None, requested_by: int = None):
        """Create a change order for BOM modifications"""
        from app.models.bom_item import BOMChange
        
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        change = BOMChange(
            bom_id=bom_id,
            change_number=change_number,
            description=description,
            reason=reason,
            requested_by=requested_by
        )
        
        self.db.add(change)
        self.db.commit()
        self.db.refresh(change)
        
        return change

    def approve_change_order(self, change_id: int, approved_by: int):
        """Approve a change order"""
        from app.models.bom_item import BOMChange, ChangeStatus
        from datetime import datetime
        
        change = self.db.query(BOMChange).filter(BOMChange.id == change_id).first()
        if not change:
            raise HTTPException(status_code=404, detail="Change order not found")
        
        change.status = ChangeStatus.APPROVED.value
        change.approved_by = approved_by
        change.approved_at = datetime.now()
        
        self.db.commit()
        self.db.refresh(change)
        
        return change

    def create_bom_revision(self, bom_id: int, revision: str, change_description: str = None, created_by: int = None):
        """Create a BOM revision record"""
        from app.models.bom_item import BOMRevision
        
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        rev = BOMRevision(
            bom_id=bom_id,
            revision=revision,
            change_description=change_description,
            created_by=created_by
        )
        
        self.db.add(rev)
        self.db.commit()
        self.db.refresh(rev)
        
        return rev

    def get_bom_revisions(self, bom_id: int):
        """Get all revisions for a BOM"""
        from app.models.bom_item import BOMRevision
        
        return self.db.query(BOMRevision).filter(
            BOMRevision.bom_id == bom_id
        ).order_by(BOMRevision.created_at.desc()).all()

    def set_effective_dates(self, bom_id: int, effective_from=None, effective_to=None):
        """Set BOM effectivity date range"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        bom.effective_from = effective_from
        bom.effective_to = effective_to
        
        self.db.commit()
        self.db.refresh(bom)
        
        return bom

    def lock_bom(self, bom_id: int):
        """Lock BOM to prevent edits"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        bom.is_locked = True
        self.db.commit()
        self.db.refresh(bom)
        
        return bom

    def unlock_bom(self, bom_id: int):
        """Unlock BOM to allow edits"""
        bom = self.get_bom(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        bom.is_locked = False
        self.db.commit()
        self.db.refresh(bom)
        
        return bom
