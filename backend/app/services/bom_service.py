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
        """Create BOM with flexible hierarchy validation"""
        
        # Get the main material
        material = self.db.query(Material).filter(Material.id == bom_data.material_id).first()
        if not material:
            raise ValueError(f"Material {bom_data.material_id} not found")

        # Check if BOM already exists
        existing = self.db.query(BOMHeader).filter(BOMHeader.material_id == bom_data.material_id).first()
        if existing:
            raise ValueError(f"BOM already exists for material {material.code}")

        # UPDATED VALIDATION - FLEXIBLE HIERARCHY
        for comp in bom_data.components:
            comp_material = self.db.query(Material).filter(Material.id == comp.component_id).first()
            if not comp_material:
                raise ValueError(f"Component material {comp.component_id} not found")
            
            # Prevent using the same material as a component (circular reference)
            if comp_material.id == material.id:
                raise ValueError(f"Cannot add material as its own component")
            
            # Enforce hierarchy rules:
            # - FG can only use SF
            # - SF can use RM OR SF (multi-level allowed)
            # - RM cannot have components
            if material.material_type == 'FG':
                if comp_material.material_type != 'SF':
                    raise ValueError(
                        f"Finished Goods can only use Semi-Finished materials. "
                        f"{comp_material.code} is {comp_material.material_type}"
                    )
            elif material.material_type == 'SF':
                if comp_material.material_type not in ['RM', 'SF']:
                    raise ValueError(
                        f"Semi-Finished materials can use Raw Materials or other Semi-Finished materials. "
                        f"{comp_material.code} is {comp_material.material_type}"
                    )
                # Check for circular dependency
                if self._check_circular_dependency(comp_material.id, material.id):
                    raise ValueError(
                        f"Circular dependency detected: {comp_material.code} cannot be used as it would create a loop"
                    )
            elif material.material_type == 'RM':
                raise ValueError("Raw Materials cannot have components")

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

    def _check_circular_dependency(self, component_id: int, parent_id: int) -> bool:
        """
        Check if adding component_id would create a circular dependency.
        Traverses the BOM tree to see if parent_id appears anywhere in component_id's BOM.
        """
        visited = set()
        
        def has_in_tree(mat_id: int) -> bool:
            if mat_id in visited:
                return False
            visited.add(mat_id)
            
            # Check if this material has the parent in its BOM
            bom = self.db.query(BOMHeader).filter(
                BOMHeader.material_id == mat_id,
                BOMHeader.is_active == True
            ).first()
            
            if not bom:
                return False
            
            components = self.db.query(BOMComponent).filter(
                BOMComponent.bom_id == bom.id
            ).all()
            
            for comp in components:
                if comp.component_id == parent_id:
                    return True
                # Recursively check this component's BOM
                if has_in_tree(comp.component_id):
                    return True
            
            return False
        
        return has_in_tree(component_id)

    def get_bom_tree_recursive(self, material_id: int) -> Dict:
        """Build complete BOM tree with recursive component resolution"""
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise ValueError(f"Material {material_id} not found")

        return self._build_tree_node(material, depth=0)

    def _build_tree_node(self, material: Material, depth: int = 0, visited: set = None) -> Dict:
        """Recursively build BOM tree node with circular dependency protection"""
        if visited is None:
            visited = set()
        
        # Prevent infinite loops
        if material.id in visited:
            return {
                "id": material.id,
                "code": material.code,
                "name": material.name + " [CIRCULAR REFERENCE]",
                "materialType": material.material_type,
                "baseUOM": material.base_uom,
                "standardCost": 0,
                "level": depth,
                "components": []
            }
        
        visited.add(material.id)
        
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
                
                # Recursively build component tree with visited set
                comp_node = self._build_tree_node(comp_material, depth + 1, visited.copy())
                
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