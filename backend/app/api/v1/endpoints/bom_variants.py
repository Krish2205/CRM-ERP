"""
API Endpoints for Creating BOMs with Characteristic Selections (Multi-Variant BOMs)
Routes: /api/v1/bom-variants/

This enables creating multiple BOMs for the same finished product (e.g., Canvas Bag)
with different characteristic combinations (Color, Size, etc.).

Features:
- Get characteristics for a material
- Create a BOMs with characteristic selections
- Get all BOM variants for a material
- Update BOM variant characteristics
- List BOMs grouped by finished product and characteristics
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from sqlalchemy.exc import IntegrityError
from typing import List, Optional, Dict
import json
from datetime import datetime

from app.db.session import get_db
from app.core.security import get_current_user
from app.models import (
    Material,
    BOMHeader,
    BOMComponent,
    BOMSelectionVariant,
    Characteristic,
    CharacteristicValue,
    ProductCharacteristic,
    CRMQuotationItem,
)
from app.schemas.bom import (
    BOMSelectionVariantCreate,
    BOMSelectionVariantUpdate,
    BOMSelectionVariantResponse,
    MaterialCharacteristicResponse,
    CharacteristicValueResponse,
    BOMVariantSummary,
    BOMComponentCreate,
    BOMHeaderCreate,
    BOMHeaderResponse,
)
from app.services.bom_service import BOMService

router = APIRouter(
    prefix="/bom-variants",
    tags=["BOM Variants & Characteristics"]
)


# ============ GET CHARACTERISTICS FOR A MATERIAL ============

@router.get("/{material_id}/characteristics", response_model=List[MaterialCharacteristicResponse])
def get_material_characteristics(
    material_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Get all characteristics for a material (finished product).
    Returns characteristics with their available values.
    
    Example: Canvas Bag material will return Color, Size, Pattern, etc. with their values.
    """
    # Verify material exists and is configurable
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    if not material.is_configurable:
        raise HTTPException(
            status_code=400,
            detail=f"Material '{material.name}' is not configurable. Set is_configurable=True to add characteristics."
        )
    
    # Get product characteristics
    product_chars = db.query(ProductCharacteristic).filter(
        ProductCharacteristic.product_id == material_id
    ).order_by(ProductCharacteristic.sequence).all()
    
    result = []
    for pc in product_chars:
        char = pc.characteristic
        
        # Get characteristic values
        values = db.query(CharacteristicValue).filter(
            CharacteristicValue.char_id == pc.char_id,
            CharacteristicValue.is_active == True
        ).order_by(CharacteristicValue.sort_order).all()
        
        char_response = MaterialCharacteristicResponse(
            id=pc.id,
            product_id=pc.product_id,
            char_id=pc.char_id,
            char_code=char.char_code,
            char_name=char.char_name,
            data_type=char.data_type,
            unit=char.unit,
            is_required=pc.is_required,
            is_mandatory=char.is_mandatory,
            allow_multiple_values=pc.allow_multiple_values,
            sequence=pc.sequence,
            values=[
                CharacteristicValueResponse(
                    id=v.id,
                    value_code=v.value_code,
                    value_description=v.value_description,
                    numeric_value=v.numeric_value,
                    is_default=v.is_default,
                    is_active=v.is_active
                )
                for v in values
            ]
        )
        result.append(char_response)
    
    return result


# ============ CREATE BOM WITH CHARACTERISTIC SELECTIONS ============

