from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError
from typing import List, Optional
from datetime import datetime
from app.db.session import get_db
from app.core.security import get_current_user
from app.schemas.bom import (
    BOMHeaderCreate, BOMHeaderUpdate, BOMHeaderResponse, 
    BOMHeaderDetailResponse, BOMTreeNode, BOMRevisionCreate,
    BOMRevisionResponse, BOMComparisonResult, BOMWhereUsedResponse
)
from app.models import BOMHeader, BOMComponent, BOMRevisionHistory, BOMSelectionVariant, CRMQuotationItem
from app.services.bom_service import BOMService

router = APIRouter()

# ==================== BOM HEADER ENDPOINTS ====================

@router.get("/", response_model=List[BOMHeaderResponse])
def get_boms(
    skip: int = 0,
    limit: int = 100,
    material_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    bom_type: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get all BOMs with optional filters"""
    service = BOMService(db)
    boms = service.get_boms(
        skip=skip,
        limit=limit,
        material_id=material_id,
        status=status,
        bom_type=bom_type,
        is_active=is_active
    )
    
    # Enrich response with material data
    result = []
    for bom in boms:
        bom_dict = {
            "id": bom.id,
            "bom_number": bom.bom_number,
            "revision": bom.revision,
            "bom_name": bom.bom_name,
            "material_id": bom.material_id,
            "material_code": bom.material.code if bom.material else None,
            "material_name": bom.material.name if bom.material else None,
            "bom_type": bom.bom_type,
            "status": bom.status,
            "output_qty": bom.output_qty,
            "output_uom": bom.output_uom,
            "batch_size": bom.batch_size,
            "effectivity_type": bom.effectivity_type,
            "effective_from": bom.effective_from,
            "effective_to": bom.effective_to,
            "serial_from": bom.serial_from,
            "serial_to": bom.serial_to,
            "process_scrap_percent": bom.process_scrap_percent,
            "setup_time_hours": bom.setup_time_hours,
            "cycle_time_hours": bom.cycle_time_hours,
            "drawing_number": bom.drawing_number,
            "drawing_revision": bom.drawing_revision,
            "specification": bom.specification,
            "notes": bom.notes,
            "process_notes": bom.process_notes,
            "is_primary": bom.is_primary,
            "is_configurable": bom.is_configurable,
            "is_phantom": bom.is_phantom,
            "standard_cost": bom.standard_cost,
            "is_active": bom.is_active,
            "created_at": bom.created_at,
            "updated_at": bom.updated_at,
            "approved_at": bom.approved_at
        }
        result.append(bom_dict)
    
    return result


@router.post("/", response_model=BOMHeaderResponse, status_code=201)
def create_bom(
    bom_data: BOMHeaderCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Create new BOM"""
    try:
        service = BOMService(db)
        bom = service.create_bom(bom_data, created_by=current_user)
    except HTTPException as e:
        # Re-raise validation errors from BOMService
        raise e
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        import traceback
        print(f"[BOM] Creation error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"BOM creation failed: {str(e)}")
    
    return {
        "id": bom.id,
        "bom_number": bom.bom_number,
        "revision": bom.revision,
        "bom_name": bom.bom_name,
        "material_id": bom.material_id,
        "material_code": bom.material.code if bom.material else None,
        "material_name": bom.material.name if bom.material else None,
        "bom_type": bom.bom_type,
        "status": bom.status,
        "output_qty": bom.output_qty,
        "output_uom": bom.output_uom,
        "batch_size": bom.batch_size,
        "effectivity_type": bom.effectivity_type,
        "effective_from": bom.effective_from,
        "effective_to": bom.effective_to,
        "serial_from": bom.serial_from,
        "serial_to": bom.serial_to,
        "process_scrap_percent": bom.process_scrap_percent,
        "setup_time_hours": bom.setup_time_hours,
        "cycle_time_hours": bom.cycle_time_hours,
        "drawing_number": bom.drawing_number,
        "drawing_revision": bom.drawing_revision,
        "specification": bom.specification,
        "notes": bom.notes,
        "process_notes": bom.process_notes,
        "is_primary": bom.is_primary,
        "is_configurable": bom.is_configurable,
        "is_phantom": bom.is_phantom,
        "standard_cost": bom.standard_cost,
        "is_active": bom.is_active,
        "created_at": bom.created_at,
        "updated_at": bom.updated_at,
        "approved_at": bom.approved_at
    }


@router.put("/{bom_id}", response_model=BOMHeaderResponse)
def update_bom(
    bom_id: int,
    bom_update: BOMHeaderUpdate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update BOM header (not components)"""
    service = BOMService(db)
    bom = service.get_bom_by_id(bom_id)
    
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    # Update only provided fields
    update_data = bom_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(bom, field, value)
    
    db.commit()
    db.refresh(bom)
    
    return {
        "id": bom.id,
        "bom_number": bom.bom_number,
        "revision": bom.revision,
        "bom_name": bom.bom_name,
        "material_id": bom.material_id,
        "material_code": bom.material.code if bom.material else None,
        "material_name": bom.material.name if bom.material else None,
        "bom_type": bom.bom_type,
        "status": bom.status,
        "output_qty": bom.output_qty,
        "output_uom": bom.output_uom,
        "batch_size": bom.batch_size,
        "effectivity_type": bom.effectivity_type,
        "effective_from": bom.effective_from,
        "effective_to": bom.effective_to,
        "serial_from": bom.serial_from,
        "serial_to": bom.serial_to,
        "process_scrap_percent": bom.process_scrap_percent,
        "setup_time_hours": bom.setup_time_hours,
        "cycle_time_hours": bom.cycle_time_hours,
        "drawing_number": bom.drawing_number,
        "drawing_revision": bom.drawing_revision,
        "specification": bom.specification,
        "notes": bom.notes,
        "process_notes": bom.process_notes,
        "is_primary": bom.is_primary,
        "is_configurable": bom.is_configurable,
        "is_phantom": bom.is_phantom,
        "standard_cost": bom.standard_cost,
        "is_active": bom.is_active,
        "created_at": bom.created_at,
        "updated_at": bom.updated_at,
        "approved_at": bom.approved_at
    }


# ==================== COMPONENT MANAGEMENT WITH REVISIONS ====================

@router.post("/{bom_id}/components", status_code=200)
def update_bom_components(
    bom_id: int,
    update_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update BOM components and auto-create revision (with variant isolation)"""
    try:
        service = BOMService(db)
        
        bom = service.get_bom_by_id(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Get components from request
        new_components = update_request.get("components", [])
        change_description = update_request.get("change_description", "Component updates")
        variant_id = update_request.get("variant_id")  # ← NEW: Get variant_id
        
        print(f"[BOM] Processing {len(new_components)} components for BOM {bom_id}")
        if variant_id:
            print(f"[BOM] Variant ID: {variant_id} (variant-specific update)")
        else:
            print("[BOM] No variant specified (main BOM update)")
        
        # Get existing components - FILTER BY VARIANT if variant_id provided
        all_components = bom.components if bom.components else []
        
        if variant_id:
            # Filter to only components for this variant
            old_components = {
                c.id: c for c in all_components 
                if getattr(c, 'variant_id', None) == variant_id
            }
            print(f"[BOM] Found {len(old_components)} existing components for this variant")
        else:
            # No variant specified - use all components (backward compatibility)
            old_components = {c.id: c for c in all_components}
            print(f"[BOM] Found {len(old_components)} total components")
        
        # Track which component IDs are being kept/updated
        kept_component_ids = set()
        
        # Process each new component
        for idx, comp_data in enumerate(new_components):
            try:
                print(f"  Processing component {idx + 1}: {comp_data}")
                
                if "id" in comp_data and comp_data["id"]:
                    # Update existing component
                    comp = old_components.get(comp_data["id"])
                    if comp:
                        comp.quantity = float(comp_data.get("quantity", comp.quantity))
                        comp.uom = str(comp_data.get("uom", comp.uom))
                        comp.scrap_percent = float(comp_data.get("scrap_percent", comp.scrap_percent))
                        comp.is_optional = bool(comp_data.get("is_optional", comp.is_optional))
                        comp.notes = comp_data.get("notes")
                        comp.sequence = int(comp_data.get("sequence", comp.sequence))
                        # Store variant_id if provided
                        if variant_id and hasattr(comp, 'variant_id'):
                            comp.variant_id = variant_id
                        kept_component_ids.add(comp.id)
                        print(f"    ✓ Updated component {comp.id}")
                else:
                    # Add new component
                    component_id = int(comp_data.get("component_id"))
                    
                    # Verify material exists
                    from app.models import Material
                    material = db.query(Material).filter(Material.id == component_id).first()
                    if not material:
                        raise ValueError(f"Material ID {component_id} not found")
                    
                    # Calculate sequence for THIS VARIANT only
                    variant_components = [c for c in all_components if getattr(c, 'variant_id', None) == variant_id] if variant_id else all_components
                    if variant_components and len(variant_components) > 0:
                        next_seq = max((c.sequence or 0) for c in variant_components) + 10
                    else:
                        next_seq = 10
                    
                    # Create new component
                    new_comp = BOMComponent(
                        bom_id=bom_id,
                        component_id=component_id,
                        sequence=next_seq,
                        quantity=float(comp_data.get("quantity", 1)),
                        uom=str(comp_data.get("uom", "PC")),
                        scrap_percent=float(comp_data.get("scrap_percent", 0)),
                        yield_percent=100,
                        is_optional=bool(comp_data.get("is_optional", False)),
                        is_critical=bool(comp_data.get("is_critical", False)),
                        is_phantom=bool(comp_data.get("is_phantom", False)),
                        notes=comp_data.get("notes")
                    )
                    # Store variant_id if provided and column exists
                    if variant_id and hasattr(new_comp, 'variant_id'):
                        new_comp.variant_id = variant_id
                    db.add(new_comp)
                    print(f"    ✓ Added new component with sequence {next_seq}")
            
            except Exception as comp_err:
                print(f"    ✗ Error processing component {idx + 1}: {str(comp_err)}")
                raise
        
        # Delete components that are no longer in the new list - ONLY FOR THIS VARIANT
        print(f"[BOM] Old component IDs in DB: {list(old_components.keys())}")
        print(f"[BOM] Kept component IDs: {list(kept_component_ids)}")
        
        # Only delete components that are for the current variant (if variant_id provided)
        components_to_delete = [c for c in old_components.values() if c.id not in kept_component_ids]
        print(f"[BOM] Components to delete: {len(components_to_delete)}")
        
        for comp_to_delete in components_to_delete:
            print(f"  ✓ Deleting component ID {comp_to_delete.id} (material: {comp_to_delete.component_id})")
            db.delete(comp_to_delete)
        
        if components_to_delete:
            print(f"✓ Deleted {len(components_to_delete)} component(s) from variant")
        else:
            print(f"✓ No components to delete from variant")
        
        # Commit component changes
        db.flush()
        print(f"✓ Components saved")
        
        # Update BOM revision
        next_revision = chr(ord(bom.revision) + 1) if len(bom.revision) == 1 else bom.revision + ".1"
        bom.revision = next_revision
        db.commit()
        print(f"✓ BOM revision updated to {next_revision}")
        
        # Create revision history record
        service._create_revision_record(
            bom_id=bom_id,
            revision=next_revision,
            change_description=change_description,
            created_by=current_user
        )
        print(f"✓ Revision history record created")
        
        db.refresh(bom)
        
        return {
            "id": bom.id,
            "revision": bom.revision,
            "status": "Components updated and revision created",
            "new_revision": next_revision,
            "variant_id": variant_id  # ← Return variant_id for confirmation
        }
    
    except Exception as e:
        db.rollback()
        import traceback
        print(f"[BOM] Component update error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to update components: {str(e)}")


@router.get("/{bom_id}/revisions", response_model=List[dict])
def get_bom_revisions(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get all revisions for a BOM"""
    try:
        service = BOMService(db)
        revisions = service.get_bom_revisions(bom_id)
        
        result = []
        for rev in revisions:
            result.append({
                "id": rev.id,
                "bom_id": rev.bom_id,
                "revision": rev.revision,
                "change_description": rev.change_description,
                "created_at": rev.created_at,
                "created_by": rev.created_by,
                "created_by_name": rev.created_by_user.username if rev.created_by_user else "System",
                "component_count": len(rev.bom.components) if rev.bom else 0,
                "total_cost": sum(c.extended_cost or 0 for c in rev.bom.components) if rev.bom else 0,
                "avg_scrap_percent": (
                    sum(c.scrap_percent for c in rev.bom.components) / len(rev.bom.components)
                    if rev.bom and rev.bom.components
                    else 0
                )
            })
        
        return result
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get revisions: {str(e)}")


@router.post("/{bom_id}/compare-revisions")
def compare_bom_revisions(
    bom_id: int,
    compare_data: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Compare two BOM revisions and show changes"""
    try:
        rev1 = compare_data.get("revision_1")
        rev2 = compare_data.get("revision_2")
        
        if not rev1 or not rev2:
            raise HTTPException(status_code=400, detail="Both revision_1 and revision_2 required")
        
        service = BOMService(db)
        
        # Get BOMs for each revision
        bom1 = db.query(BOMHeader).filter(
            and_(BOMHeader.bom_id == bom_id, BOMHeader.revision == rev1)
        ).first()
        
        bom2 = db.query(BOMHeader).filter(
            and_(BOMHeader.bom_id == bom_id, BOMHeader.revision == rev2)
        ).first()
        
        if not bom1 or not bom2:
            raise HTTPException(status_code=404, detail="One or both revisions not found")
        
        # Compare components
        comps1 = {c.component_id: c for c in bom1.components}
        comps2 = {c.component_id: c for c in bom2.components}
        
        added = []
        removed = []
        modified = []
        
        # Find added and modified
        for comp_id, comp in comps2.items():
            if comp_id not in comps1:
                added.append({
                    "component_name": comp.component.name,
                    "quantity": comp.quantity,
                    "uom": comp.uom
                })
            else:
                old_comp = comps1[comp_id]
                changes = []
                if old_comp.quantity != comp.quantity:
                    changes.append({
                        "field": "Quantity",
                        "old_value": f"{old_comp.quantity} {old_comp.uom}",
                        "new_value": f"{comp.quantity} {comp.uom}"
                    })
                if old_comp.scrap_percent != comp.scrap_percent:
                    changes.append({
                        "field": "Scrap %",
                        "old_value": str(old_comp.scrap_percent),
                        "new_value": str(comp.scrap_percent)
                    })
                if changes:
                    modified.append({
                        "component_name": comp.component.name,
                        "changes": changes
                    })
        
        # Find removed
        for comp_id, comp in comps1.items():
            if comp_id not in comps2:
                removed.append({
                    "component_name": comp.component.name,
                    "quantity": comp.quantity,
                    "uom": comp.uom
                })
        
        return {
            "revision_1": rev1,
            "revision_2": rev2,
            "added_components": added,
            "removed_components": removed,
            "modified_components": modified
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")


@router.delete("/{bom_id}", status_code=204)
def delete_bom(
    bom_id: int,
    permanent: bool = False,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Delete BOM (soft delete by default, or permanent purge)"""
    print(f"[DELETE] Starting BOM delete for ID: {bom_id}, permanent: {permanent}")
    
    try:
        # Simple query without eager loading for delete operations
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        linked_quotes = db.query(CRMQuotationItem).filter(
            CRMQuotationItem.bom_id == bom_id,
            or_(CRMQuotationItem.bom_type == "standard", CRMQuotationItem.bom_type == None)
        ).count()
        if linked_quotes > 0:
            raise HTTPException(
                status_code=409,
                detail=f"Delete blocked: this BOM is linked to {linked_quotes} quotation item(s). Remove or reassign those links before deleting."
            )

        linked_variants = db.query(BOMSelectionVariant).filter(
            BOMSelectionVariant.bom_id == bom_id
        ).count()
        if linked_variants > 0:
            raise HTTPException(
                status_code=409,
                detail=f"Delete blocked: this BOM is linked to {linked_variants} variant record(s). Remove those variants before deleting this BOM."
            )

        if permanent:
            print(f"[DELETE] Purging BOM {bom_id} from database...")
            db.delete(bom)
            db.commit()
            print(f"[BOM] Purged {bom_id} successfully")
        else:
            print(f"[DELETE] Archiving BOM {bom_id}...")
            bom.is_active = False
            bom.status = "Inactive"
            db.commit()
            print(f"[BOM] Archived {bom_id} successfully")
            
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Delete blocked: this BOM is linked to other records. Remove or reassign dependencies before deleting."
        )
    except Exception as e:
        print(f"[DELETE] Exception: {str(e)}")
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete BOM: {str(e)}")
    
    return None


# ==================== BOM TREE & EXPLOSION ====================

@router.get("/{bom_id}/tree", response_model=BOMTreeNode)
def get_bom_tree(
    bom_id: int,
    max_levels: int = Query(default=10, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get complete multi-level BOM tree"""
    service = BOMService(db)
    tree = service.get_bom_tree(bom_id, max_levels=max_levels)
    return tree


# ==================== REVISION MANAGEMENT ====================

@router.post("/{bom_id}/revisions", response_model=BOMHeaderResponse)
def create_bom_revision(
    bom_id: int,
    revision_data: BOMRevisionCreate,
    new_revision: str = Query(..., description="New revision name (e.g., B, C, 2.0)"),
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Create new BOM revision"""
    service = BOMService(db)
    new_bom = service.create_new_revision(
        bom_id=bom_id,
        revision_data=revision_data,
        new_revision_name=new_revision,
        created_by=current_user
    )
    
    return {
        "id": new_bom.id,
        "bom_number": new_bom.bom_number,
        "revision": new_bom.revision,
        "bom_name": new_bom.bom_name,
        "material_id": new_bom.material_id,
        "material_code": new_bom.material.code if new_bom.material else None,
        "material_name": new_bom.material.name if new_bom.material else None,
        "bom_type": new_bom.bom_type,
        "status": new_bom.status,
        "output_qty": new_bom.output_qty,
        "output_uom": new_bom.output_uom,
        "batch_size": new_bom.batch_size,
        "effectivity_type": new_bom.effectivity_type,
        "effective_from": new_bom.effective_from,
        "effective_to": new_bom.effective_to,
        "serial_from": new_bom.serial_from,
        "serial_to": new_bom.serial_to,
        "process_scrap_percent": new_bom.process_scrap_percent,
        "setup_time_hours": new_bom.setup_time_hours,
        "cycle_time_hours": new_bom.cycle_time_hours,
        "drawing_number": new_bom.drawing_number,
        "drawing_revision": new_bom.drawing_revision,
        "specification": new_bom.specification,
        "notes": new_bom.notes,
        "process_notes": new_bom.process_notes,
        "is_primary": new_bom.is_primary,
        "is_configurable": new_bom.is_configurable,
        "is_phantom": new_bom.is_phantom,
        "standard_cost": new_bom.standard_cost,
        "is_active": new_bom.is_active,
        "created_at": new_bom.created_at,
        "updated_at": new_bom.updated_at,
        "approved_at": new_bom.approved_at
    }


@router.get("/number/{bom_number}/revisions", response_model=List[BOMHeaderResponse])
def get_bom_revisions(
    bom_number: str,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get all revisions of a BOM"""
    service = BOMService(db)
    revisions = service.get_revision_history(bom_number)
    
    result = []
    for bom in revisions:
        result.append({
            "id": bom.id,
            "bom_number": bom.bom_number,
            "revision": bom.revision,
            "bom_name": bom.bom_name,
            "material_id": bom.material_id,
            "material_code": bom.material.code if bom.material else None,
            "material_name": bom.material.name if bom.material else None,
            "bom_type": bom.bom_type,
            "status": bom.status,
            "output_qty": bom.output_qty,
            "output_uom": bom.output_uom,
            "batch_size": bom.batch_size,
            "effectivity_type": bom.effectivity_type,
            "effective_from": bom.effective_from,
            "effective_to": bom.effective_to,
            "serial_from": bom.serial_from,
            "serial_to": bom.serial_to,
            "process_scrap_percent": bom.process_scrap_percent,
            "setup_time_hours": bom.setup_time_hours,
            "cycle_time_hours": bom.cycle_time_hours,
            "drawing_number": bom.drawing_number,
            "drawing_revision": bom.drawing_revision,
            "specification": bom.specification,
            "notes": bom.notes,
            "process_notes": bom.process_notes,
            "is_primary": bom.is_primary,
            "is_configurable": bom.is_configurable,
            "is_phantom": bom.is_phantom,
            "standard_cost": bom.standard_cost,
            "is_active": bom.is_active,
            "created_at": bom.created_at,
            "updated_at": bom.updated_at,
            "approved_at": bom.approved_at
        })
    
    return result


# ==================== WHERE-USED ANALYSIS ====================

@router.get("/material/{material_id}/where-used")
def get_material_where_used(
    material_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get where-used report for a material"""
    service = BOMService(db)
    return service.get_where_used(material_id)


# ==================== BOM COMPARISON ====================

@router.get("/compare/{bom_id_1}/{bom_id_2}", response_model=BOMComparisonResult)
def compare_boms(
    bom_id_1: int,
    bom_id_2: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Compare two BOMs (e.g., different revisions)"""
    service = BOMService(db)
    return service.compare_boms(bom_id_1, bom_id_2)


# ==================== BOM APPROVAL ====================

@router.post("/{bom_id}/approve", response_model=BOMHeaderResponse)
def approve_bom(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Approve BOM and set to Active status"""
    service = BOMService(db)
    bom = service.get_bom_by_id(bom_id)
    
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    if bom.status == "Active":
        raise HTTPException(status_code=400, detail="BOM is already approved")
    
    bom.status = "Active"
    bom.approved_by = current_user
    bom.approved_at = db.execute("SELECT CURRENT_TIMESTAMP").scalar()
    
    db.commit()
    db.refresh(bom)
    
    return {
        "id": bom.id,
        "bom_number": bom.bom_number,
        "revision": bom.revision,
        "bom_name": bom.bom_name,
        "material_id": bom.material_id,
        "material_code": bom.material.code if bom.material else None,
        "material_name": bom.material.name if bom.material else None,
        "bom_type": bom.bom_type,
        "status": bom.status,
        "output_qty": bom.output_qty,
        "output_uom": bom.output_uom,
        "batch_size": bom.batch_size,
        "effectivity_type": bom.effectivity_type,
        "effective_from": bom.effective_from,
        "effective_to": bom.effective_to,
        "serial_from": bom.serial_from,
        "serial_to": bom.serial_to,
        "process_scrap_percent": bom.process_scrap_percent,
        "setup_time_hours": bom.setup_time_hours,
        "cycle_time_hours": bom.cycle_time_hours,
        "drawing_number": bom.drawing_number,
        "drawing_revision": bom.drawing_revision,
        "specification": bom.specification,
        "notes": bom.notes,
        "process_notes": bom.process_notes,
        "is_primary": bom.is_primary,
        "is_configurable": bom.is_configurable,
        "is_phantom": bom.is_phantom,
        "standard_cost": bom.standard_cost,
        "is_active": bom.is_active,
        "created_at": bom.created_at,
        "updated_at": bom.updated_at,
        "approved_at": bom.approved_at
    }


# ==================== BOM VERSIONING & MODIFICATION ====================

@router.post("/{bom_id}/create-version", response_model=dict)
def create_new_bom_version(
    bom_id: int,
    version_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Create a new version of an existing BOM by cloning it.
    Use this when you want to modify an existing BOM while keeping revision history.
    """
    try:
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Calculate next revision letter
        if len(bom.revision) == 1 and bom.revision.isalpha():
            next_revision = chr(ord(bom.revision) + 1)
        else:
            next_revision = bom.revision + ".1"
        
        # Create new BOM version
        new_bom = BOMHeader(
            bom_number=bom.bom_number,
            revision=next_revision,
            bom_name=bom.bom_name,
            material_id=bom.material_id,
            bom_type=bom.bom_type,
            status="Draft",
            output_qty=bom.output_qty,
            output_uom=bom.output_uom,
            batch_size=bom.batch_size,
            effectivity_type=bom.effectivity_type,
            effective_from=bom.effective_from,
            effective_to=bom.effective_to,
            serial_from=bom.serial_from,
            serial_to=bom.serial_to,
            standard_cost=bom.standard_cost,
            process_scrap_percent=bom.process_scrap_percent,
            setup_time_hours=bom.setup_time_hours,
            cycle_time_hours=bom.cycle_time_hours,
            drawing_number=bom.drawing_number,
            drawing_revision=bom.drawing_revision,
            specification=bom.specification,
            notes=bom.notes,
            process_notes=bom.process_notes,
            is_primary=False,  # New version is not primary until approved
            is_configurable=bom.is_configurable,
            is_phantom=bom.is_phantom,
            is_active=True,
            created_by=current_user
        )
        
        db.add(new_bom)
        db.flush()
        
        # Clone components
        for comp in bom.components:
            new_comp = BOMComponent(
                bom_id=new_bom.id,
                component_id=comp.component_id,
                sequence=comp.sequence,
                find_number=comp.find_number,
                reference_designator=comp.reference_designator,
                quantity=comp.quantity,
                uom=comp.uom,
                quantity_per_assembly=comp.quantity_per_assembly,
                scrap_percent=comp.scrap_percent,
                yield_percent=comp.yield_percent,
                is_critical=comp.is_critical,
                is_optional=comp.is_optional,
                is_phantom=comp.is_phantom,
                component_type=comp.component_type,
                unit_cost=comp.unit_cost,
                extended_cost=comp.extended_cost,
                effective_from=comp.effective_from,
                effective_to=comp.effective_to,
                notes=comp.notes,
                specification_notes=comp.specification_notes
            )
            db.add(new_comp)
        
        db.commit()
        db.refresh(new_bom)
        
        # Record revision history
        revision_record = BOMRevisionHistory(
            bom_id=bom_id,
            revision_number=next_revision,
            change_description=version_request.get("change_description", f"Created version {next_revision}"),
            reason_for_change=version_request.get("reason_for_change", ""),
            changed_by=current_user,
            changes_summary=f"Cloned from revision {bom.revision}"
        )
        db.add(revision_record)
        db.commit()
        
        return {
            "status": "New version created",
            "new_bom_id": new_bom.id,
            "new_revision": next_revision,
            "message": f"BOM {bom.bom_number} version {next_revision} created from {bom.revision}"
        }
    
    except HTTPException as e:
        raise e
    except Exception as e:
        import traceback
        print(f"[BOM] Version creation error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to create version: {str(e)}")


@router.post("/{bom_id}/modify-components", response_model=dict)
def modify_bom_components(
    bom_id: int,
    modification_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Modify components of a BOM and auto-save revision history.
    The BOM must be in Draft status to be modified.
    """
    try:
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        if bom.status != "Draft":
            raise HTTPException(status_code=400, detail=f"Cannot modify BOM with status {bom.status}. Only Draft BOMs can be modified.")
        
        changes = modification_request.get("changes", [])
        change_description = modification_request.get("change_description", "Component modifications")
        
        if not changes:
            raise HTTPException(status_code=400, detail="No changes provided")
        
        summary_changes = []
        
        # Process each change
        for change in changes:
            action = change.get("action")  # "add", "update", "delete"
            comp_id = change.get("component_id")
            line_id = change.get("line_id")  # For existing components
            
            if action == "add":
                # Add new component
                max_seq = max([c.sequence for c in bom.components], default=0) or 0
                new_component = BOMComponent(
                    bom_id=bom_id,
                    component_id=comp_id,
                    sequence=max_seq + 10,
                    quantity=change.get("quantity", 1),
                    uom=change.get("uom", "PC"),
                    scrap_percent=change.get("scrap_percent", 0),
                    is_optional=change.get("is_optional", False),
                    notes=change.get("notes", "")
                )
                db.add(new_component)
                summary_changes.append(f"Added component ID {comp_id}")
            
            elif action == "update" and line_id:
                # Update existing component
                comp = db.query(BOMComponent).filter(BOMComponent.id == line_id).first()
                if comp:
                    if "quantity" in change:
                        old_qty = comp.quantity
                        comp.quantity = change["quantity"]
                        summary_changes.append(f"Updated component quantity: {old_qty} → {comp.quantity}")
                    
                    if "scrap_percent" in change:
                        old_scrap = comp.scrap_percent
                        comp.scrap_percent = change["scrap_percent"]
                        summary_changes.append(f"Updated scrap %: {old_scrap} → {comp.scrap_percent}")
                    
                    if "is_optional" in change:
                        comp.is_optional = change["is_optional"]
                        summary_changes.append(f"Updated optional flag: {comp.is_optional}")
                    
                    if "notes" in change:
                        comp.notes = change["notes"]
                        summary_changes.append(f"Updated notes")
            
            elif action == "delete" and line_id:
                # Delete component
                comp = db.query(BOMComponent).filter(BOMComponent.id == line_id).first()
                if comp:
                    comp_name = comp.component.name if comp.component else f"ID {comp_id}"
                    db.delete(comp)
                    summary_changes.append(f"Deleted component: {comp_name}")
        
        db.commit()
        
        # Record in revision history
        revision_record = BOMRevisionHistory(
            bom_id=bom_id,
            revision_number=bom.revision,
            change_description=change_description,
            reason_for_change=modification_request.get("reason_for_change", ""),
            changed_by=current_user,
            changes_summary=" | ".join(summary_changes)
        )
        db.add(revision_record)
        db.commit()
        
        return {
            "status": "Components modified",
            "bom_id": bom_id,
            "revision": bom.revision,
            "changes_count": len(changes),
            "summary": " | ".join(summary_changes)
        }
    
    except HTTPException as e:
        raise e
    except Exception as e:
        import traceback
        print(f"[BOM] Modification error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to modify components: {str(e)}")


@router.get("/{bom_id}/revision-history", response_model=List[dict])
def get_revision_history(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get complete revision history for a BOM"""
    try:
        revisions = db.query(BOMRevisionHistory).filter(
            BOMRevisionHistory.bom_id == bom_id
        ).order_by(BOMRevisionHistory.revision_date.desc()).all()
        
        result = []
        for rev in revisions:
            result.append({
                "id": rev.id,
                "revision": rev.revision_number,
                "date": rev.revision_date,
                "change_description": rev.change_description,
                "reason": rev.reason_for_change,
                "changed_by": rev.changed_by,
                "changes_summary": rev.changes_summary,
                "approved_by": rev.approved_by,
                "timestamp": rev.revision_date.isoformat() if rev.revision_date else None
            })
        
        return result
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get revision history: {str(e)}")


@router.post("/{bom_id}/rollback-to-revision", response_model=dict)
def rollback_to_revision(
    bom_id: int,
    rollback_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Create a new version of the BOM based on a previous revision.
    Useful for reverting to a previous configuration when needed.
    """
    try:
        source_revision = rollback_request.get("source_revision")
        
        if not source_revision:
            raise HTTPException(status_code=400, detail="source_revision required")
        
        # Get current BOM to get basic info
        current_bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not current_bom:
            raise HTTPException(status_code=404, detail="Current BOM not found")
        
        # Get source revision BOM
        source_bom = db.query(BOMHeader).filter(
            and_(
                BOMHeader.bom_number == current_bom.bom_number,
                BOMHeader.revision == source_revision
            )
        ).first()
        
        if not source_bom:
            raise HTTPException(status_code=404, detail=f"Source revision {source_revision} not found")
        
        # Calculate new revision
        if len(current_bom.revision) == 1 and current_bom.revision.isalpha():
            new_revision = chr(ord(current_bom.revision) + 1)
        else:
            new_revision = current_bom.revision + ".1"
        
        # Create new BOM from source
        new_bom = BOMHeader(
            bom_number=current_bom.bom_number,
            revision=new_revision,
            bom_name=current_bom.bom_name,
            material_id=current_bom.material_id,
            bom_type=current_bom.bom_type,
            status="Draft",
            output_qty=source_bom.output_qty,
            output_uom=source_bom.output_uom,
            batch_size=source_bom.batch_size,
            effectivity_type=source_bom.effectivity_type,
            effective_from=source_bom.effective_from,
            effective_to=source_bom.effective_to,
            serial_from=source_bom.serial_from,
            serial_to=source_bom.serial_to,
            standard_cost=source_bom.standard_cost,
            process_scrap_percent=source_bom.process_scrap_percent,
            setup_time_hours=source_bom.setup_time_hours,
            cycle_time_hours=source_bom.cycle_time_hours,
            drawing_number=source_bom.drawing_number,
            drawing_revision=source_bom.drawing_revision,
            specification=source_bom.specification,
            notes=source_bom.notes,
            process_notes=source_bom.process_notes,
            is_primary=False,
            is_configurable=source_bom.is_configurable,
            is_phantom=source_bom.is_phantom,
            is_active=True,
            created_by=current_user
        )
        
        db.add(new_bom)
        db.flush()
        
        # Clone components from source
        for comp in source_bom.components:
            new_comp = BOMComponent(
                bom_id=new_bom.id,
                component_id=comp.component_id,
                sequence=comp.sequence,
                find_number=comp.find_number,
                reference_designator=comp.reference_designator,
                quantity=comp.quantity,
                uom=comp.uom,
                quantity_per_assembly=comp.quantity_per_assembly,
                scrap_percent=comp.scrap_percent,
                yield_percent=comp.yield_percent,
                is_critical=comp.is_critical,
                is_optional=comp.is_optional,
                is_phantom=comp.is_phantom,
                component_type=comp.component_type,
                unit_cost=comp.unit_cost,
                extended_cost=comp.extended_cost,
                effective_from=comp.effective_from,
                effective_to=comp.effective_to,
                notes=comp.notes,
                specification_notes=comp.specification_notes
            )
            db.add(new_comp)
        
        db.commit()
        db.refresh(new_bom)
        
        # Record rollback
        revision_record = BOMRevisionHistory(
            bom_id=bom_id,
            revision_number=new_revision,
            change_description=f"Rollback to revision {source_revision}",
            reason_for_change=rollback_request.get("reason", ""),
            changed_by=current_user,
            changes_summary=f"Recreated from revision {source_revision}"
        )
        db.add(revision_record)
        db.commit()
        
        return {
            "status": "Rollback successful",
            "new_bom_id": new_bom.id,
            "new_revision": new_revision,
            "message": f"Created version {new_revision} from {source_revision}"
        }
    
    except HTTPException as e:
        raise e
    except Exception as e:
        import traceback
        print(f"[BOM] Rollback error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Rollback failed: {str(e)}")

# ==================== CHARACTERISTICS MANAGEMENT ====================

@router.get("/{bom_id}/characteristics", response_model=dict)
def get_bom_characteristics(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Get current characteristic selections for a BOM.
    Returns the characteristic selections for the BOM's variant.
    """
    try:
        # Find the BOM
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Check if this BOM has a variant with characteristics
        variant = db.query(BOMSelectionVariant).filter(
            BOMSelectionVariant.bom_id == bom_id
        ).first()
        
        if not variant:
            # No variant found - return empty selections
            return {
                "bom_id": bom_id,
                "material_id": bom.material_id,
                "selections": {},
                "variant_code": None,
                "variant_name": None,
                "message": "No characteristic selections found for this BOM"
            }
        
        return {
            "bom_id": bom_id,
            "material_id": bom.material_id,
            "selections": variant.selections or {},
            "variant_code": variant.variant_code,
            "variant_name": variant.variant_name,
            "variant_id": variant.id
        }
    
    except HTTPException as e:
        raise e
    except Exception as e:
        import traceback
        print(f"[BOM] Get characteristics error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to get characteristics: {str(e)}")


@router.put("/{bom_id}/characteristics", response_model=dict)
def update_bom_characteristics(
    bom_id: int,
    update_request: dict,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """
    Update characteristic selections for a BOM.
    Creates or updates the BOMSelectionVariant record with the characteristic selections.
    
    Request body:
    {
        "selections": {"COLOR": "Red", "SIZE": "Large", ...},
        "variant_code": "CANVAS-BAG-RED-LARGE",  # optional, auto-generated if not provided
        "variant_name": "Red Canvas Bag - Large"  # optional
    }
    """
    try:
        from datetime import datetime
        
        # Get the BOM
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Extract selections from request
        selections = update_request.get("selections", {})
        variant_code = update_request.get("variant_code")
        variant_name = update_request.get("variant_name")
        
        if not selections:
            raise HTTPException(status_code=400, detail="selections required in request body")
        
        # Generate variant code if not provided
        if not variant_code:
            # Auto-generate from material code and characteristic values
            material = bom.material
            material_part = material.code if material else "BOM"
            characteristic_parts = [f"{k}-{v}".replace(" ", "-") for k, v in selections.items()]
            variant_code = f"{material_part}-{'_'.join(characteristic_parts)}"
        
        # Check if variant already exists for this BOM
        variant = db.query(BOMSelectionVariant).filter(
            BOMSelectionVariant.bom_id == bom_id
        ).first()
        
        if variant:
            # Update existing variant
            variant.selections = selections
            variant.variant_code = variant_code
            variant.variant_name = variant_name or f"{bom.material.name} - {', '.join(selections.values())}" if bom.material else "BOM Variant"
            variant.updated_at = datetime.now()
        else:
            # Create new variant
            variant = BOMSelectionVariant(
                bom_id=bom_id,
                material_id=bom.material_id,
                selections=selections,
                variant_code=variant_code,
                variant_name=variant_name or f"{bom.material.name} - {', '.join(selections.values())}" if bom.material else "BOM Variant",
                is_active=True,
                created_by=current_user,
                sequence=0
            )
            db.add(variant)
        
        db.commit()
        db.refresh(variant)
        
        return {
            "status": "Characteristics updated successfully",
            "bom_id": bom_id,
            "variant_id": variant.id,
            "variant_code": variant.variant_code,
            "variant_name": variant.variant_name,
            "selections": variant.selections,
            "updated_at": variant.updated_at.isoformat() if variant.updated_at else None
        }
    
    except HTTPException as e:
        raise e
    except Exception as e:
        import traceback
        print(f"[BOM] Update characteristics error: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Failed to update characteristics: {str(e)}")


# ==================== GENERIC GET ENDPOINT (AFTER SPECIFIC ONES) ====================
# This endpoint is defined last so FastAPI can properly match specific routes like /{bom_id}/tree first

@router.get("/{bom_id}", response_model=BOMHeaderDetailResponse)
def get_bom(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get BOM by ID with full details"""
    service = BOMService(db)
    bom = service.get_bom_by_id(bom_id)
    
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    # Build detailed response
    components_data = []
    total_cost = 0.0
    
    for comp in bom.components:
        comp_dict = {
            "id": comp.id,
            "bom_id": comp.bom_id,
            "variant_id": comp.variant_id,  # ← NEW: Include variant_id
            "component_id": comp.component_id,
            "component_code": comp.component.code if comp.component else None,
            "component_name": comp.component.name if comp.component else None,
            "component_material_type": comp.component.material_type if comp.component else None,
            "sequence": comp.sequence,
            "find_number": comp.find_number,
            "reference_designator": comp.reference_designator,
            "quantity": comp.quantity,
            "uom": comp.uom,
            "scrap_percent": comp.scrap_percent,
            "yield_percent": comp.yield_percent,
            "is_critical": comp.is_critical,
            "is_optional": comp.is_optional,
            "is_phantom": comp.is_phantom,
            "component_type": comp.component_type,
            "unit_cost": comp.unit_cost,
            "extended_cost": comp.extended_cost,
            "notes": comp.notes,
            "specification_notes": comp.specification_notes,
            "effective_from": comp.effective_from,
            "effective_to": comp.effective_to,
            "alternates": [],
            "substitutes": []
        }
        
        if comp.extended_cost:
            total_cost += comp.extended_cost
        
        # Add alternates
        for alt in comp.alternates:
            comp_dict["alternates"].append({
                "id": alt.id,
                "alternate_material_id": alt.alternate_material_id,
                "alternate_material_code": alt.alternate_material.code if alt.alternate_material else None,
                "alternate_material_name": alt.alternate_material.name if alt.alternate_material else None,
                "priority": alt.priority,
                "notes": alt.notes
            })
        
        # Add substitutes
        for sub in comp.substitutes:
            comp_dict["substitutes"].append({
                "id": sub.id,
                "substitute_material_id": sub.substitute_material_id,
                "substitute_material_code": sub.substitute_material.code if sub.substitute_material else None,
                "substitute_material_name": sub.substitute_material.name if sub.substitute_material else None,
                "conversion_factor": sub.conversion_factor,
                "notes": sub.notes,
                "effective_from": sub.effective_from,
                "effective_to": sub.effective_to
            })
        
        components_data.append(comp_dict)
    
    return {
        "id": bom.id,
        "bom_number": bom.bom_number,
        "revision": bom.revision,
        "bom_name": bom.bom_name,
        "material_id": bom.material_id,
        "material_code": bom.material.code if bom.material else None,
        "material_name": bom.material.name if bom.material else None,
        "bom_type": bom.bom_type,
        "status": bom.status,
        "output_qty": bom.output_qty,
        "output_uom": bom.output_uom,
        "batch_size": bom.batch_size,
        "effectivity_type": bom.effectivity_type,
        "effective_from": bom.effective_from,
        "effective_to": bom.effective_to,
        "serial_from": bom.serial_from,
        "serial_to": bom.serial_to,
        "process_scrap_percent": bom.process_scrap_percent,
        "setup_time_hours": bom.setup_time_hours,
        "cycle_time_hours": bom.cycle_time_hours,
        "drawing_number": bom.drawing_number,
        "drawing_revision": bom.drawing_revision,
        "specification": bom.specification,
        "notes": bom.notes,
        "process_notes": bom.process_notes,
        "is_primary": bom.is_primary,
        "is_configurable": bom.is_configurable,
        "is_phantom": bom.is_phantom,
        "standard_cost": bom.standard_cost,
        "is_active": bom.is_active,
        "created_at": bom.created_at,
        "updated_at": bom.updated_at,
        "approved_at": bom.approved_at,
        "components": components_data,
        "component_count": len(components_data),
        "total_cost": total_cost
    }
