"""
API Endpoints for Product Configuration and Characteristics
Routes: /api/v1/characteristics/
        /api/v1/super-bom/
        /api/v1/configurations/
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Dict, Any
import json
import re

from app.db.session import get_db
from app.core.security import get_current_user
from app.models import (
    Characteristic, CharacteristicValue, ProductCharacteristic,
    SuperBOM, SuperBOMComponent, BOMConfiguration, ConfigurationBOM,
    ConfigurationBOMComponent, Material, BOMHeader, BOMComponent
)
from app.schemas.characteristics import (
    CharacteristicCreate, CharacteristicResponse, CharacteristicUpdate,
    CharacteristicValueCreate, CharacteristicValueResponse, CharacteristicValueUpdate,
    ProductCharacteristicCreate, ProductCharacteristicResponse, ProductCharacteristicUpdate,
    SuperBOMCreate, SuperBOMResponse, SuperBOMUpdate, SuperBOMComponentCreate,
    SuperBOMComponentResponse, SuperBOMComponentUpdate,
    BOMConfigurationCreate, BOMConfigurationResponse, BOMConfigurationUpdate,
    ConfigurationBOMResponse, ConfigurationBOMGenerate,
    CharacteristicSummary, SuperBOMSummary, BOMConfigurationSummary
)

router = APIRouter()


# ============ CHARACTERISTIC ENDPOINTS ============

@router.post("/characteristics/", response_model=CharacteristicResponse, tags=["Characteristics"])
def create_characteristic(
    characteristic: CharacteristicCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Create a new characteristic (e.g., Color, Size, Material Type)"""
    
    # Check if characteristic code already exists
    existing = db.query(Characteristic).filter(
        Characteristic.char_code == characteristic.char_code
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Characteristic code already exists")
    
    db_characteristic = Characteristic(**characteristic.dict())
    db.add(db_characteristic)
    db.commit()
    db.refresh(db_characteristic)
    
    return db_characteristic


@router.get("/characteristics/", response_model=List[CharacteristicResponse], tags=["Characteristics"])
def list_characteristics(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    is_active: bool = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all characteristics"""
    
    query = db.query(Characteristic)
    
    if is_active is not None:
        query = query.filter(Characteristic.is_active == is_active)
    
    characteristics = query.offset(skip).limit(limit).all()
    return characteristics


@router.get("/characteristics/{char_id}", response_model=CharacteristicResponse, tags=["Characteristics"])
def get_characteristic(
    char_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get characteristic details including all possible values"""
    
    characteristic = db.query(Characteristic).filter(
        Characteristic.id == char_id
    ).first()
    
    if not characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    return characteristic


@router.put("/characteristics/{char_id}", response_model=CharacteristicResponse, tags=["Characteristics"])
def update_characteristic(
    char_id: int,
    characteristic: CharacteristicUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Update characteristic"""
    
    db_characteristic = db.query(Characteristic).filter(
        Characteristic.id == char_id
    ).first()
    
    if not db_characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    update_data = characteristic.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_characteristic, key, value)
    
    db.add(db_characteristic)
    db.commit()
    db.refresh(db_characteristic)
    
    return db_characteristic


# ============ CHARACTERISTIC VALUE ENDPOINTS ============

@router.post("/characteristics/{char_id}/values/", response_model=CharacteristicValueResponse, tags=["Characteristics"])
def create_characteristic_value(
    char_id: int,
    value: CharacteristicValueCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Add a value to a characteristic"""
    
    characteristic = db.query(Characteristic).filter(
        Characteristic.id == char_id
    ).first()
    
    if not characteristic:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    # Check if value already exists
    existing_value = db.query(CharacteristicValue).filter(
        CharacteristicValue.char_id == char_id,
        CharacteristicValue.value_code == value.value_code
    ).first()
    
    if existing_value:
        raise HTTPException(status_code=400, detail="Value code already exists for this characteristic")
    
    db_value = CharacteristicValue(char_id=char_id, **value.dict())
    db.add(db_value)
    db.commit()
    db.refresh(db_value)
    
    return db_value


@router.get("/characteristics/{char_id}/values/", response_model=List[CharacteristicValueResponse], tags=["Characteristics"])
def list_characteristic_values(
    char_id: int,
    is_active: bool = Query(None),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get all values for a characteristic"""
    
    query = db.query(CharacteristicValue).filter(
        CharacteristicValue.char_id == char_id
    )
    
    if is_active is not None:
        query = query.filter(CharacteristicValue.is_active == is_active)
    
    values = query.order_by(CharacteristicValue.sort_order).all()
    return values


# ============ PRODUCT CHARACTERISTIC ENDPOINTS ============

@router.post("/product-characteristics/", response_model=ProductCharacteristicResponse, tags=["Product Configuration"])
def assign_characteristic_to_product(
    product_char: ProductCharacteristicCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Assign a characteristic to a configurable product"""
    
    # Check if product exists
    product = db.query(Material).filter(Material.id == product_char.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Check if characteristic exists
    char = db.query(Characteristic).filter(Characteristic.id == product_char.char_id).first()
    if not char:
        raise HTTPException(status_code=404, detail="Characteristic not found")
    
    # Check if already assigned
    existing = db.query(ProductCharacteristic).filter(
        ProductCharacteristic.product_id == product_char.product_id,
        ProductCharacteristic.char_id == product_char.char_id
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="This characteristic is already assigned to this product")
    
    # Mark product as configurable
    product.is_configurable = True
    db.add(product)
    
    db_product_char = ProductCharacteristic(**product_char.dict())
    db.add(db_product_char)
    db.commit()
    db.refresh(db_product_char)
    
    return db_product_char


@router.get("/product-characteristics/product/{product_id}", response_model=List[ProductCharacteristicResponse], tags=["Product Configuration"])
def get_product_characteristics(
    product_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get all characteristics for a product"""
    
    product = db.query(Material).filter(Material.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Material not found")
    
    characteristics = db.query(ProductCharacteristic).filter(
        ProductCharacteristic.product_id == product_id
    ).order_by(ProductCharacteristic.sequence).all()
    
    return characteristics


# ============ SUPER BOM ENDPOINTS ============

@router.post("/super-bom/", response_model=SuperBOMResponse, tags=["Super BOM"])
def create_super_bom(
    super_bom: SuperBOMCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Create a Super BOM (template for a configurable product)"""
    
    # Check if product exists and is configurable
    product = db.query(Material).filter(Material.id == super_bom.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Material not found")
    
    if not product.is_configurable:
        raise HTTPException(status_code=400, detail="Material is not marked as configurable")
    
    # Check if Super BOM number already exists
    existing = db.query(SuperBOM).filter(
        SuperBOM.super_bom_number == super_bom.super_bom_number
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Super BOM number already exists")
    
    # Create Super BOM
    db_super_bom = SuperBOM(
        product_id=super_bom.product_id,
        super_bom_number=super_bom.super_bom_number,
        version=super_bom.version,
        description=super_bom.description,
        status=super_bom.status,
        notes=super_bom.notes,
        created_by=current_user.id
    )
    db.add(db_super_bom)
    db.flush()
    
    # Add components
    for component in super_bom.components:
        db_component = SuperBOMComponent(
            super_bom_id=db_super_bom.id,
            **component.dict()
        )
        db.add(db_component)
    
    db.commit()
    db.refresh(db_super_bom)
    
    return db_super_bom


@router.get("/super-bom/", response_model=List[SuperBOMSummary], tags=["Super BOM"])
def list_super_boms(
    product_id: int = Query(None),
    status: str = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all Super BOMs"""
    
    query = db.query(SuperBOM)
    
    if product_id:
        query = query.filter(SuperBOM.product_id == product_id)
    
    if status:
        query = query.filter(SuperBOM.status == status)
    
    super_boms = query.offset(skip).limit(limit).all()
    
    # Add component count
    result = []
    for sb in super_boms:
        summary = SuperBOMSummary(
            id=sb.id,
            super_bom_number=sb.super_bom_number,
            product_id=sb.product_id,
            version=sb.version,
            status=sb.status,
            component_count=len(sb.components)
        )
        result.append(summary)
    
    return result


@router.get("/super-bom/{super_bom_id}", response_model=SuperBOMResponse, tags=["Super BOM"])
def get_super_bom(
    super_bom_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get Super BOM details with all components"""
    
    super_bom = db.query(SuperBOM).filter(SuperBOM.id == super_bom_id).first()
    
    if not super_bom:
        raise HTTPException(status_code=404, detail="Super BOM not found")
    
    return super_bom


@router.post("/super-bom/{super_bom_id}/components/", response_model=SuperBOMComponentResponse, tags=["Super BOM"])
def add_super_bom_component(
    super_bom_id: int,
    component: SuperBOMComponentCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Add a component to a Super BOM"""
    
    super_bom = db.query(SuperBOM).filter(SuperBOM.id == super_bom_id).first()
    if not super_bom:
        raise HTTPException(status_code=404, detail="Super BOM not found")
    
    db_component = SuperBOMComponent(super_bom_id=super_bom_id, **component.dict())
    db.add(db_component)
    db.commit()
    db.refresh(db_component)
    
    return db_component


# ============ BOM CONFIGURATION ENDPOINTS ============

@router.post("/configurations/", response_model=BOMConfigurationResponse, tags=["Configuration"])
def create_bom_configuration(
    config: BOMConfigurationCreate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Create a BOM Configuration (specific variant setup)"""
    
    # Check if product exists
    product = db.query(Material).filter(Material.id == config.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Material not found")
    
    # Check if configuration code already exists
    existing = db.query(BOMConfiguration).filter(
        BOMConfiguration.configuration_code == config.configuration_code
    ).first()
    
    if existing:
        raise HTTPException(status_code=400, detail="Configuration code already exists")
    
    db_config = BOMConfiguration(
        product_id=config.product_id,
        configuration_code=config.configuration_code,
        configuration_name=config.configuration_name,
        description=config.description,
        configuration_data=config.configuration_data,
        is_active=config.is_active,
        created_by=current_user.id
    )
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    
    return db_config


@router.get("/configurations/", response_model=List[BOMConfigurationSummary], tags=["Configuration"])
def list_configurations(
    product_id: int = Query(None),
    is_active: bool = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """List all BOM Configurations"""
    
    query = db.query(BOMConfiguration)
    
    if product_id:
        query = query.filter(BOMConfiguration.product_id == product_id)
    
    if is_active is not None:
        query = query.filter(BOMConfiguration.is_active == is_active)
    
    configurations = query.offset(skip).limit(limit).all()
    
    result = []
    for cfg in configurations:
        summary = BOMConfigurationSummary(
            id=cfg.id,
            configuration_code=cfg.configuration_code,
            product_id=cfg.product_id,
            configuration_name=cfg.configuration_name,
            is_active=cfg.is_active
        )
        result.append(summary)
    
    return result


@router.get("/configurations/{config_id}", response_model=BOMConfigurationResponse, tags=["Configuration"])
def get_configuration(
    config_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get configuration details"""
    
    config = db.query(BOMConfiguration).filter(BOMConfiguration.id == config_id).first()
    
    if not config:
        raise HTTPException(status_code=404, detail="Configuration not found")
    
    return config


# ============ CONFIGURATION BOM GENERATION ============

def evaluate_dependency_rule(rule: str, config_data: Dict[str, Any]) -> bool:
    """
    Evaluate a dependency rule against configuration data.
    
    Examples of rules:
    - "COLOR='Red'"
    - "SIZE='Large' AND WATERPROOF='Yes'"
    - "COMPARTMENTS >= 3"
    - "ZIPPER_TYPE IN ('YKK', 'Heavy-Duty')"
    """
    
    if not rule:
        return True  # No rule = always include
    
    # Replace characteristic names with their values from config_data
    evaluated_rule = rule
    for char_code, value in config_data.items():
        # Handle string values with quotes
        if isinstance(value, str):
            evaluated_rule = re.sub(
                rf"{char_code}='([^']*)'",
                f"'{value}'",
                evaluated_rule
            )
            evaluated_rule = re.sub(
                rf"{char_code}",
                f"'{value}'",
                evaluated_rule
            )
        else:
            # Handle numeric values
            evaluated_rule = evaluated_rule.replace(char_code, str(value))
    
    try:
        # Evaluate the rule as Python expression
        # Note: This is a basic implementation. In production, use a proper expression parser
        result = eval(evaluated_rule, {"__builtins__": {}}, {})
        return bool(result)
    except:
        return True  # If evaluation fails, include the component


@router.post("/configuration-bom/generate/", response_model=ConfigurationBOMResponse, tags=["Configuration BOM"])
def generate_configuration_bom(
    request: ConfigurationBOMGenerate,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Generate an order-specific BOM from a Super BOM and Configuration"""
    
    # Validate inputs
    super_bom = db.query(SuperBOM).filter(SuperBOM.id == request.super_bom_id).first()
    if not super_bom:
        raise HTTPException(status_code=404, detail="Super BOM not found")
    
    config = db.query(BOMConfiguration).filter(BOMConfiguration.id == request.configuration_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="Configuration not found")
    
    if config.product_id != super_bom.product_id:
        raise HTTPException(status_code=400, detail="Configuration and Super BOM must belong to the same product")
    
    # Generate unique BOM number
    generated_bom_number = f"{super_bom.super_bom_number}-{config.configuration_code}"
    
    # Create ConfigurationBOM
    config_bom = ConfigurationBOM(
        configuration_id=config.id,
        super_bom_id=super_bom.id,
        generated_bom_number=generated_bom_number,
        order_id=request.order_id,
        generated_by=current_user.id,
        status="Generated"
    )
    db.add(config_bom)
    db.flush()
    
    # Generate components based on rules
    total_cost = 0
    for super_component in super_bom.components:
        # Evaluate dependency rule
        if not evaluate_dependency_rule(super_component.dependency_rule, config.configuration_data):
            continue  # Skip this component
        
        # Evaluate quantity formula if present
        quantity = super_component.quantity
        if super_component.quantity_formula:
            try:
                # Replace characteristic codes with their values
                formula = super_component.quantity_formula
                for char_code, value in config.configuration_data.items():
                    formula = formula.replace(char_code, str(value))
                quantity = eval(formula, {"__builtins__": {}}, {})
            except:
                quantity = super_component.quantity  # Fall back to default
        
        # Get material cost
        material = db.query(Material).filter(Material.id == super_component.material_id).first()
        unit_cost = material.standard_cost if material else 0
        extended_cost = unit_cost * quantity
        total_cost += extended_cost
        
        # Create ConfigurationBOMComponent
        config_component = ConfigurationBOMComponent(
            configuration_bom_id=config_bom.id,
            super_bom_component_id=super_component.id,
            material_id=super_component.material_id,
            sequence=super_component.sequence,
            quantity=quantity,
            uom=super_component.uom,
            unit_cost=unit_cost,
            extended_cost=extended_cost,
            notes=super_component.notes
        )
        db.add(config_component)
    
    db.commit()
    db.refresh(config_bom)
    
    return config_bom


@router.get("/configuration-bom/{config_bom_id}", response_model=ConfigurationBOMResponse, tags=["Configuration BOM"])
def get_configuration_bom(
    config_bom_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Get generated Configuration BOM with all components"""
    
    config_bom = db.query(ConfigurationBOM).filter(ConfigurationBOM.id == config_bom_id).first()
    
    if not config_bom:
        raise HTTPException(status_code=404, detail="Configuration BOM not found")
    
    return config_bom
