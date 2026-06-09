"""
API endpoints for managing global Characteristics and Characteristic Classes
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_

from app.db.session import get_db
from app.models.characteristics_v2 import (
    GlobalCharacteristic,
    GlobalCharacteristicValue,
    CharacteristicClass,
    CharacteristicClassItem,
    CharacteristicDependencyRule
)
from app.models.material import Material, MaterialCharacteristicValue
from app.models.bom_item import BOMItem
from app.schemas.characteristics_v2 import (
    CharacteristicCreate,
    CharacteristicUpdate,
    CharacteristicResponse,
    CharacteristicValueCreate,
    CharacteristicValueResponse,
    CharacteristicClassCreate,
    CharacteristicClassUpdate,
    CharacteristicClassResponse,
    CharacteristicClassDetailResponse,
    CharacteristicClassItemUpdate,
    CharacteristicDependencyRuleCreate,
    CharacteristicDependencyRuleUpdate,
    CharacteristicDependencyRuleResponse
)

router = APIRouter(prefix="/config", tags=["Characteristics Management"])

CRM_PICKLISTS = {
    "campaign-owner": {
        "code": "CRM_CAMPAIGN_OWNER",
        "name": "CRM Campaign Owner",
        "description": "Selectable campaign owners for CRM campaigns",
        "sequence": 900,
        "default_values": [],
    },
    "campaign-type": {
        "code": "CRM_CAMPAIGN_TYPE",
        "name": "CRM Campaign Type",
        "description": "Selectable campaign types for CRM campaigns",
        "sequence": 901,
        "default_values": [
            "Email",
            "Social",
            "Event",
            "Content",
            "PPC",
            "SEO",
        ],
    },
}


class CRMPicklistValuePayload(BaseModel):
    value: str
    description: Optional[str] = None
    sequence: int = 0
    is_active: bool = True


def _get_crm_picklist(field: str, db: Session) -> GlobalCharacteristic:
    config = CRM_PICKLISTS.get(field)
    if not config:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="CRM picklist not found")

    characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.code == config["code"]
    ).first()
    if not characteristic:
        characteristic = GlobalCharacteristic(
            name=config["name"],
            code=config["code"],
            description=config["description"],
            data_type="STRING",
            is_required=False,
            is_active=True,
            sequence=config["sequence"],
        )
        db.add(characteristic)
        db.flush()

    existing_values = {
        str(row.value).strip().lower()
        for row in db.query(GlobalCharacteristicValue).filter(
            GlobalCharacteristicValue.characteristic_id == characteristic.id
        ).all()
    }
    for index, default_value in enumerate(config["default_values"], start=1):
        if default_value.lower() not in existing_values:
            db.add(GlobalCharacteristicValue(
                characteristic_id=characteristic.id,
                value=default_value,
                sequence=index,
                is_active=True,
            ))

    db.commit()
    db.refresh(characteristic)
    return characteristic


def _serialize_crm_picklist(field: str, db: Session):
    characteristic = _get_crm_picklist(field, db)
    values = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.characteristic_id == characteristic.id
    ).order_by(GlobalCharacteristicValue.sequence, GlobalCharacteristicValue.value).all()

    return {
        "id": characteristic.id,
        "field": field,
        "name": characteristic.name,
        "code": characteristic.code,
        "values": [
            {
                "id": value.id,
                "value": value.value,
                "description": value.description,
                "sequence": value.sequence,
                "is_active": value.is_active,
            }
            for value in values
        ],
    }


def _build_linked_delete_message(entity_label: str, links: List[str]) -> str:
    return (
        f"Delete blocked: this {entity_label} is linked to {', '.join(links)}. "
        "Remove or reassign those dependencies before deleting."
    )


# ============= CRM PICKLISTS =============

@router.get("/crm-picklists")
def list_crm_picklists(db: Session = Depends(get_db)):
    return {
        "campaignOwners": _serialize_crm_picklist("campaign-owner", db)["values"],
        "campaignTypes": _serialize_crm_picklist("campaign-type", db)["values"],
    }


@router.get("/crm-picklists/{field}")
def get_crm_picklist(field: str, db: Session = Depends(get_db)):
    return _serialize_crm_picklist(field, db)


@router.post("/crm-picklists/{field}/values", status_code=status.HTTP_201_CREATED)
def add_crm_picklist_value(
    field: str,
    payload: CRMPicklistValuePayload,
    db: Session = Depends(get_db),
):
    clean_value = payload.value.strip()
    if not clean_value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Value is required")

    characteristic = _get_crm_picklist(field, db)
    existing = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.characteristic_id == characteristic.id,
        GlobalCharacteristicValue.value.ilike(clean_value),
    ).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Value already exists")

    db_value = GlobalCharacteristicValue(
        characteristic_id=characteristic.id,
        value=clean_value,
        description=payload.description,
        sequence=payload.sequence,
        is_active=payload.is_active,
    )
    db.add(db_value)
    db.commit()
    db.refresh(db_value)
    return _serialize_crm_picklist(field, db)


@router.put("/crm-picklists/{field}/values/{value_id}")
def update_crm_picklist_value(
    field: str,
    value_id: int,
    payload: CRMPicklistValuePayload,
    db: Session = Depends(get_db),
):
    clean_value = payload.value.strip()
    if not clean_value:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Value is required")

    characteristic = _get_crm_picklist(field, db)
    db_value = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.id == value_id,
        GlobalCharacteristicValue.characteristic_id == characteristic.id,
    ).first()
    if not db_value:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Value not found")

    duplicate = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.characteristic_id == characteristic.id,
        GlobalCharacteristicValue.id != value_id,
        GlobalCharacteristicValue.value.ilike(clean_value),
    ).first()
    if duplicate:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Value already exists")

    db_value.value = clean_value
    db_value.description = payload.description
    db_value.sequence = payload.sequence
    db_value.is_active = payload.is_active
    db.commit()
    return _serialize_crm_picklist(field, db)


@router.delete("/crm-picklists/{field}/values/{value_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_crm_picklist_value(
    field: str,
    value_id: int,
    db: Session = Depends(get_db),
):
    characteristic = _get_crm_picklist(field, db)
    db_value = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.id == value_id,
        GlobalCharacteristicValue.characteristic_id == characteristic.id,
    ).first()
    if not db_value:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Value not found")

    db.delete(db_value)
    db.commit()


# ============= CHARACTERISTICS CRUD =============

@router.post("/characteristics", response_model=CharacteristicResponse, status_code=status.HTTP_201_CREATED)
def create_characteristic(
    characteristic: CharacteristicCreate,
    db: Session = Depends(get_db)
):
    """Create a new characteristic"""
    # Check if characteristic with same code already exists
    existing = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.code == characteristic.code
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Characteristic with code '{characteristic.code}' already exists"
        )
    
    db_characteristic = GlobalCharacteristic(**characteristic.dict())
    db.add(db_characteristic)
    db.commit()
    db.refresh(db_characteristic)
    return db_characteristic


@router.get("/characteristics", response_model=List[CharacteristicResponse])
def list_characteristics(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """List all characteristics with pagination"""
    query = db.query(GlobalCharacteristic)
    
    if is_active is not None:
        query = query.filter(GlobalCharacteristic.is_active == is_active)
    
    return query.order_by(GlobalCharacteristic.sequence).offset(skip).limit(limit).all()


@router.get("/characteristics/{characteristic_id}", response_model=CharacteristicResponse)
def get_characteristic(
    characteristic_id: int,
    db: Session = Depends(get_db)
):
    """Get a specific characteristic by ID"""
    characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == characteristic_id
    ).first()
    
    if not characteristic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Characteristic with ID {characteristic_id} not found"
        )
    return characteristic


@router.get("/characteristics/available-for-class/{class_id}", response_model=List[CharacteristicResponse])
def get_available_characteristics_for_class(
    class_id: int,
    db: Session = Depends(get_db)
):
    """Get characteristics not yet added to a class"""
    # Verify class exists
    char_class = db.query(CharacteristicClass).filter(CharacteristicClass.id == class_id).first()
    if not char_class:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class with ID {class_id} not found"
        )
    
    # Get IDs of characteristics already in this class
    used_char_ids = db.query(CharacteristicClassItem.characteristic_id).filter(
        CharacteristicClassItem.class_id == class_id
    ).all()
    used_ids = [item[0] for item in used_char_ids]
    
    # Get characteristics not in used_ids
    available = db.query(GlobalCharacteristic).filter(
        ~GlobalCharacteristic.id.in_(used_ids),
        GlobalCharacteristic.is_active == True
    ).order_by(GlobalCharacteristic.sequence).all()
    
    return available


@router.put("/characteristics/{characteristic_id}", response_model=CharacteristicResponse)
def update_characteristic(
    characteristic_id: int,
    characteristic: CharacteristicUpdate,
    db: Session = Depends(get_db)
):
    """Update an existing characteristic"""
    db_characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == characteristic_id
    ).first()
    
    if not db_characteristic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Characteristic with ID {characteristic_id} not found"
        )
    
    # Check if new code already exists (if being changed)
    if characteristic.code != db_characteristic.code:
        existing = db.query(GlobalCharacteristic).filter(
            GlobalCharacteristic.code == characteristic.code
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Characteristic with code '{characteristic.code}' already exists"
            )
    
    update_data = characteristic.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_characteristic, key, value)
    
    db.commit()
    db.refresh(db_characteristic)
    return db_characteristic


@router.delete("/characteristics/{characteristic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_characteristic(
    characteristic_id: int,
    db: Session = Depends(get_db)
):
    """Delete a characteristic and its associated values"""
    db_characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == characteristic_id
    ).first()
    
    if not db_characteristic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Characteristic with ID {characteristic_id} not found"
        )

    links: List[str] = []
    value_count = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.characteristic_id == characteristic_id
    ).count()
    if value_count > 0:
        links.append(f"{value_count} characteristic value(s)")

    class_item_count = db.query(CharacteristicClassItem).filter(
        CharacteristicClassItem.characteristic_id == characteristic_id
    ).count()
    if class_item_count > 0:
        links.append(f"{class_item_count} class mapping(s)")

    dependency_rule_count = db.query(CharacteristicDependencyRule).filter(
        or_(
            CharacteristicDependencyRule.source_characteristic_id == characteristic_id,
            CharacteristicDependencyRule.target_characteristic_id == characteristic_id,
        )
    ).count()
    if dependency_rule_count > 0:
        links.append(f"{dependency_rule_count} dependency rule(s)")

    material_assignment_count = db.query(MaterialCharacteristicValue).filter(
        MaterialCharacteristicValue.characteristic_id == characteristic_id
    ).count()
    if material_assignment_count > 0:
        links.append(f"{material_assignment_count} material assignment(s)")

    bom_item_count = db.query(BOMItem).filter(
        BOMItem.characteristic_id == characteristic_id
    ).count()
    if bom_item_count > 0:
        links.append(f"{bom_item_count} BOM item rule(s)")

    if links:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_build_linked_delete_message("characteristic", links),
        )

    db.delete(db_characteristic)
    db.commit()


# ============= CHARACTERISTIC VALUES CRUD =============

@router.post("/characteristics/{characteristic_id}/values", response_model=CharacteristicValueResponse, status_code=status.HTTP_201_CREATED)
def add_characteristic_value(
    characteristic_id: int,
    value: CharacteristicValueCreate,
    db: Session = Depends(get_db)
):
    """Add a value to a characteristic"""
    # Verify characteristic exists
    characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == characteristic_id
    ).first()
    if not characteristic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Characteristic with ID {characteristic_id} not found"
        )
    
    db_value = GlobalCharacteristicValue(
        characteristic_id=characteristic_id,
        **value.dict()
    )
    db.add(db_value)
    db.commit()
    db.refresh(db_value)
    return db_value


@router.get("/characteristics/{characteristic_id}/values", response_model=List[CharacteristicValueResponse])
def get_characteristic_values(
    characteristic_id: int,
    db: Session = Depends(get_db)
):
    """Get all values for a characteristic"""
    characteristic = db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == characteristic_id
    ).first()
    if not characteristic:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Characteristic with ID {characteristic_id} not found"
        )
    
    return db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.characteristic_id == characteristic_id
    ).order_by(GlobalCharacteristicValue.sequence).all()


@router.put("/values/{value_id}", response_model=CharacteristicValueResponse)
def update_characteristic_value(
    value_id: int,
    value: CharacteristicValueCreate,
    db: Session = Depends(get_db)
):
    """Update a characteristic value"""
    db_value = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.id == value_id
    ).first()
    
    if not db_value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Value with ID {value_id} not found"
        )
    
    update_data = value.dict(exclude_unset=True)
    for key, val in update_data.items():
        setattr(db_value, key, val)
    
    db.commit()
    db.refresh(db_value)
    return db_value


@router.delete("/values/{value_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_characteristic_value(
    value_id: int,
    db: Session = Depends(get_db)
):
    """Delete a characteristic value"""
    db_value = db.query(GlobalCharacteristicValue).filter(
        GlobalCharacteristicValue.id == value_id
    ).first()
    
    if not db_value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Value with ID {value_id} not found"
        )

    material_assignment_count = db.query(MaterialCharacteristicValue).filter(
        MaterialCharacteristicValue.value_id == value_id
    ).count()
    if material_assignment_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_build_linked_delete_message(
                "characteristic value",
                [f"{material_assignment_count} material assignment(s)"],
            ),
        )

    db.delete(db_value)
    db.commit()


# ============= CHARACTERISTIC CLASSES CRUD =============

@router.post("/characteristic-classes", response_model=CharacteristicClassResponse, status_code=status.HTTP_201_CREATED)
def create_characteristic_class(
    char_class: CharacteristicClassCreate,
    db: Session = Depends(get_db)
):
    """Create a new characteristic class"""
    try:
        # Check if class with same code already exists
        existing = db.query(CharacteristicClass).filter(
            CharacteristicClass.code == char_class.code
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Class with code '{char_class.code}' already exists"
            )
        
        # Create the class without characteristics field
        class_data = char_class.dict(exclude={"characteristics"})
        db_class = CharacteristicClass(**class_data)
        db.add(db_class)
        db.commit()
        db.refresh(db_class)
        return db_class
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error creating characteristic class: {str(e)}"
        )


@router.get("/characteristic-classes", response_model=List[CharacteristicClassResponse])
def list_characteristic_classes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """List all characteristic classes with their characteristics"""
    query = db.query(CharacteristicClass)
    
    if is_active is not None:
        query = query.filter(CharacteristicClass.is_active == is_active)
    
    classes = query.order_by(CharacteristicClass.sequence).offset(skip).limit(limit).all()
    
    # Ensure relationships are loaded
    for char_class in classes:
        # Force load the relationship
        _ = char_class.class_items
        _ = char_class.dependency_rules
    
    return classes


@router.get("/characteristic-classes/{class_id}", response_model=CharacteristicClassDetailResponse)
def get_characteristic_class(
    class_id: int,
    db: Session = Depends(get_db)
):
    """Get a specific characteristic class with its characteristics"""
    char_class = db.query(CharacteristicClass).filter(
        CharacteristicClass.id == class_id
    ).first()
    
    if not char_class:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class with ID {class_id} not found"
        )
    _ = char_class.class_items
    _ = char_class.dependency_rules
    return char_class


@router.put("/characteristic-classes/{class_id}", response_model=CharacteristicClassResponse)
def update_characteristic_class(
    class_id: int,
    char_class: CharacteristicClassUpdate,
    db: Session = Depends(get_db)
):
    """Update a characteristic class"""
    db_class = db.query(CharacteristicClass).filter(
        CharacteristicClass.id == class_id
    ).first()
    
    if not db_class:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class with ID {class_id} not found"
        )
    
    # Check if new code already exists (if being changed)
    if char_class.code != db_class.code:
        existing = db.query(CharacteristicClass).filter(
            CharacteristicClass.code == char_class.code
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Class with code '{char_class.code}' already exists"
            )
    
    update_data = char_class.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_class, key, value)
    
    db.commit()
    db.refresh(db_class)
    return db_class


@router.delete("/characteristic-classes/{class_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_characteristic_class(
    class_id: int,
    db: Session = Depends(get_db)
):
    """Delete a characteristic class and its associations"""
    db_class = db.query(CharacteristicClass).filter(
        CharacteristicClass.id == class_id
    ).first()
    
    if not db_class:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class with ID {class_id} not found"
        )

    links: List[str] = []

    class_item_count = db.query(CharacteristicClassItem).filter(
        CharacteristicClassItem.class_id == class_id
    ).count()
    if class_item_count > 0:
        links.append(f"{class_item_count} characteristic mapping(s)")

    dependency_rule_count = db.query(CharacteristicDependencyRule).filter(
        CharacteristicDependencyRule.class_id == class_id
    ).count()
    if dependency_rule_count > 0:
        links.append(f"{dependency_rule_count} dependency rule(s)")

    linked_materials = db.query(Material).filter(
        Material.characteristic_class_id == class_id
    ).count()
    if linked_materials > 0:
        links.append(f"{linked_materials} material record(s)")

    if links:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_build_linked_delete_message("characteristic class", links),
        )

    db.delete(db_class)
    db.commit()


# ============= CHARACTERISTIC CLASS ITEMS (Link characteristics to classes) =============

@router.post("/characteristic-classes/{class_id}/characteristics/{characteristic_id}", response_model=dict, status_code=status.HTTP_201_CREATED)
def add_characteristic_to_class(
    class_id: int,
    characteristic_id: int,
    is_required: bool = False,
    sequence: int = 0,
    db: Session = Depends(get_db)
):
    """Add a characteristic to a class"""
    try:
        # Verify both exist
        char_class = db.query(CharacteristicClass).filter(CharacteristicClass.id == class_id).first()
        characteristic = db.query(GlobalCharacteristic).filter(GlobalCharacteristic.id == characteristic_id).first()
        
        if not char_class:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Class with ID {class_id} not found"
            )
        if not characteristic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Characteristic with ID {characteristic_id} not found"
            )
        
        # Check if association already exists
        existing = db.query(CharacteristicClassItem).filter(
            and_(
                CharacteristicClassItem.class_id == class_id,
                CharacteristicClassItem.characteristic_id == characteristic_id
            )
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This characteristic is already in this class"
            )
        
        db_item = CharacteristicClassItem(
            class_id=class_id,
            characteristic_id=characteristic_id,
            is_required=is_required,
            sequence=sequence
        )
        db.add(db_item)
        db.commit()
        db.refresh(db_item)
        
        return {
            "id": db_item.id,
            "class_id": db_item.class_id,
            "characteristic_id": db_item.characteristic_id,
            "is_required": db_item.is_required,
            "sequence": db_item.sequence
        }
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error adding characteristic to class: {str(e)}"
        )


@router.delete("/characteristic-classes/{class_id}/characteristics/{characteristic_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_characteristic_from_class(
    class_id: int,
    characteristic_id: int,
    db: Session = Depends(get_db)
):
    """Remove a characteristic from a class"""
    db_item = db.query(CharacteristicClassItem).filter(
        and_(
            CharacteristicClassItem.class_id == class_id,
            CharacteristicClassItem.characteristic_id == characteristic_id
        )
    ).first()
    
    if not db_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Association not found"
        )

    links: List[str] = []
    dependency_rule_count = db.query(CharacteristicDependencyRule).filter(
        CharacteristicDependencyRule.class_id == class_id,
        or_(
            CharacteristicDependencyRule.source_characteristic_id == characteristic_id,
            CharacteristicDependencyRule.target_characteristic_id == characteristic_id,
        ),
    ).count()
    if dependency_rule_count > 0:
        links.append(f"{dependency_rule_count} dependency rule(s)")

    class_material_assignments = db.query(MaterialCharacteristicValue).join(
        Material, Material.id == MaterialCharacteristicValue.material_id
    ).filter(
        Material.characteristic_class_id == class_id,
        MaterialCharacteristicValue.characteristic_id == characteristic_id,
    ).count()
    if class_material_assignments > 0:
        links.append(f"{class_material_assignments} material assignment(s)")

    if links:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_build_linked_delete_message("class-characteristic mapping", links),
        )

    db.delete(db_item)
    db.commit()


@router.put("/characteristic-classes/{class_id}/characteristics/{characteristic_id}", response_model=dict)
def update_characteristic_in_class(
    class_id: int,
    characteristic_id: int,
    payload: CharacteristicClassItemUpdate,
    db: Session = Depends(get_db)
):
    """Update class-level characteristic settings (required/optional, sequence)."""
    db_item = db.query(CharacteristicClassItem).filter(
        and_(
            CharacteristicClassItem.class_id == class_id,
            CharacteristicClassItem.characteristic_id == characteristic_id
        )
    ).first()

    if not db_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Association not found"
        )

    update_data = payload.dict(exclude_unset=True)
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update"
        )

    for key, value in update_data.items():
        setattr(db_item, key, value)

    db.commit()
    db.refresh(db_item)

    return {
        "id": db_item.id,
        "class_id": db_item.class_id,
        "characteristic_id": db_item.characteristic_id,
        "is_required": db_item.is_required,
        "sequence": db_item.sequence
    }


def _validate_dependency_rule_payload(
    class_id: int,
    payload,
    db: Session
):
    class_item_ids = {
        row.characteristic_id
        for row in db.query(CharacteristicClassItem).filter(CharacteristicClassItem.class_id == class_id).all()
    }

    if payload.source_characteristic_id not in class_item_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Source characteristic must be part of the selected class"
        )
    if payload.target_characteristic_id not in class_item_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Target characteristic must be part of the selected class"
        )

    if payload.rule_type == "VALUE_FILTER":
        if not payload.allowed_values:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="allowed_values is required for VALUE_FILTER rules"
            )
    elif payload.rule_type == "NUMERIC_CONSTRAINT":
        if not payload.numeric_operator or payload.numeric_value is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="numeric_operator and numeric_value are required for NUMERIC_CONSTRAINT rules"
            )
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported rule_type '{payload.rule_type}'"
        )


# ============= DEPENDENCY RULES (Class-level) =============

@router.get(
    "/characteristic-classes/{class_id}/dependency-rules",
    response_model=List[CharacteristicDependencyRuleResponse]
)
def list_dependency_rules(
    class_id: int,
    db: Session = Depends(get_db)
):
    char_class = db.query(CharacteristicClass).filter(CharacteristicClass.id == class_id).first()
    if not char_class:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Class with ID {class_id} not found")

    return db.query(CharacteristicDependencyRule).filter(
        CharacteristicDependencyRule.class_id == class_id
    ).order_by(CharacteristicDependencyRule.sequence, CharacteristicDependencyRule.id).all()


@router.post(
    "/characteristic-classes/{class_id}/dependency-rules",
    response_model=CharacteristicDependencyRuleResponse,
    status_code=status.HTTP_201_CREATED
)
def create_dependency_rule(
    class_id: int,
    rule: CharacteristicDependencyRuleCreate,
    db: Session = Depends(get_db)
):
    char_class = db.query(CharacteristicClass).filter(CharacteristicClass.id == class_id).first()
    if not char_class:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Class with ID {class_id} not found")

    _validate_dependency_rule_payload(class_id, rule, db)

    db_rule = CharacteristicDependencyRule(class_id=class_id, **rule.dict())
    db.add(db_rule)
    db.commit()
    db.refresh(db_rule)
    return db_rule


@router.put(
    "/characteristic-classes/{class_id}/dependency-rules/{rule_id}",
    response_model=CharacteristicDependencyRuleResponse
)
def update_dependency_rule(
    class_id: int,
    rule_id: int,
    rule: CharacteristicDependencyRuleUpdate,
    db: Session = Depends(get_db)
):
    db_rule = db.query(CharacteristicDependencyRule).filter(
        CharacteristicDependencyRule.id == rule_id,
        CharacteristicDependencyRule.class_id == class_id
    ).first()
    if not db_rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dependency rule not found")

    update_data = rule.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_rule, key, value)

    class _RuleProxy:
        pass
    proxy = _RuleProxy()
    proxy.source_characteristic_id = db_rule.source_characteristic_id
    proxy.target_characteristic_id = db_rule.target_characteristic_id
    proxy.rule_type = db_rule.rule_type
    proxy.allowed_values = db_rule.allowed_values
    proxy.numeric_operator = db_rule.numeric_operator
    proxy.numeric_value = db_rule.numeric_value
    _validate_dependency_rule_payload(class_id, proxy, db)

    db.commit()
    db.refresh(db_rule)
    return db_rule


@router.delete("/characteristic-classes/{class_id}/dependency-rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dependency_rule(
    class_id: int,
    rule_id: int,
    db: Session = Depends(get_db)
):
    db_rule = db.query(CharacteristicDependencyRule).filter(
        CharacteristicDependencyRule.id == rule_id,
        CharacteristicDependencyRule.class_id == class_id
    ).first()
    if not db_rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dependency rule not found")

    db.delete(db_rule)
    db.commit()


@router.get("/characteristic-classes/{class_id}/characteristics", response_model=List[CharacteristicResponse])
def get_class_characteristics(
    class_id: int,
    db: Session = Depends(get_db)
):
    """Get all characteristics in a class, ordered by sequence"""
    char_class = db.query(CharacteristicClass).filter(CharacteristicClass.id == class_id).first()
    if not char_class:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Class with ID {class_id} not found"
        )
    
    class_items = db.query(CharacteristicClassItem).filter(
        CharacteristicClassItem.class_id == class_id
    ).order_by(CharacteristicClassItem.sequence).all()
    
    characteristics = [db.query(GlobalCharacteristic).filter(
        GlobalCharacteristic.id == item.characteristic_id
    ).first() for item in class_items]
    
    return [c for c in characteristics if c is not None]
