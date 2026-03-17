"""
API endpoints for BOM Characteristics and Versions with Revision History
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime

from app.db.session import get_db
from app.core.security import get_current_user
from app.models import User, BOMHeader, Material
from app.models.bom_characteristics import (
    BOMCharacteristic,
    BOMCharacteristicValue,
    BOMVersion,
    BOMVersionRevision,
    BOMVersionComponent
)
from app.schemas.bom_characteristics import (
    BOMCharacteristicCreate,
    BOMCharacteristicResponse,
    BOMCharacteristicValueCreate,
    BOMCharacteristicValueResponse,
    BOMVersionCreate,
    BOMVersionUpdate,
    BOMVersionResponse,
    BOMVersionDetailResponse,
    BOMVersionRevisionCreate,
    BOMVersionRevisionResponse,
    BOMVersionComponentCreate,
    BOMVersionComponentResponse
)

router = APIRouter(
    prefix="/bom-versions",
    tags=["BOM Versions & Characteristics"]
)


# ============ BOM Characteristics Endpoints ============

@router.post("/{bom_id}/characteristics", response_model=BOMCharacteristicResponse)
def create_bom_characteristic(
    bom_id: int,
    characteristic: BOMCharacteristicCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new characteristic for a BOM"""
    # Verify BOM exists
    bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    # Create characteristic
    db_characteristic = BOMCharacteristic(
        bom_id=bom_id,
        characteristic_name=characteristic.characteristic_name,
        characteristic_code=characteristic.characteristic_code,
        data_type=characteristic.data_type,
        unit=characteristic.unit,
        is_required=characteristic.is_required,
        description=characteristic.description,
        sequence=characteristic.sequence,
        created_by=current_user.id
    )
    db.add(db_characteristic)
    db.flush()
    
    # Add characteristic values
    for value in characteristic.values or []:
        db_value = BOMCharacteristicValue(
            characteristic_id=db_characteristic.id,
            value_code=value.value_code,
            value_description=value.value_description,
            sequence=value.sequence,
            is_active=value.is_active
        )
        db.add(db_value)
    
    db.commit()
    db.refresh(db_characteristic)
    return db_characteristic


