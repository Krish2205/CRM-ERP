from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.db.session import get_db
from app.core.security import get_current_user
from app.services.bom_item_service import BOMItemService
from app.models import CRMQuotationItem, BOMItem
from app.models.bom_item import BOMItemAlternate, BOMItemSubstitute
from app.schemas.bom_item import (
    BOMSimpleCreate, BOMSimpleUpdate, BOMSimpleResponse, BOMSimpleDetailResponse,
    BOMItemAssemblyCreate, BOMItemComponentCreate, BOMItemUpdate,
    BOMItemResponse
)

router = APIRouter(prefix="/bom-items", tags=["BOM Items - Hierarchical"])


# ==================== BOM OPERATIONS ====================

@router.post("/", response_model=BOMSimpleResponse, status_code=201)
def create_bom(
    bom_data: BOMSimpleCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Create a new BOM for a Finished Good"""
    service = BOMItemService(db)
    bom = service.create_bom(bom_data, created_by=current_user)
    return bom


@router.get("/", response_model=List[BOMSimpleResponse])
def list_boms(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """List all active BOMs"""
    service = BOMItemService(db)
    boms = service.list_boms(skip=skip, limit=limit)
    return boms


@router.get("/{bom_id}", response_model=BOMSimpleDetailResponse)
def get_bom_detail(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get BOM with full tree structure"""
    service = BOMItemService(db)
    bom_tree = service.get_bom_tree(bom_id)
    if not bom_tree:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    # Convert tree format to response format
    return {
        **bom_tree["bom"],
        "is_active": True,
        "items": bom_tree["items"]
    }


@router.get("/finished-good/{fg_id}", response_model=List[BOMSimpleResponse])
def get_boms_for_finished_good(
    fg_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Get all BOMs for a specific Finished Good"""
    service = BOMItemService(db)
    boms = service.get_boms_for_finished_good(fg_id)
    return boms


@router.put("/{bom_id}", response_model=BOMSimpleResponse)
def update_bom(
    bom_id: int,
    bom_data: BOMSimpleUpdate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update BOM metadata"""
    service = BOMItemService(db)
    bom = service.update_bom(bom_id, bom_data)
    return bom


@router.delete("/{bom_id}", status_code=204)
def delete_bom(
    bom_id: int,
    permanent: bool = False,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Delete a BOM (soft or permanent)"""
    service = BOMItemService(db)
    bom = service.get_bom(bom_id)
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")

    linked_quotes = db.query(CRMQuotationItem).filter(
        CRMQuotationItem.bom_id == bom_id,
        CRMQuotationItem.bom_type == "hierarchical"
    ).count()
    if linked_quotes > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Delete blocked: this hierarchical BOM is linked to {linked_quotes} quotation item(s). Remove or reassign those links before deleting."
        )

    service.delete_bom(bom_id, permanent=permanent)
    return None


# ==================== ITEM OPERATIONS ====================

@router.post("/{bom_id}/assemblies", response_model=BOMItemResponse, status_code=201)
def add_assembly(
    bom_id: int,
    item_data: BOMItemAssemblyCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Add an assembly to a BOM"""
    service = BOMItemService(db)
    item = service.add_assembly(bom_id, item_data)
    return item


@router.post("/{bom_id}/components", response_model=BOMItemResponse, status_code=201)
def add_component(
    bom_id: int,
    item_data: BOMItemComponentCreate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Add a component to a BOM"""
    service = BOMItemService(db)
    item = service.add_component(bom_id, item_data)
    return item


@router.put("/items/{item_id}", response_model=BOMItemResponse)
def update_item(
    item_id: int,
    item_data: BOMItemUpdate,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Update a BOM item"""
    service = BOMItemService(db)
    item = service.update_item(item_id, item_data)
    return item


@router.delete("/items/{item_id}", status_code=204)
def delete_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: int = Depends(get_current_user)
):
    """Delete a BOM item (and all children)"""
    item = db.query(BOMItem).filter(BOMItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    links = []
    child_count = db.query(BOMItem).filter(BOMItem.parent_id == item_id).count()
    if child_count > 0:
        links.append(f"{child_count} child item(s)")

    alternate_count = db.query(BOMItemAlternate).filter(BOMItemAlternate.item_id == item_id).count()
    if alternate_count > 0:
        links.append(f"{alternate_count} alternate option(s)")

    substitute_count = db.query(BOMItemSubstitute).filter(BOMItemSubstitute.item_id == item_id).count()
    if substitute_count > 0:
        links.append(f"{substitute_count} substitute option(s)")

    if links:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Delete blocked: this BOM item is linked to {', '.join(links)}. "
                "Remove those dependencies before deleting."
            ),
        )

    service = BOMItemService(db)
    service.delete_item(item_id)
    return None
