from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from app.db.session import get_db
from app.services.bom_service import BOMService
from app.schemas.bom import BOMCreate, BOMResponse
from app.core.security import get_current_user

router = APIRouter()

@router.post("/", response_model=BOMResponse)
def create_bom(
    bom: BOMCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    try:
        service = BOMService(db)
        result = service.create_bom(bom, current_user)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/{material_id}/tree")
def get_bom_tree(
    material_id: int,
    db: Session = Depends(get_db)
):
    """Get complete BOM tree with recursive component resolution"""
    try:
        service = BOMService(db)
        tree = service.get_bom_tree_recursive(material_id)
        
        # Calculate total cost
        from app.services.cost_engine import CostEngine
        cost_engine = CostEngine(db)
        tree["totalCost"] = cost_engine.calculate_bom_cost(tree)
        
        return tree
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))