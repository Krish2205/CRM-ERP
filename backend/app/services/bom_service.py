from typing import Dict, List
from sqlalchemy.orm import Session
from app.models.bom import BOMHeader, BOMComponent, LayerComposition
from app.models.material import Material
from app.schemas.bom import BOMCreate
from datetime import datetime

class BOMService:
    def __init__(self, db: Session):
        self.db = db

    def create_bom(self, bom_data: BOMCreate, user_id: int) -> BOMHeader:
        # Validate material exists
        material = self.db.query(Material).filter(Material.id == bom_data.material_id).first()
        if not material:
            raise ValueError(f"Material {bom_data.material_id} not found")

        # Check if BOM already exists
        existing = self.db.query(BOMHeader).filter(BOMHeader.material_id == bom_data.material_id).first()
        if existing:
            raise ValueError(f"BOM already exists for material {material.code}")

        # Generate BOM number
        bom_number = self._generate_bom_number()

        # Create BOM header
        bom = BOMHeader(
            bom_number=bom_number,
            material_id=bom_data.material_id,
            version="1.0",
            output_qty=bom_data.output_qty,
            output_uom=bom_data.output_uom,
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
                is_optional=comp_data.is_optional,
                notes=comp_data.notes
            )
            self.db.add(component)

        # Add layer composition
        if bom_data.layer_composition:
            for idx, layer_data in enumerate(bom_data.layer_composition):
                layer = LayerComposition(
                    bom_id=bom.id,
                    layer_name=layer_data.layer_name,
                    material_id=layer_data.material_id,
                    percentage=layer_data.percentage,
                    sequence=idx + 1
                )
                self.db.add(layer)

        self.db.commit()
        self.db.refresh(bom)
        return bom

    def get_bom_tree(self, material_id: int) -> Dict:
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise ValueError(f"Material {material_id} not found")

        def build_tree(mat: Material, depth: int = 0) -> Dict:
            node = {
                "id": mat.id,
                "code": mat.code,
                "name": mat.name,
                "materialType": mat.material_type,
                "baseUOM": mat.base_uom,
                "standardCost": mat.standard_cost,
                "level": depth,
                "components": []
            }

            if mat.bom_header:
                bom = mat.bom_header
                node["bomId"] = bom.id
                node["bomNumber"] = bom.bom_number
                node["outputQty"] = bom.output_qty
                node["outputUOM"] = bom.output_uom
                node["status"] = bom.status

                for comp_item in bom.components:
                    comp_material = comp_item.component
                    comp_node = build_tree(comp_material, depth + 1)
                    comp_node.update({
                        "quantity": comp_item.quantity,
                        "uom": comp_item.uom,
                        "scrapPercent": comp_item.scrap_percent,
                        "notes": comp_item.notes
                    })
                    node["components"].append(comp_node)

            return node

        return build_tree(material)

    def _generate_bom_number(self) -> str:
        year = datetime.utcnow().year
        count = self.db.query(BOMHeader).count() + 1
        return f"BOM-{year}-{count:04d}"