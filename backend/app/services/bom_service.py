from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from app.models.bom import BOMHeader, BOMComponent
from app.models.material import Material
from app.schemas.bom import BOMCreate
from datetime import datetime

class BOMService:
    def __init__(self, db: Session):
        self.db = db

    def create_bom(self, bom_data: BOMCreate, user_id: int) -> BOMHeader:
        """Create BOM with hierarchy validation"""
        
        # Get the main material
        material = self.db.query(Material).filter(Material.id == bom_data.material_id).first()
        if not material:
            raise ValueError(f"Material {bom_data.material_id} not found")

        # Check if BOM already exists
        existing = self.db.query(BOMHeader).filter(BOMHeader.material_id == bom_data.material_id).first()
        if existing:
            raise ValueError(f"BOM already exists for material {material.code}")

        # VALIDATE HIERARCHY RULES
        for comp in bom_data.components:
            comp_material = self.db.query(Material).filter(Material.id == comp.component_id).first()
            if not comp_material:
                raise ValueError(f"Component material {comp.component_id} not found")
            
            # Enforce hierarchy: FG can only use SF, SF can only use RM
            if material.material_type == 'FG' and comp_material.material_type != 'SF':
                raise ValueError(f"Finished Goods can only use Semi-Finished materials as components. {comp_material.code} is {comp_material.material_type}")
            elif material.material_type == 'SF' and comp_material.material_type != 'RM':
                raise ValueError(f"Semi-Finished materials can only use Raw Materials as components. {comp_material.code} is {comp_material.material_type}")
            elif material.material_type == 'RM':
                raise ValueError(f"Raw Materials cannot have components")

        # Generate BOM number
        bom_number = self._generate_bom_number()

        # Create BOM header
        bom = BOMHeader(
            bom_number=bom_number,
            material_id=bom_data.material_id,
            version="1.0",
            output_qty=bom_data.output_qty,
            output_uom=bom_data.output_uom or material.base_uom,
            process_scrap_notes=bom_data.process_scrap_notes,
            status="Draft",
            created_by=user_id
        )
        self.db.add(bom)
        self.db.flush()

        # Add components
        for idx, comp_data in enumerate(bom_data.components):
            component = BOMComponent(
                bom_id=bom.id,
                component_id=comp_data.component_id,
                sequence=idx + 1,
                quantity=comp_data.quantity,
                uom=comp_data.uom,
                scrap_percent=comp_data.scrap_percent,
                is_optional=comp_data.is_optional if hasattr(comp_data, 'is_optional') else False,
                notes=comp_data.notes if hasattr(comp_data, 'notes') else None
            )
            self.db.add(component)

        self.db.commit()
        self.db.refresh(bom)
        return bom

    def get_bom_tree_recursive(self, material_id: int) -> Dict:
        """Build complete BOM tree with recursive component resolution"""
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise ValueError(f"Material {material_id} not found")

        return self._build_tree_node(material, depth=0)

    def _build_tree_node(self, material: Material, depth: int = 0) -> Dict:
        """Recursively build BOM tree node"""
        node = {
            "id": material.id,
            "code": material.code,
            "name": material.name,
            "materialType": material.material_type,
            "baseUOM": material.base_uom,
            "standardCost": float(material.standard_cost) if material.standard_cost else 0,
            "level": depth,
            "components": []
        }

        # Get BOM for this material
        bom = self.db.query(BOMHeader).filter(
            BOMHeader.material_id == material.id,
            BOMHeader.is_active == True
        ).first()

        if bom:
            node["bomId"] = bom.id
            node["bomNumber"] = bom.bom_number
            node["outputQty"] = float(bom.output_qty)
            node["outputUOM"] = bom.output_uom
            node["status"] = bom.status
            node["processScrapNotes"] = bom.process_scrap_notes

            # Get components and recursively build their trees
            components = self.db.query(BOMComponent).filter(
                BOMComponent.bom_id == bom.id
            ).order_by(BOMComponent.sequence).all()

            for comp_item in components:
                comp_material = comp_item.component
                
                # Recursively build component tree
                comp_node = self._build_tree_node(comp_material, depth + 1)
                
                # Add component-specific info
                comp_node.update({
                    "quantity": float(comp_item.quantity),
                    "uom": comp_item.uom,
                    "scrapPercent": float(comp_item.scrap_percent) if comp_item.scrap_percent else 0,
                    "isOptional": comp_item.is_optional,
                    "notes": comp_item.notes
                })
                
                node["components"].append(comp_node)

        return node

    def _generate_bom_number(self) -> str:
        """Generate unique BOM number"""
        year = datetime.utcnow().year
        count = self.db.query(BOMHeader).count() + 1
        return f"BOM-{year}-{count:04d}"