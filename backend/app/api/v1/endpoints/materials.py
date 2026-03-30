from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.models.material import Material
from app.schemas.material import MaterialCreate, MaterialUpdate, MaterialResponse
from typing import Optional
from app.core.security import get_current_user

router = APIRouter()

@router.get("/", response_model=List[MaterialResponse])
def get_materials(
    material_type: str = None,
    db: Session = Depends(get_db)
):
    query = db.query(Material).filter(Material.is_active == True)
    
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
        
        db_material = Material(**material.dict(), created_by=current_user)
        db.add(db_material)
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
    material = db.query(Material).filter(Material.id == material_id).first()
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
    update_data = material_update.dict(exclude_unset=True)
    
    for field, value in update_data.items():
        if value is not None:
            setattr(material, field, value)
    
    db.commit()
    db.refresh(material)
    
    return material

@router.delete("/{material_id}")
def delete_material(
    material_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    db_material = db.query(Material).filter(Material.id == material_id).first()
    if not db_material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    db_material.is_active = False
    db.commit()
    return {"message": "Material deleted"}