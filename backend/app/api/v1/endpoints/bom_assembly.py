"""
Assembly-based BOM Endpoints
Supports hierarchical BOM structure with assemblies and components
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.core.security import get_current_user
from app.schemas.bom import BOMAssemblyCreate, BOMAssemblyUpdate, BOMAssemblyResponse, BOMComponentResponse
from app.models import BOMHeader, BOMComponent, Material
from sqlalchemy import func

router = APIRouter(tags=["BOM Assembly"])

# ==================== CREATE BOM (Step 1) ====================

@router.post("/{material_id}/create-empty")
def create_empty_bom_for_finished_good(
    material_id: int,
    bom_name: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Create an empty BOM for a finished good
    Step 1 of assembly-based BOM creation flow
    """
    try:
        # Check if material exists and is finished good
        material = db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        if material.material_type != "FG":
            raise HTTPException(
                status_code=400,
                detail=f"Material must be Finished Good (FG), got {material.material_type}"
            )
        
        # Get next BOM number
        last_bom = db.query(BOMHeader).order_by(BOMHeader.id.desc()).first()
        next_bom_number = f"BOM-{(last_bom.id + 1) if last_bom else 1:04d}"
        
        # Create BOM header
        bom = BOMHeader(
            bom_number=next_bom_number,
            revision="A",
            bom_name=bom_name or f"BOM for {material.name}",
            material_id=material_id,
            bom_type="Manufacturing",
            status="Draft",
            output_qty=1.0,
            output_uom=material.base_uom,
            is_active=True,
            created_by=current_user
        )
        
        db.add(bom)
        db.commit()
        db.refresh(bom)
        
        return {
            "id": bom.id,
            "bom_number": bom.bom_number,
            "bom_name": bom.bom_name,
            "material_id": bom.material_id,
            "material_code": material.code,
            "material_name": material.name,
            "status": bom.status,
            "message": "Empty BOM created. Ready to add assemblies and components."
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create BOM: {str(e)}")


# ==================== ADD ASSEMBLY (Step 2a) ====================

@router.post("/{bom_id}/assembly/add")
def add_assembly_to_bom(
    bom_id: int,
    assembly_data: BOMAssemblyCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Add an assembly to BOM
    Assemblies are containers for components
    """
    try:
        # Verify BOM exists
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # If parent_component_id is provided, verify it's an assembly
        if assembly_data.parent_component_id:
            parent = db.query(BOMComponent).filter(
                BOMComponent.id == assembly_data.parent_component_id,
                BOMComponent.bom_id == bom_id,
                BOMComponent.is_assembly == True
            ).first()
            if not parent:
                raise HTTPException(
                    status_code=400,
                    detail="Parent component not found or is not an assembly"
                )
        
        # Get next sequence number
        max_sequence = db.query(func.max(BOMComponent.sequence)).filter(
            BOMComponent.bom_id == bom_id
        ).scalar() or 0
        
        # Create assembly component
        assembly = BOMComponent(
            bom_id=bom_id,
            is_assembly=True,
            assembly_name=assembly_data.assembly_name,
            assembly_description=assembly_data.assembly_description,
            quantity=assembly_data.quantity,
            uom=assembly_data.uom,
            is_optional=assembly_data.is_optional,
            parent_component_id=assembly_data.parent_component_id,
            sequence=max_sequence + 1,
            component_id=None,  # Assemblies don't have a material
        )
        
        db.add(assembly)
        db.commit()
        db.refresh(assembly)
        
        return {
            "id": assembly.id,
            "bom_id": assembly.bom_id,
            "assembly_name": assembly.assembly_name,
            "assembly_description": assembly.assembly_description,
            "quantity": assembly.quantity,
            "uom": assembly.uom,
            "is_optional": assembly.is_optional,
            "is_assembly": True,
            "sequence": assembly.sequence,
            "message": f"Assembly '{assembly_data.assembly_name}' created successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to add assembly: {str(e)}")


# ==================== ADD COMPONENT (Step 2b) ====================

@router.post("/{bom_id}/component/add")
def add_component_to_bom(
    bom_id: int,
    component_id: int,
    quantity: float,
    uom: str,
    parent_component_id: Optional[int] = None,
    is_optional: bool = False,
    find_number: Optional[str] = None,
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Add a component to BOM or to an assembly within BOM
    If parent_component_id is provided, adds to that assembly
    """
    try:
        # Verify BOM exists
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Verify material/component exists
        material = db.query(Material).filter(Material.id == component_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material/Component not found")
        
        # If parent_component_id is provided, verify it's an assembly in this BOM
        if parent_component_id:
            parent = db.query(BOMComponent).filter(
                BOMComponent.id == parent_component_id,
                BOMComponent.bom_id == bom_id,
                BOMComponent.is_assembly == True
            ).first()
            if not parent:
                raise HTTPException(
                    status_code=400,
                    detail="Parent assembly not found or doesn't belong to this BOM"
                )
        
        # Get next sequence number
        max_sequence = db.query(func.max(BOMComponent.sequence)).filter(
            BOMComponent.bom_id == bom_id
        ).scalar() or 0
        
        # Create component
        component = BOMComponent(
            bom_id=bom_id,
            component_id=component_id,
            is_assembly=False,
            quantity=quantity,
            uom=uom,
            is_optional=is_optional,
            parent_component_id=parent_component_id,
            sequence=max_sequence + 1,
            find_number=find_number,
            notes=notes,
        )
        
        db.add(component)
        db.commit()
        db.refresh(component)
        
        return {
            "id": component.id,
            "bom_id": component.bom_id,
            "component_code": material.code,
            "component_name": material.name,
            "quantity": component.quantity,
            "uom": component.uom,
            "is_optional": component.is_optional,
            "parent_component_id": parent_component_id,
            "is_assembly": False,
            "sequence": component.sequence,
            "message": f"Component '{material.name}' added successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to add component: {str(e)}")


# ==================== GET BOM TREE ====================

@router.get("/{bom_id}/tree")
def get_bom_tree(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Get BOM in hierarchical tree structure
    Shows assemblies with nested components
    """
    try:
        # Verify BOM exists
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        def build_tree(parent_id=None):
            """Recursively build tree structure"""
            items = db.query(BOMComponent).filter(
                BOMComponent.bom_id == bom_id,
                BOMComponent.parent_component_id == parent_id
            ).order_by(BOMComponent.sequence).all()
            
            result = []
            for item in items:
                node = {
                    "id": item.id,
                    "sequence": item.sequence,
                    "quantity": item.quantity,
                    "uom": item.uom,
                    "is_optional": item.is_optional,
                    "is_assembly": item.is_assembly,
                    "notes": item.engineering_notes,
                }
                
                if item.is_assembly:
                    node["assembly_name"] = item.assembly_name
                    node["assembly_description"] = item.assembly_description
                    node["children"] = build_tree(parent_id=item.id)
                else:
                    material = item.component
                    node["component_code"] = material.code if material else None
                    node["component_name"] = material.name if material else None
                    node["material_type"] = material.material_type if material else None
                
                result.append(node)
            
            return result
        
        tree = build_tree()
        
        return {
            "id": bom.id,
            "bom_number": bom.bom_number,
            "bom_name": bom.bom_name,
            "material_code": bom.material.code,
            "material_name": bom.material.name,
            "status": bom.status,
            "tree": tree,
            "component_count": len(db.query(BOMComponent).filter(BOMComponent.bom_id == bom_id).all())
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to retrieve BOM tree: {str(e)}")


# ==================== UPDATE ASSEMBLY ====================

@router.put("/{bom_id}/assembly/{assembly_id}")
def update_assembly(
    bom_id: int,
    assembly_id: int,
    assembly_data: BOMAssemblyUpdate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update an assembly"""
    try:
        assembly = db.query(BOMComponent).filter(
            BOMComponent.id == assembly_id,
            BOMComponent.bom_id == bom_id,
            BOMComponent.is_assembly == True
        ).first()
        
        if not assembly:
            raise HTTPException(status_code=404, detail="Assembly not found")
        
        update_data = assembly_data.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(assembly, field, value)
        
        db.commit()
        db.refresh(assembly)
        
        return {
            "id": assembly.id,
            "assembly_name": assembly.assembly_name,
            "assembly_description": assembly.assembly_description,
            "quantity": assembly.quantity,
            "uom": assembly.uom,
            "is_optional": assembly.is_optional,
            "message": "Assembly updated successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to update assembly: {str(e)}")


# ==================== DELETE COMPONENT ====================

@router.delete("/{bom_id}/component/{component_id}")
def delete_component(
    bom_id: int,
    component_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Delete a component or assembly from BOM
    If it's an assembly with sub-components, all sub-components are deleted
    """
    try:
        component = db.query(BOMComponent).filter(
            BOMComponent.id == component_id,
            BOMComponent.bom_id == bom_id
        ).first()
        
        if not component:
            raise HTTPException(status_code=404, detail="Component not found")

        child_count = db.query(BOMComponent).filter(
            BOMComponent.parent_component_id == component_id
        ).count()
        if child_count > 0:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Delete blocked: this component is linked to {child_count} child item(s). "
                    "Remove those child items before deleting."
                ),
            )
        
        component_name = component.assembly_name if component.is_assembly else (component.component.name if component.component else "Unknown")
        
        # Delete component
        db.delete(component)
        db.commit()
        
        return {
            "message": f"Component '{component_name}' deleted successfully"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete component: {str(e)}")
