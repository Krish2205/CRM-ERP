from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.models.material import Material
from app.schemas.material import MaterialCreate, MaterialUpdate, MaterialResponse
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
    # Check duplicate code
    existing = db.query(Material).filter(Material.code == material.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Material code already exists")
    
    db_material = Material(**material.dict())
    db.add(db_material)
    db.commit()
    db.refresh(db_material)
    return db_material

@router.put("/{material_id}", response_model=MaterialResponse)
def update_material(
    material_id: int,
    material_update: MaterialCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update a material"""
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Check if code is being changed and if new code already exists
    if material_update.code != material.code:
        existing = db.query(Material).filter(
            Material.code == material_update.code,
            Material.id != material_id
        ).first()
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"Material code '{material_update.code}' already exists"
            )
    
    # Update fields
    material.code = material_update.code
    material.name = material_update.name
    material.material_type = material_update.material_type
    material.category = material_update.category
    material.base_uom = material_update.base_uom
    material.standard_cost = material_update.standard_cost
    material.scrap_percent = material_update.scrap_percent if material_update.scrap_percent else 0
    material.lead_time_days = material_update.lead_time_days if material_update.lead_time_days else 0
    material.image_url = material_update.image_url
    material.notes = material_update.notes
    
    db.commit()
    db.refresh(material)  # ← IMPORTANT: Refresh to get latest data from DB
    
    print(f"Material updated: {material.code} - {material.name}")  # Debug log
    
    return material  # ← IMPORTANT: Return the updated material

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