@router.get("/{bom_id}/characteristics", response_model=List[BOMCharacteristicResponse])
def get_bom_characteristics(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all characteristics for a BOM"""
    characteristics = db.query(BOMCharacteristic).filter(
        BOMCharacteristic.bom_id == bom_id
    ).order_by(BOMCharacteristic.sequence).all()
    
    return characteristics


@router.post("/{bom_id}/characteristics/{char_id}/values", response_model=BOMCharacteristicValueResponse)
def add_characteristic_value(
    bom_id: int,
    char_id: int,
    value: BOMCharacteristicValueCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Add a value to a characteristic"""
    characteristic = db.query(BOMCharacteristic).filter(
        BOMCharacteristic.id == char_id,
        BOMCharacteristic.bom_id == bom_id
    ).first()
    
    if not characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    db_value = BOMCharacteristicValue(
        characteristic_id=char_id,
        value_code=value.value_code,
        value_description=value.value_description,
        sequence=value.sequence,
        is_active=value.is_active
    )
    db.add(db_value)
    db.commit()
    db.refresh(db_value)
    return db_value


@router.get("/{bom_id}/characteristics/{char_id}/values", response_model=List[BOMCharacteristicValueResponse])
def get_characteristic_values(
    bom_id: int,
    char_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all values for a characteristic"""
    characteristic = db.query(BOMCharacteristic).filter(
        BOMCharacteristic.id == char_id,
        BOMCharacteristic.bom_id == bom_id
    ).first()
    
    if not characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    values = db.query(BOMCharacteristicValue).filter(
        BOMCharacteristicValue.characteristic_id == char_id,
        BOMCharacteristicValue.is_active == True
    ).order_by(BOMCharacteristicValue.sequence).all()
    
    return values


# ============ BOM Version Endpoints ============

@router.post("/{bom_id}/versions", response_model=BOMVersionResponse)
def create_bom_version(
    bom_id: int,
    version: BOMVersionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new BOM version with characteristics"""
    # Verify BOM exists
    bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    # Create version
    db_version = BOMVersion(
        bom_id=bom_id,
        version_number=version.version_number,
        version_name=version.version_name,
        characteristic_selections=version.characteristic_selections or {},
        status=version.status,
        description=version.description,
        effective_from=version.effective_from,
        effective_to=version.effective_to,
        created_by=current_user.id
    )
    db.add(db_version)
    db.flush()
    
    # Create initial revision
    revision_letter = chr(65 + 0)  # A
    db_revision = BOMVersionRevision(
        bom_version_id=db_version.id,
        revision_number=1,
        revision_letter=revision_letter,
        change_description=f"Version {version.version_number} created",
        change_type="CREATED",
        current_selections=version.characteristic_selections or {},
        created_by=current_user.id
    )
    db.add(db_revision)
    db.commit()
    db.refresh(db_version)
    return db_version


@router.get("/{bom_id}/versions", response_model=List[BOMVersionResponse])
def get_bom_versions(
    bom_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all versions for a BOM"""
    versions = db.query(BOMVersion).filter(
        BOMVersion.bom_id == bom_id
    ).order_by(BOMVersion.version_number.desc()).all()
    
    return versions


@router.get("/{bom_id}/versions/{version_id}", response_model=BOMVersionDetailResponse)
def get_bom_version_detail(
    bom_id: int,
    version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get complete BOM version with components and revisions"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    return version


@router.put("/{bom_id}/versions/{version_id}", response_model=BOMVersionResponse)
def update_bom_version(
    bom_id: int,
    version_id: int,
    version_update: BOMVersionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update BOM version and create revision"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    # Track changes
    changed_fields = {}
    previous_selections = version.characteristic_selections or {}
    
    # Update fields
    if version_update.version_name:
        changed_fields['version_name'] = {
            'old': version.version_name,
            'new': version_update.version_name
        }
        version.version_name = version_update.version_name
    
    if version_update.characteristic_selections:
        changed_fields['characteristic_selections'] = {
            'old': previous_selections,
            'new': version_update.characteristic_selections
        }
        version.characteristic_selections = version_update.characteristic_selections
    
    if version_update.description:
        changed_fields['description'] = {
            'old': version.description,
            'new': version_update.description
        }
        version.description = version_update.description
    
    if version_update.effective_from:
        version.effective_from = version_update.effective_from
    
    if version_update.effective_to:
        version.effective_to = version_update.effective_to
    
    version.updated_at = datetime.utcnow()
    db.flush()
    
    # Create revision entry
    latest_revision = db.query(BOMVersionRevision).filter(
        BOMVersionRevision.bom_version_id == version_id
    ).order_by(BOMVersionRevision.revision_number.desc()).first()
    
    next_revision_number = (latest_revision.revision_number + 1) if latest_revision else 1
    revision_letter = chr(65 + next_revision_number - 1)
    
    db_revision = BOMVersionRevision(
        bom_version_id=version_id,
        revision_number=next_revision_number,
        revision_letter=revision_letter,
        change_description="Version modified",
        change_type="MODIFIED",
        changed_fields=changed_fields,
        previous_selections=previous_selections,
        current_selections=version.characteristic_selections or {},
        created_by=current_user.id
    )
    db.add(db_revision)
    db.commit()
    db.refresh(version)
    return version


# ============ BOM Version Components Endpoints ============

@router.post("/{bom_id}/versions/{version_id}/components", response_model=BOMVersionComponentResponse)
def add_component_to_version(
    bom_id: int,
    version_id: int,
    component: BOMVersionComponentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Add component to BOM version"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    # Verify component material exists
    material = db.query(Material).filter(Material.id == component.component_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Component material not found")
    
    db_component = BOMVersionComponent(
        bom_version_id=version_id,
        component_id=component.component_id,
        sequence=component.sequence,
        quantity=component.quantity,
        uom=component.uom,
        scrap_percent=component.scrap_percent,
        condition_rule=component.condition_rule,
        quantity_formula=component.quantity_formula,
        is_optional=component.is_optional,
        notes=component.notes
    )
    db.add(db_component)
    db.commit()
    db.refresh(db_component)
    return db_component


@router.get("/{bom_id}/versions/{version_id}/components", response_model=List[BOMVersionComponentResponse])
def get_version_components(
    bom_id: int,
    version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all components for a BOM version"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    components = db.query(BOMVersionComponent).filter(
        BOMVersionComponent.bom_version_id == version_id
    ).order_by(BOMVersionComponent.sequence).all()
    
    return components


# ============ Revision History Endpoints ============

@router.get("/{bom_id}/versions/{version_id}/revisions", response_model=List[BOMVersionRevisionResponse])
def get_version_revisions(
    bom_id: int,
    version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get revision history for a BOM version"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    revisions = db.query(BOMVersionRevision).filter(
        BOMVersionRevision.bom_version_id == version_id
    ).order_by(BOMVersionRevision.revision_number.asc()).all()
    
    return revisions


@router.post("/{bom_id}/versions/{version_id}/revisions/{revision_id}/approve")
def approve_revision(
    bom_id: int,
    version_id: int,
    revision_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Approve a revision and activate the version"""
    revision = db.query(BOMVersionRevision).filter(
        BOMVersionRevision.id == revision_id,
        BOMVersionRevision.bom_version_id == version_id
    ).first()
    
    if not revision:
        raise HTTPException(status_code=404, detail="Revision not found")
    
    version = db.query(BOMVersion).filter(BOMVersion.id == version_id).first()
    version.status = "ACTIVE"
    version.approved_by = current_user.id
    version.approved_at = datetime.utcnow()
    
    db.commit()
    return {"message": f"Revision {revision.revision_letter} approved", "status": "ACTIVE"}


@router.post("/{bom_id}/versions/{version_id}/lock")
def lock_version(
    bom_id: int,
    version_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Lock a BOM version to prevent modifications"""
    version = db.query(BOMVersion).filter(
        BOMVersion.id == version_id,
        BOMVersion.bom_id == bom_id
    ).first()
    
    if not version:
        raise HTTPException(status_code=404, detail="BOM version not found")
    
    version.status = "LOCKED"
    db.commit()
    return {"message": "BOM version locked", "status": "LOCKED"}
