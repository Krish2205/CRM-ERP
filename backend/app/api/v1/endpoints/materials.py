from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, selectinload
from typing import List
from app.db.session import get_db
from app.models.material import Material, MaterialCharacteristicValue
from app.models.characteristics_v2 import GlobalCharacteristic, GlobalCharacteristicValue
from app.schemas.material import (
    MaterialCreate, 
    MaterialUpdate, 
    MaterialResponse,
    MaterialCharacteristicValueCreate,
    MaterialCharacteristicValueResponse,
    MaterialCharacteristicValueDelete
)
from typing import Optional
from app.core.security import get_current_user

router = APIRouter()

@router.get("/", response_model=List[MaterialResponse])
def get_materials(
    material_type: str = None,
    include_inactive: bool = False,
    db: Session = Depends(get_db)
):
    query = db.query(Material)
    if not include_inactive:
        query = query.filter(Material.is_active == True)
    
    # Eager load relationships
    query = query.options(
        selectinload(Material.characteristic_values).selectinload(MaterialCharacteristicValue.characteristic),
        selectinload(Material.characteristic_values).selectinload(MaterialCharacteristicValue.value)
    )
    
    if material_type:
        query = query.filter(Material.material_type == material_type)
    
    materials = query.all()
    return materials

@router.post("/", response_model=MaterialResponse)
def create_material(
    material: MaterialCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    try:
        # Check duplicate code
        existing = db.query(Material).filter(Material.code == material.code).first()
        if existing:
            raise HTTPException(status_code=400, detail="Material code already exists")
        
        material_data = material.dict(exclude={"characteristic_assignments"})
        db_material = Material(**material_data, created_by=current_user)
        db.add(db_material)
        db.flush()  # Get ID before committing
        
        # Handle characteristic assignments
        if material.characteristic_assignments:
            unique_assignments = {}
            for assignment in material.characteristic_assignments:
                unique_assignments[assignment.characteristic_id] = assignment.value_id

            for characteristic_id, value_id in unique_assignments.items():
                characteristic = db.query(GlobalCharacteristic).filter(
                    GlobalCharacteristic.id == characteristic_id,
                    GlobalCharacteristic.is_active == True
                ).first()
                if not characteristic:
                    raise HTTPException(status_code=400, detail=f"Invalid characteristic: {characteristic_id}")

                char_value = db.query(GlobalCharacteristicValue).filter(
                    GlobalCharacteristicValue.id == value_id,
                    GlobalCharacteristicValue.characteristic_id == characteristic_id,
                    GlobalCharacteristicValue.is_active == True
                ).first()
                if not char_value:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Invalid value {value_id} for characteristic {characteristic_id}"
                    )

                db_char_value = MaterialCharacteristicValue(
                    material_id=db_material.id,
                    characteristic_id=characteristic_id,
                    value_id=value_id
                )
                db.add(db_char_value)
        
        db.commit()
        db.refresh(db_material)
        return db_material
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating material: {str(e)}")