@router.post("/", response_model=BOMSelectionVariantResponse, status_code=201)
def create_bom_variant(
    variant_data: BOMSelectionVariantCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Create a new BOM for a finished product with characteristic selections.
    
    Example Request:
    {
        "material_id": 1,  # Canvas Bag
        "variant_name": "Red Large Canvas Bag",
        "variant_code": "CANVAS-BAG-RED-LARGE",  # Optional, auto-generated if not provided
        "selections": {
            "COLOR": "Red",
            "SIZE": "Large",
            "PATTERN": "Solid"
        },
        "bom_components": [
            {
                "component_id": 10,
                "sequence": 1,
                "quantity": 2.5,
                "uom": "KG"
            }
        ],
        "description": "Red colored canvas bag in large size with solid pattern",
        "notes": "Premium quality materials"
    }
    """
    # Verify material exists
    material = db.query(Material).filter(Material.id == variant_data.material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Finished product (Material) not found")
    
    if not material.is_configurable:
        raise HTTPException(
            status_code=400,
            detail=f"Material '{material.name}' is not marked as configurable"
        )
    
    # Verify all selections are valid characteristics for this material
    product_chars = db.query(ProductCharacteristic).filter(
        ProductCharacteristic.product_id == variant_data.material_id
    ).all()
    
    char_map = {pc.characteristic.char_code: pc for pc in product_chars}
    
    for char_code, value_code in variant_data.selections.items():
        if char_code not in char_map:
            raise HTTPException(
                status_code=400,
                detail=f"Characteristic '{char_code}' is not applicable to this material"
            )
        
        # Verify value exists for this characteristic
        pc = char_map[char_code]
        value_exists = db.query(CharacteristicValue).filter(
            and_(
                CharacteristicValue.char_id == pc.char_id,
                CharacteristicValue.value_code == value_code
            )
        ).first()
        
        if not value_exists:
            raise HTTPException(
                status_code=400,
                detail=f"Value '{value_code}' is not valid for characteristic '{char_code}'"
            )
    
    # Generate variant code if not provided
    variant_code = variant_data.variant_code
    if not variant_code:
        # Generate from material code and selections
        char_values = "-".join([
            f"{v[:3].upper()}" for v in variant_data.selections.values()
        ])
        variant_code = f"{material.code}-{char_values}".upper()[:100]
    
    # Create BOM Header first
    try:
        # Create BOM with material and components
        bom_number = f"BOM-{variant_data.material_id}-{datetime.now().strftime('%Y%m%d%H%M%S')}"
        
        bom_data = BOMHeaderCreate(
            bom_number=bom_number,
            revision="A",
            bom_name=variant_data.bom_name or variant_data.variant_name or f"{material.name} - {variant_code}",
            material_id=variant_data.material_id,
            bom_type="Manufacturing",
            status="Draft",
            output_qty=1.0,
            output_uom=material.base_uom,
            is_configurable=True,
            notes=variant_data.notes,
        )
        
        service = BOMService(db)
        bom = service.create_bom(bom_data, created_by=current_user)
        
        # Create BOM Selection Variant entry
        selection_variant = BOMSelectionVariant(
            bom_id=bom.id,
            material_id=variant_data.material_id,
            variant_code=variant_code,
            variant_name=variant_data.variant_name,
            selections=variant_data.selections,
            description=variant_data.description,
            is_active=True,
            created_by=current_user
        )
        db.add(selection_variant)
        db.commit()
        db.refresh(selection_variant)
        
        return BOMSelectionVariantResponse(
            id=selection_variant.id,
            bom_id=selection_variant.bom_id,
            material_id=selection_variant.material_id,
            variant_code=selection_variant.variant_code,
            variant_name=selection_variant.variant_name,
            selections=selection_variant.selections,
            description=selection_variant.description,
            is_active=selection_variant.is_active,
            material_code=material.code,
            material_name=material.name,
            bom_number=bom.bom_number,
            bom_revision=bom.revision,
            created_at=selection_variant.created_at,
            updated_at=selection_variant.updated_at,
            created_by=selection_variant.created_by
        )
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to create BOM variant: {str(e)}")


# ============ GET ALL BOM VARIANTS FOR A MATERIAL ============

@router.get("/{material_id}", response_model=BOMVariantSummary)
def get_material_bom_variants(
    material_id: int,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Get all BOM variants (different characteristic combinations) for a material.
    Returns the material, its characteristics, and all created variants.
    
    Example: For Canvas Bag, returns:
    - Characteristics: Color, Size, Pattern
    - Variants: Red-Large, Blue-Small, Green-Medium, etc.
    """
    # Get material
    material = db.query(Material).filter(Material.id == material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Get characteristics
    product_chars = db.query(ProductCharacteristic).filter(
        ProductCharacteristic.product_id == material_id
    ).order_by(ProductCharacteristic.sequence).all()
    
    characteristics = []
    for pc in product_chars:
        char = pc.characteristic
        values = db.query(CharacteristicValue).filter(
            and_(
                CharacteristicValue.char_id == pc.char_id,
                CharacteristicValue.is_active == True
            )
        ).order_by(CharacteristicValue.sort_order).all()
        
        char_response = MaterialCharacteristicResponse(
            id=pc.id,
            product_id=pc.product_id,
            char_id=pc.char_id,
            char_code=char.char_code,
            char_name=char.char_name,
            data_type=char.data_type,
            unit=char.unit,
            is_required=pc.is_required,
            is_mandatory=char.is_mandatory,
            allow_multiple_values=pc.allow_multiple_values,
            sequence=pc.sequence,
            values=[
                CharacteristicValueResponse(
                    id=v.id,
                    value_code=v.value_code,
                    value_description=v.value_description,
                    numeric_value=v.numeric_value,
                    is_default=v.is_default,
                    is_active=v.is_active
                )
                for v in values
            ]
        )
        characteristics.append(char_response)
    
    # Get all BOM variants for this material
    variants = db.query(BOMSelectionVariant).filter(
        BOMSelectionVariant.material_id == material_id
    ).order_by(BOMSelectionVariant.sequence).offset(skip).limit(limit).all()
    
    variant_responses = []
    for variant in variants:
        bom = variant.bom_header
        variant_responses.append(BOMSelectionVariantResponse(
            id=variant.id,
            bom_id=variant.bom_id,
            material_id=variant.material_id,
            variant_code=variant.variant_code,
            variant_name=variant.variant_name,
            selections=variant.selections,
            description=variant.description,
            is_active=variant.is_active,
            sequence=variant.sequence,
            material_code=material.code,
            material_name=material.name,
            bom_number=bom.bom_number if bom else None,
            bom_revision=bom.revision if bom else None,
            created_at=variant.created_at,
            updated_at=variant.updated_at,
            created_by=variant.created_by
        ))
    
    return BOMVariantSummary(
        material_id=material.id,
        material_code=material.code,
        material_name=material.name,
        is_configurable=material.is_configurable,
        characteristics=characteristics,
        variants=variant_responses,
        total_variants=len(variant_responses)
    )


# ============ GET SINGLE BOM VARIANT ============

@router.get("/variant/{variant_id}", response_model=BOMSelectionVariantResponse)
def get_bom_variant(
    variant_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get a specific BOM variant by ID"""
    variant = db.query(BOMSelectionVariant).filter(
        BOMSelectionVariant.id == variant_id
    ).first()
    
    if not variant:
        raise HTTPException(status_code=404, detail="BOM variant not found")
    
    material = variant.material
    bom = variant.bom_header
    
    return BOMSelectionVariantResponse(
        id=variant.id,
        bom_id=variant.bom_id,
        material_id=variant.material_id,
        variant_code=variant.variant_code,
        variant_name=variant.variant_name,
        selections=variant.selections,
        description=variant.description,
        is_active=variant.is_active,
        sequence=variant.sequence,
        material_code=material.code,
        material_name=material.name,
        bom_number=bom.bom_number if bom else None,
        bom_revision=bom.revision if bom else None,
        created_at=variant.created_at,
        updated_at=variant.updated_at,
        created_by=variant.created_by
    )


# ============ UPDATE BOM VARIANT ============

@router.put("/variant/{variant_id}", response_model=BOMSelectionVariantResponse)
def update_bom_variant(
    variant_id: int,
    update_data: BOMSelectionVariantUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Update a BOM variant's details (name, description, or characteristic selections).
    """
    variant = db.query(BOMSelectionVariant).filter(
        BOMSelectionVariant.id == variant_id
    ).first()
    
    if not variant:
        raise HTTPException(status_code=404, detail="BOM variant not found")
    
    # Update allowed fields
    update_fields = update_data.dict(exclude_unset=True)
    
    # If updating selections, validate them
    if "selections" in update_fields and update_fields["selections"]:
        material_id = variant.material_id
        product_chars = db.query(ProductCharacteristic).filter(
            ProductCharacteristic.product_id == material_id
        ).all()
        
        char_map = {pc.characteristic.char_code: pc for pc in product_chars}
        
        for char_code, value_code in update_fields["selections"].items():
            if char_code not in char_map:
                raise HTTPException(
                    status_code=400,
                    detail=f"Characteristic '{char_code}' is not applicable"
                )
            
            pc = char_map[char_code]
            value_exists = db.query(CharacteristicValue).filter(
                and_(
                    CharacteristicValue.char_id == pc.char_id,
                    CharacteristicValue.value_code == value_code
                )
            ).first()
            
            if not value_exists:
                raise HTTPException(
                    status_code=400,
                    detail=f"Value '{value_code}' is not valid for characteristic '{char_code}'"
                )
    
    # Update the variant
    for field, value in update_fields.items():
        setattr(variant, field, value)
    
    variant.updated_at = datetime.now()
    db.commit()
    db.refresh(variant)
    
    material = variant.material
    bom = variant.bom_header
    
    return BOMSelectionVariantResponse(
        id=variant.id,
        bom_id=variant.bom_id,
        material_id=variant.material_id,
        variant_code=variant.variant_code,
        variant_name=variant.variant_name,
        selections=variant.selections,
        description=variant.description,
        is_active=variant.is_active,
        sequence=variant.sequence,
        material_code=material.code,
        material_name=material.name,
        bom_number=bom.bom_number if bom else None,
        bom_revision=bom.revision if bom else None,
        created_at=variant.created_at,
        updated_at=variant.updated_at,
        created_by=variant.created_by
    )


# ============ DELETE BOM VARIANT ============

@router.delete("/variant/{variant_id}", status_code=204)
def delete_bom_variant(
    variant_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Delete a BOM variant (also deletes associated BOM)"""
    variant = db.query(BOMSelectionVariant).filter(
        BOMSelectionVariant.id == variant_id
    ).first()
    
    if not variant:
        raise HTTPException(status_code=404, detail="BOM variant not found")
    
    # Block delete when linked to quotations
    if variant.bom_id:
        linked_quotes = db.query(CRMQuotationItem).filter(
            CRMQuotationItem.bom_id == variant.bom_id,
            or_(CRMQuotationItem.bom_type == "standard", CRMQuotationItem.bom_type == None)
        ).count()
        if linked_quotes > 0:
            raise HTTPException(
                status_code=409,
                detail=f"Delete blocked: this BOM variant is linked to {linked_quotes} quotation item(s). Remove or reassign those links before deleting."
            )

    delete_bom = False
    bom = None

    if variant.bom_id:
        bom = db.query(BOMHeader).filter(BOMHeader.id == variant.bom_id).first()
        if bom:
            sibling_variants = db.query(BOMSelectionVariant).filter(
                BOMSelectionVariant.bom_id == variant.bom_id
            ).count()
            if sibling_variants > 1:
                raise HTTPException(
                    status_code=409,
                    detail="Delete blocked: this variant shares its BOM with other variants. Delete or separate those variants first."
                )
            delete_bom = True

    try:
        db.delete(variant)
        if delete_bom and bom is not None:
            db.delete(bom)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Delete blocked: this BOM variant is linked to other records. Remove or reassign dependencies before deleting."
        )


# ============ LIST ALL BOM VARIANTS (PAGINATED) ============

@router.get("/search/all", response_model=List[BOMSelectionVariantResponse])
def list_all_bom_variants(
    material_id: Optional[int] = Query(None),
    is_active: Optional[bool] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    List all BOM variants with optional filters.
    Useful for showing all created variants for a material or across all materials.
    """
    query = db.query(BOMSelectionVariant)
    
    if material_id:
        query = query.filter(BOMSelectionVariant.material_id == material_id)
    
    if is_active is not None:
        query = query.filter(BOMSelectionVariant.is_active == is_active)
    
    variants = query.order_by(
        BOMSelectionVariant.material_id,
        BOMSelectionVariant.sequence
    ).offset(skip).limit(limit).all()
    
    results = []
    for variant in variants:
        material = variant.material
        bom = variant.bom_header
        
        results.append(BOMSelectionVariantResponse(
            id=variant.id,
            bom_id=variant.bom_id,
            material_id=variant.material_id,
            variant_code=variant.variant_code,
            variant_name=variant.variant_name,
            selections=variant.selections,
            description=variant.description,
            is_active=variant.is_active,
            sequence=variant.sequence,
            material_code=material.code if material else None,
            material_name=material.name if material else None,
            bom_number=bom.bom_number if bom else None,
            bom_revision=bom.revision if bom else None,
            created_at=variant.created_at,
            updated_at=variant.updated_at,
            created_by=variant.created_by
        ))
    
    return results