@router.put("/{material_id}", response_model=MaterialResponse)
def update_material(
    material_id: int,
    material_update: MaterialUpdate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update a material"""
    material = db.query(Material).filter(Material.id == material_id).options(
        selectinload(Material.characteristic_values).selectinload(MaterialCharacteristicValue.characteristic),
        selectinload(Material.characteristic_values).selectinload(MaterialCharacteristicValue.value)
    ).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # If code is being changed, check for duplicates
    if material_update.code and material_update.code != material.code:
        existing = db.query(Material).filter(
            Material.code == material_update.code,
            Material.id != material_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"Material code '{material_update.code}' already exists"
            )
    
    # Update only provided fields
    update_data = material_update.dict(exclude_unset=True, exclude={"characteristic_assignments"})
    
    for field, value in update_data.items():
        if value is not None:
            setattr(material, field, value)
    
    # Update characteristic assignments if provided
    if material_update.characteristic_assignments is not None:
        # Simple approach: remove all existing and add new ones
        db.query(MaterialCharacteristicValue).filter(
            MaterialCharacteristicValue.material_id == material_id
        ).delete()
        
        unique_assignments = {}
        for assignment in material_update.characteristic_assignments:
            unique_assignments[assignment.characteristic_id] = assignment.value_id

        for characteristic_id, value_id in unique_assignments.items():
            characteristic = db.query(GlobalCharacteristic).filter(
                GlobalCharacteristic.id == characteristic_id,
                GlobalCharacteristic.is_active == True
            ).first()
            if not characteristic:
                raise HTTPException(status_code=400, detail=f"Invalid characteristic: {characteristic_id}")

            char_value = db.query(GlobalCharacteristicValue).filter(
                GlobalCharacteristicValue.id == value_id,
                GlobalCharacteristicValue.characteristic_id == characteristic_id,
                GlobalCharacteristicValue.is_active == True
            ).first()
            if not char_value:
                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid value {value_id} for characteristic {characteristic_id}"
                )

            db_char_value = MaterialCharacteristicValue(
                material_id=material_id,
                characteristic_id=characteristic_id,
                value_id=value_id
            )
            db.add(db_char_value)
    
    db.commit()
    db.refresh(material)
    
    return material

@router.delete("/{material_id}")
def delete_material(
    material_id: int,
    permanent: bool = False,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    from app.models import (
        BOMHeader, BOMComponent, BOMSimple, BOMItem, 
        CRMQuotationItem, CRMInvoice, BOMSubstitute, BOMAlternate
    )
    from app.models.production import ProductionOrder, WIPInventory

    db_material = db.query(Material).filter(Material.id == material_id).first()
    if not db_material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    if permanent:
        # Check for dependencies to provide a better error message
        dependencies = []
        try:
            # Standard BOMs
            active_boms = db.query(BOMHeader).filter(BOMHeader.material_id == material_id, BOMHeader.is_active == True).count()
            archived_boms = db.query(BOMHeader).filter(BOMHeader.material_id == material_id, BOMHeader.is_active == False).count()
            if active_boms > 0: dependencies.append(f"{active_boms} active BOM(s)")
            if archived_boms > 0: dependencies.append(f"{archived_boms} archived BOM(s)")
        except Exception:
            pass # Table might not exist
            
        try:
            # Simple/Hierarchical BOMs
            active_simple_boms = db.query(BOMSimple).filter(BOMSimple.finished_good_id == material_id, BOMSimple.is_active == True).count()
            archived_simple_boms = db.query(BOMSimple).filter(BOMSimple.finished_good_id == material_id, BOMSimple.is_active == False).count()
            if active_simple_boms > 0: dependencies.append(f"{active_simple_boms} active Hierarchical BOM(s)")
            if archived_simple_boms > 0: dependencies.append(f"{archived_simple_boms} archived Hierarchical BOM(s)")
        except Exception:
            pass

        try:
            # BOM Components (where used as a part)
            bom_usage = db.query(BOMComponent).filter(BOMComponent.component_id == material_id).count()
            simple_bom_usage = db.query(BOMItem).filter(BOMItem.material_id == material_id).count()
            if bom_usage > 0 or simple_bom_usage > 0: dependencies.append(f"usage in {bom_usage + simple_bom_usage} BOM component(s)")
        except Exception:
            pass

        try:
            # CRM Quotations
            quotation_usage = db.query(CRMQuotationItem).filter(CRMQuotationItem.material_id == material_id).count()
            if quotation_usage > 0: dependencies.append(f"link in {quotation_usage} Quotation item(s)")
        except Exception:
            pass
            
        try:
            # BOM Substitutes and Alternates
            sub_usage = db.query(BOMSubstitute).filter(BOMSubstitute.substitute_id == material_id).count()
            alt_usage = db.query(BOMAlternate).filter(BOMAlternate.material_id == material_id).count()
            if sub_usage > 0: dependencies.append(f"usage as {sub_usage} BOM substitute(s)")
            if alt_usage > 0: dependencies.append(f"link in {alt_usage} Alternate BOM(s)")
        except Exception:
            pass

        try:
            # Production
            prod_orders = db.query(ProductionOrder).filter(ProductionOrder.material_id == material_id).count()
            wip_entries = db.query(WIPInventory).filter(WIPInventory.material_id == material_id).count()
            if prod_orders > 0: dependencies.append(f"{prod_orders} Production Order(s)")
            if wip_entries > 0: dependencies.append(f"{wip_entries} WIP Inventory record(s)")
        except Exception:
            pass # Tables likely don't exist yet

        if dependencies:
            dep_str = ", ".join(dependencies)
            raise HTTPException(
                status_code=400, 
                detail=f"System Integrity Constraint: This SKU cannot be purged because it is linked to: {dep_str}. Even 'archived' records block permanent deletion to preserve history. Please permanently delete these records first or use 'Archive' for this material."
            )

        try:
            db.delete(db_material)
            db.commit()
            return {"message": "Material purged from registry"}
        except Exception as e:
            db.rollback()
            raise HTTPException(
                status_code=400, 
                detail=f"System Integrity Constraint: The database rejected the deletion. There may be hidden technical links or production logs preventing removal. Error: {str(e)}"
            )
    else:
        db_material.is_active = False
        db.commit()
        return {"message": "Material archived successfully"}

@router.patch("/{material_id}/restore")
def restore_material(
    material_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    db_material = db.query(Material).filter(Material.id == material_id).first()
    if not db_material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    db_material.is_active = True
    db.commit()
    return {"message": "Material restored"}


# ============ MATERIAL CHARACTERISTIC VALUE ENDPOINTS ============

@router.get("/{material_id}/characteristics", response_model=List[MaterialCharacteristicValueResponse])
def get_material_characteristics(
    material_id: int,
    db: Session = Depends(get_db)
):
    """Get all characteristic values assigned to a material"""
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    return material.characteristic_values


@router.post("/{material_id}/characteristics", response_model=MaterialCharacteristicValueResponse)
def add_material_characteristic_value(
    material_id: int,
    char_value: MaterialCharacteristicValueCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Add a characteristic value to a material"""
    # Validate material exists
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Validate characteristic exists
    characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == char_value.characteristic_id
    ).first()
    if not characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    # Validate value exists
    value = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.id == char_value.value_id
    ).first()
    if not value:
        raise HTTPException(status_code=404, detail="Characteristic value not found")
    
    # Check if this characteristic already exists for the material
    existing = db.query(MaterialCharacteristicValue).filter(
        MaterialCharacteristicValue.material_id == material_id,
        MaterialCharacteristicValue.characteristic_id == char_value.characteristic_id
    ).first()
    
    if existing:
        # Update the existing value
        existing.value_id = char_value.value_id
        db.commit()
        db.refresh(existing)
        return existing
    else:
        # Create new characteristic value assignment
        db_char_value = MaterialCharacteristicValue(
            material_id=material_id,
            characteristic_id=char_value.characteristic_id,
            value_id=char_value.value_id
        )
        db.add(db_char_value)
        db.commit()
        db.refresh(db_char_value)
        return db_char_value


@router.delete("/{material_id}/characteristics/{characteristic_id}")
def remove_material_characteristic(
    material_id: int,
    characteristic_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Remove a characteristic from a material"""
    # Validate material exists
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Find and delete the characteristic value assignment
    char_value = db.query(MaterialCharacteristicValue).filter(
        MaterialCharacteristicValue.material_id == material_id,
        MaterialCharacteristicValue.characteristic_id == characteristic_id
    ).first()
    
    if not char_value:
        raise HTTPException(status_code=404, detail="Characteristic not assigned to this material")
    
    db.delete(char_value)
    db.commit()
    
    return {"message": "Characteristic removed from material"}
