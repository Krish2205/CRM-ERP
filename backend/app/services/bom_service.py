from sqlalchemy.orm import Session, joinedload
from sqlalchemy import and_, or_
from typing import List, Optional, Dict, Any
from datetime import date, datetime
from app.models.bom import (
    BOMHeader, BOMComponent, BOMRevisionHistory, 
    BOMChangeOrder, BOMAlternate, BOMSubstitute
)
from app.models.material import Material
from app.schemas.bom import (
    BOMHeaderCreate, BOMComponentCreate, BOMTreeNode,
    BOMRevisionCreate, BOMComparisonResult
)
from fastapi import HTTPException

class BOMService:
    """Enhanced BOM Service with Industry Features"""
    
    def __init__(self, db: Session):
        self.db = db
    
    # ==================== BOM CRUD ====================
    
    def get_bom_by_id(self, bom_id: int) -> Optional[BOMHeader]:
        """Get BOM by ID with all relationships"""
        return self.db.query(BOMHeader).options(
            joinedload(BOMHeader.material),
            joinedload(BOMHeader.components).joinedload(BOMComponent.component),
            joinedload(BOMHeader.components).joinedload(BOMComponent.alternates),
            joinedload(BOMHeader.components).joinedload(BOMComponent.substitutes)
        ).filter(BOMHeader.id == bom_id).first()
    
    def get_boms(
        self, 
        skip: int = 0, 
        limit: int = 100,
        material_id: Optional[int] = None,
        status: Optional[str] = None,
        bom_type: Optional[str] = None,
        is_active: Optional[bool] = None
    ) -> List[BOMHeader]:
        """Get BOMs with filters"""
        query = self.db.query(BOMHeader).options(
            joinedload(BOMHeader.material)
        )
        
        if material_id:
            query = query.filter(BOMHeader.material_id == material_id)
        if status:
            query = query.filter(BOMHeader.status == status)
        if bom_type:
            query = query.filter(BOMHeader.bom_type == bom_type)
        if is_active is not None:
            query = query.filter(BOMHeader.is_active == is_active)
        
        return query.offset(skip).limit(limit).all()
    
    def create_bom(self, bom_data: BOMHeaderCreate, created_by: Optional[int] = None) -> BOMHeader:
        """Create new BOM with validation"""
        
        # Validate material exists
        material = self.db.query(Material).filter(Material.id == bom_data.material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        # Check for duplicate BOM number + revision
        existing = self.db.query(BOMHeader).filter(
            and_(
                BOMHeader.bom_number == bom_data.bom_number,
                BOMHeader.revision == bom_data.revision
            )
        ).first()
        
        if existing:
            raise HTTPException(
                status_code=400,
                detail=f"BOM {bom_data.bom_number} Rev {bom_data.revision} already exists"
            )
        
        # Validate hierarchy rules
        self._validate_bom_hierarchy(material, [c.component_id for c in bom_data.components])
        
        # Create BOM header
        bom = BOMHeader(
            bom_number=bom_data.bom_number,
            revision=bom_data.revision,
            bom_name=bom_data.bom_name,
            material_id=bom_data.material_id,
            bom_type=bom_data.bom_type,
            status=bom_data.status,
            output_qty=bom_data.output_qty,
            output_uom=bom_data.output_uom or material.base_uom,
            batch_size=bom_data.batch_size,
            effectivity_type=bom_data.effectivity_type,
            effective_from=bom_data.effective_from,
            effective_to=bom_data.effective_to,
            serial_from=bom_data.serial_from,
            serial_to=bom_data.serial_to,
            process_scrap_percent=bom_data.process_scrap_percent,
            setup_time_hours=bom_data.setup_time_hours,
            cycle_time_hours=bom_data.cycle_time_hours,
            drawing_number=bom_data.drawing_number,
            drawing_revision=bom_data.drawing_revision,
            specification=bom_data.specification,
            notes=bom_data.notes,
            process_notes=bom_data.process_notes,
            is_primary=bom_data.is_primary,
            is_configurable=bom_data.is_configurable,
            is_phantom=bom_data.is_phantom,
            created_by=created_by
        )
        
        self.db.add(bom)
        self.db.flush()
        
        # Add components
        for idx, comp_data in enumerate(bom_data.components, start=1):
            self._add_component_to_bom(bom.id, comp_data, idx * 10)
        
        # Calculate costs
        self._calculate_bom_cost(bom.id)
        
        # Create initial revision record
        self._create_revision_record(
            bom.id,
            bom_data.revision,
            "Initial BOM creation",
            created_by
        )
        
        self.db.commit()
        self.db.refresh(bom)
        
        print(f"✅ BOM created: {bom.bom_number} Rev {bom.revision}")
        return bom
    
    def _add_component_to_bom(
        self, 
        bom_id: int, 
        comp_data: BOMComponentCreate, 
        sequence: int
    ) -> BOMComponent:
        """Add component to BOM"""
        
        # Get component material
        component_mat = self.db.query(Material).filter(
            Material.id == comp_data.component_id
        ).first()
        
        if not component_mat:
            raise HTTPException(status_code=404, detail=f"Component material {comp_data.component_id} not found")
        
        # Calculate costs
        unit_cost = component_mat.standard_cost
        extended_cost = comp_data.quantity * unit_cost
        
        # Create component
        component = BOMComponent(
            bom_id=bom_id,
            component_id=comp_data.component_id,
            sequence=comp_data.sequence or sequence,
            find_number=comp_data.find_number,
            reference_designator=comp_data.reference_designator,
            quantity=comp_data.quantity,
            uom=comp_data.uom,
            scrap_percent=comp_data.scrap_percent,
            yield_percent=comp_data.yield_percent,
            is_critical=comp_data.is_critical,
            is_optional=comp_data.is_optional,
            is_phantom=comp_data.is_phantom,
            component_type=comp_data.component_type,
            unit_cost=unit_cost,
            extended_cost=extended_cost,
            notes=comp_data.notes,
            specification_notes=comp_data.specification_notes,
            effective_from=comp_data.effective_from,
            effective_to=comp_data.effective_to
        )
        
        self.db.add(component)
        self.db.flush()
        
        # Add alternates
        for alt_data in comp_data.alternates:
            alternate = BOMAlternate(
                component_line_id=component.id,
                alternate_material_id=alt_data.alternate_material_id,
                priority=alt_data.priority,
                notes=alt_data.notes
            )
            self.db.add(alternate)
        
        # Add substitutes
        for sub_data in comp_data.substitutes:
            substitute = BOMSubstitute(
                component_line_id=component.id,
                substitute_material_id=sub_data.substitute_material_id,
                conversion_factor=sub_data.conversion_factor,
                notes=sub_data.notes,
                effective_from=sub_data.effective_from,
                effective_to=sub_data.effective_to
            )
            self.db.add(substitute)
        
        return component
    
    def _validate_bom_hierarchy(self, parent_material: Material, component_ids: List[int]):
        """Validate BOM hierarchy rules"""
        
        if parent_material.material_type == "FG":
            # FG can only use SF
            components = self.db.query(Material).filter(Material.id.in_(component_ids)).all()
            invalid = [c for c in components if c.material_type != "SF"]
            if invalid:
                invalid_codes = ", ".join([c.code for c in invalid])
                raise HTTPException(
                    status_code=400,
                    detail=f"Finished Good can only use Semi-Finished materials. Invalid: {invalid_codes}"
                )
        
        elif parent_material.material_type == "SF":
            # SF can use RM or SF
            components = self.db.query(Material).filter(Material.id.in_(component_ids)).all()
            invalid = [c for c in components if c.material_type not in ["RM", "SF"]]
            if invalid:
                invalid_codes = ", ".join([c.code for c in invalid])
                raise HTTPException(
                    status_code=400,
                    detail=f"Semi-Finished can only use Raw Material or Semi-Finished. Invalid: {invalid_codes}"
                )
        
        elif parent_material.material_type == "RM":
            # RM cannot have components
            if component_ids:
                raise HTTPException(
                    status_code=400,
                    detail="Raw Material cannot have components"
                )
        
        # Check for circular dependencies
        self._check_circular_dependency(parent_material.id, component_ids)
    
    def _check_circular_dependency(self, parent_id: int, component_ids: List[int], visited=None):
        """Check for circular dependencies in BOM"""
        
        if visited is None:
            visited = set()
        
        if parent_id in visited:
            raise HTTPException(
                status_code=400,
                detail="Circular dependency detected in BOM structure"
            )
        
        visited.add(parent_id)
        
        for comp_id in component_ids:
            # Get BOMs where this component is used
            child_boms = self.db.query(BOMHeader).filter(
                BOMHeader.material_id == comp_id,
                BOMHeader.is_active == True
            ).all()
            
            for child_bom in child_boms:
                child_components = self.db.query(BOMComponent).filter(
                    BOMComponent.bom_id == child_bom.id
                ).all()
                
                child_comp_ids = [c.component_id for c in child_components]
                self._check_circular_dependency(comp_id, child_comp_ids, visited.copy())
    
    def _calculate_bom_cost(self, bom_id: int):
        """Calculate rolled-up BOM cost"""
        
        bom = self.db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            return
        
        total_cost = 0.0
        
        components = self.db.query(BOMComponent).filter(
            BOMComponent.bom_id == bom_id
        ).all()
        
        for comp in components:
            if comp.extended_cost:
                total_cost += comp.extended_cost
        
        # Add process scrap cost
        if bom.process_scrap_percent > 0:
            scrap_cost = total_cost * (bom.process_scrap_percent / 100)
            total_cost += scrap_cost
        
        bom.standard_cost = total_cost
        self.db.flush()
    
    # ==================== REVISION MANAGEMENT ====================
    
    def create_new_revision(
        self, 
        bom_id: int, 
        revision_data: BOMRevisionCreate,
        new_revision_name: str,
        created_by: Optional[int] = None
    ) -> BOMHeader:
        """Create new BOM revision"""
        
        # Get original BOM
        original_bom = self.get_bom_by_id(bom_id)
        if not original_bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Create new BOM with incremented revision
        new_bom = BOMHeader(
            bom_number=original_bom.bom_number,
            revision=new_revision_name,
            bom_name=original_bom.bom_name,
            material_id=original_bom.material_id,
            bom_type=original_bom.bom_type,
            status="Draft",
            output_qty=original_bom.output_qty,
            output_uom=original_bom.output_uom,
            batch_size=original_bom.batch_size,
            effectivity_type=original_bom.effectivity_type,
            process_scrap_percent=original_bom.process_scrap_percent,
            setup_time_hours=original_bom.setup_time_hours,
            cycle_time_hours=original_bom.cycle_time_hours,
            drawing_number=original_bom.drawing_number,
            drawing_revision=original_bom.drawing_revision,
            specification=original_bom.specification,
            notes=original_bom.notes,
            process_notes=original_bom.process_notes,
            supersedes_id=original_bom.id,
            created_by=created_by
        )
        
        self.db.add(new_bom)
        self.db.flush()
        
        # Copy components
        for comp in original_bom.components:
            new_comp = BOMComponent(
                bom_id=new_bom.id,
                component_id=comp.component_id,
                sequence=comp.sequence,
                find_number=comp.find_number,
                reference_designator=comp.reference_designator,
                quantity=comp.quantity,
                uom=comp.uom,
                scrap_percent=comp.scrap_percent,
                yield_percent=comp.yield_percent,
                is_critical=comp.is_critical,
                is_optional=comp.is_optional,
                is_phantom=comp.is_phantom,
                component_type=comp.component_type,
                unit_cost=comp.unit_cost,
                extended_cost=comp.extended_cost,
                notes=comp.notes,
                specification_notes=comp.specification_notes
            )
            self.db.add(new_comp)
        
        # Create revision record
        self._create_revision_record(
            new_bom.id,
            new_revision_name,
            revision_data.change_description,
            created_by,
            revision_data.reason_for_change
        )
        
        # Mark original as superseded
        original_bom.superseded_by_id = new_bom.id
        original_bom.status = "Superseded"
        
        self.db.commit()
        self.db.refresh(new_bom)
        
        return new_bom
    
    def get_revision_history(self, bom_number: str) -> List[BOMHeader]:
        """Get all revisions of a BOM by BOM number"""
        return self.db.query(BOMHeader).filter(
            BOMHeader.bom_number == bom_number
        ).order_by(BOMHeader.revision.desc()).all()
    
    def get_bom_revisions(self, bom_id: int) -> List[BOMRevisionHistory]:
        """Get revision history for a BOM by ID"""
        bom = self.get_bom_by_id(bom_id)
        if not bom:
            return []
        
        return self.db.query(BOMRevisionHistory).filter(
            BOMRevisionHistory.bom_id == bom_id
        ).order_by(BOMRevisionHistory.created_at.desc()).all()
    
    # ==================== BOM TREE & EXPLOSION ====================
    
    def get_bom_tree(self, bom_id: int, max_levels: int = 10) -> BOMTreeNode:
        """Get complete BOM tree with multi-level explosion"""
        
        bom = self.get_bom_by_id(bom_id)
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        # Build tree recursively
        tree = self._build_tree_node(
            material=bom.material,
            quantity=bom.output_qty,
            level=0,
            max_levels=max_levels,
            visited=set()
        )
        
        return tree
    
    def _build_tree_node(
        self,
        material: Material,
        quantity: float,
        level: int,
        max_levels: int,
        visited: set,
        parent_component: Optional[BOMComponent] = None
    ) -> BOMTreeNode:
        """Recursively build BOM tree node"""
        
        # Prevent infinite loops
        if material.id in visited or level >= max_levels:
            return BOMTreeNode(
                id=material.id,
                material_id=material.id,
                material_code=material.code,
                material_name=material.name,
                material_type=material.material_type,
                quantity=quantity,
                uom=material.base_uom,
                level=level,
                unit_cost=material.standard_cost,
                extended_cost=quantity * material.standard_cost,
                components=[],  # ← Initialize empty components list
                children=[]
            )
        
        visited.add(material.id)
        
        # Get active BOM for this material
        bom = self.db.query(BOMHeader).filter(
            and_(
                BOMHeader.material_id == material.id,
                BOMHeader.is_active == True,
                BOMHeader.is_primary == True
            )
        ).first()
        
        children = []
        
        if bom:
            # Get components
            components = self.db.query(BOMComponent).options(
                joinedload(BOMComponent.component)
            ).filter(
                BOMComponent.bom_id == bom.id
            ).order_by(BOMComponent.sequence).all()
            
            # Build components list for tree node (with variant_id)
            components_for_tree = [
                {
                    'id': comp.id,
                    'component_id': comp.component_id,
                    'sequence': comp.sequence,
                    'quantity': comp.quantity,
                    'uom': comp.uom,
                    'variant_id': comp.variant_id,  # ← Include variant_id
                    'component_name': comp.component.name,
                    'component_code': comp.component.code
                }
                for comp in components
            ]
            
            for comp in components:
                # Skip phantom assemblies if configured
                if comp.is_phantom:
                    continue
                
                # Calculate actual quantity including scrap
                actual_qty = comp.quantity * quantity
                if comp.scrap_percent > 0:
                    actual_qty *= (1 + comp.scrap_percent / 100)
                
                # Recursively build child node
                child_node = self._build_tree_node(
                    material=comp.component,
                    quantity=actual_qty,
                    level=level + 1,
                    max_levels=max_levels,
                    visited=visited.copy(),
                    parent_component=comp
                )
                
                # Add component-specific data
                child_node.sequence = comp.sequence
                child_node.find_number = comp.find_number
                child_node.reference_designator = comp.reference_designator
                child_node.scrap_percent = comp.scrap_percent
                child_node.yield_percent = comp.yield_percent
                child_node.is_critical = comp.is_critical
                child_node.is_optional = comp.is_optional
                child_node.is_phantom = comp.is_phantom
                child_node.notes = comp.notes
                
                children.append(child_node)
        else:
            components_for_tree = []
        
        # Create node
        node = BOMTreeNode(
            id=material.id,
            material_id=material.id,
            material_code=material.code,
            material_name=material.name,
            material_type=material.material_type,
            quantity=quantity,
            uom=material.base_uom,
            level=level,
            unit_cost=material.standard_cost,
            extended_cost=quantity * material.standard_cost,
            components=components_for_tree,  # ← Include components with variant_id
            children=children
        )
        
        return node
    
    # ==================== WHERE-USED ANALYSIS ====================
    
    def get_where_used(self, material_id: int) -> Dict[str, Any]:
        """Get where-used report for a material"""
        
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            raise HTTPException(status_code=404, detail="Material not found")
        
        # Find all BOMs using this material
        components = self.db.query(BOMComponent).options(
            joinedload(BOMComponent.bom_header).joinedload(BOMHeader.material)
        ).filter(
            BOMComponent.component_id == material_id
        ).all()
        
        usage_list = []
        
        for comp in components:
            bom = comp.bom_header
            usage_list.append({
                "bom_number": bom.bom_number,
                "revision": bom.revision,
                "parent_material_code": bom.material.code,
                "parent_material_name": bom.material.name,
                "quantity": comp.quantity,
                "uom": comp.uom,
                "sequence": comp.sequence,
                "is_critical": comp.is_critical,
                "bom_status": bom.status
            })
        
        return {
            "material_code": material.code,
            "material_name": material.name,
            "material_type": material.material_type,
            "used_in_boms": usage_list,
            "total_usage_count": len(usage_list)
        }
    
    # ==================== BOM COMPARISON ====================
    
    def compare_boms(self, bom_id_1: int, bom_id_2: int) -> BOMComparisonResult:
        """Compare two BOMs (different revisions or different BOMs)"""
        
        bom1 = self.get_bom_by_id(bom_id_1)
        bom2 = self.get_bom_by_id(bom_id_2)
        
        if not bom1 or not bom2:
            raise HTTPException(status_code=404, detail="One or both BOMs not found")
        
        # Get component sets
        comps1 = {c.component_id: c for c in bom1.components}
        comps2 = {c.component_id: c for c in bom2.components}
        
        # Find differences
        added = []
        removed = []
        modified = []
        unchanged = 0
        
        # Components in BOM2 but not in BOM1 (added)
        for comp_id, comp in comps2.items():
            if comp_id not in comps1:
                added.append({
                    "component_code": comp.component.code,
                    "component_name": comp.component.name,
                    "quantity": comp.quantity,
                    "uom": comp.uom
                })
        
        # Components in BOM1 but not in BOM2 (removed)
        for comp_id, comp in comps1.items():
            if comp_id not in comps2:
                removed.append({
                    "component_code": comp.component.code,
                    "component_name": comp.component.name,
                    "quantity": comp.quantity,
                    "uom": comp.uom
                })
        
        # Components in both but modified
        for comp_id in set(comps1.keys()) & set(comps2.keys()):
            c1 = comps1[comp_id]
            c2 = comps2[comp_id]
            
            if (c1.quantity != c2.quantity or 
                c1.uom != c2.uom or
                c1.scrap_percent != c2.scrap_percent):
                modified.append({
                    "component_code": c1.component.code,
                    "component_name": c1.component.name,
                    "old_quantity": c1.quantity,
                    "new_quantity": c2.quantity,
                    "old_scrap": c1.scrap_percent,
                    "new_scrap": c2.scrap_percent
                })
            else:
                unchanged += 1
        
        return BOMComparisonResult(
            bom1_number=bom1.bom_number,
            bom1_revision=bom1.revision,
            bom2_number=bom2.bom_number,
            bom2_revision=bom2.revision,
            added_components=added,
            removed_components=removed,
            modified_components=modified,
            unchanged_count=unchanged
        )
    
    # ==================== BOM VERSIONING & REVISION MANAGEMENT ====================
    
    def get_bom_revisions(self, bom_number: str) -> List[BOMHeader]:
        """Get all revisions of a BOM by number"""
        return self.db.query(BOMHeader).filter(
            BOMHeader.bom_number == bom_number
        ).order_by(BOMHeader.revision.desc()).all()
    
    def get_revision_history(self, bom_id: int) -> List[BOMRevisionHistory]:
        """Get revision history for a specific BOM"""
        return self.db.query(BOMRevisionHistory).filter(
            BOMRevisionHistory.bom_id == bom_id
        ).order_by(BOMRevisionHistory.revision_date.desc()).all()
    
    def create_new_version(
        self, 
        source_bom_id: int,
        change_description: str,
        reason_for_change: Optional[str] = None,
        created_by: Optional[int] = None
    ) -> BOMHeader:
        """Create a new version of an existing BOM"""
        
        source_bom = self.get_bom_by_id(source_bom_id)
        if not source_bom:
            raise HTTPException(status_code=404, detail="Source BOM not found")
        
        # Calculate next revision
        next_revision = self._get_next_revision(source_bom.revision)
        
        # Create new BOM header
        new_bom = BOMHeader(
            bom_number=source_bom.bom_number,
            revision=next_revision,
            bom_name=source_bom.bom_name,
            material_id=source_bom.material_id,
            bom_type=source_bom.bom_type,
            status="Draft",
            output_qty=source_bom.output_qty,
            output_uom=source_bom.output_uom,
            batch_size=source_bom.batch_size,
            effectivity_type=source_bom.effectivity_type,
            effective_from=source_bom.effective_from,
            effective_to=source_bom.effective_to,
            serial_from=source_bom.serial_from,
            serial_to=source_bom.serial_to,
            process_scrap_percent=source_bom.process_scrap_percent,
            setup_time_hours=source_bom.setup_time_hours,
            cycle_time_hours=source_bom.cycle_time_hours,
            drawing_number=source_bom.drawing_number,
            drawing_revision=source_bom.drawing_revision,
            specification=source_bom.specification,
            notes=source_bom.notes,
            process_notes=source_bom.process_notes,
            is_primary=False,
            is_configurable=source_bom.is_configurable,
            is_phantom=source_bom.is_phantom,
            is_active=True,
            created_by=created_by
        )
        
        self.db.add(new_bom)
        self.db.flush()
        
        # Clone all components
        for comp in source_bom.components:
            new_comp = BOMComponent(
                bom_id=new_bom.id,
                component_id=comp.component_id,
                sequence=comp.sequence,
                find_number=comp.find_number,
                reference_designator=comp.reference_designator,
                quantity=comp.quantity,
                uom=comp.uom,
                quantity_per_assembly=comp.quantity_per_assembly,
                scrap_percent=comp.scrap_percent,
                yield_percent=comp.yield_percent,
                is_critical=comp.is_critical,
                is_optional=comp.is_optional,
                is_phantom=comp.is_phantom,
                component_type=comp.component_type,
                unit_cost=comp.unit_cost,
                extended_cost=comp.extended_cost,
                effective_from=comp.effective_from,
                effective_to=comp.effective_to,
                notes=comp.notes,
                specification_notes=comp.specification_notes,
                change_order_id=comp.change_order_id
            )
            self.db.add(new_comp)
        
        self.db.commit()
        self.db.refresh(new_bom)
        
        # Record revision history
        self._create_revision_record(
            bom_id=source_bom.id,
            revision=next_revision,
            change_description=change_description,
            reason_for_change=reason_for_change,
            created_by=created_by,
            changes_summary=f"Created new version {next_revision}"
        )
        
        return new_bom
    
    def _get_next_revision(self, current_revision: str) -> str:
        """Calculate next revision letter or number"""
        if len(current_revision) == 1 and current_revision.isalpha():
            return chr(ord(current_revision) + 1)
        elif "." in current_revision:
            parts = current_revision.split(".")
            base = parts[0]
            sub = int(parts[1]) + 1 if len(parts) > 1 else 1
            return f"{base}.{sub}"
        else:
            return chr(ord(current_revision) + 1)
    
    def _create_revision_record(
        self,
        bom_id: int,
        revision: str,
        change_description: str,
        created_by: Optional[int] = None,
        reason_for_change: Optional[str] = None,
        changes_summary: Optional[str] = None
    ) -> BOMRevisionHistory:
        """Create a revision history record"""
        
        record = BOMRevisionHistory(
            bom_id=bom_id,
            revision_number=revision,
            change_description=change_description,
            reason_for_change=reason_for_change,
            changed_by=created_by,
            changes_summary=changes_summary
        )
        
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        
        return record
    
    def compare_versions(self, bom_id_1: int, bom_id_2: int) -> Dict[str, Any]:
        """Compare two BOM versions in detail"""
        
        bom1 = self.get_bom_by_id(bom_id_1)
        bom2 = self.get_bom_by_id(bom_id_2)
        
        if not bom1 or not bom2:
            raise HTTPException(status_code=404, detail="One or both BOMs not found")
        
        # Component comparison
        comps1 = {c.component_id: c for c in bom1.components}
        comps2 = {c.component_id: c for c in bom2.components}
        
        added = []
        removed = []
        modified = []
        unchanged = 0
        
        # Find added
        for comp_id in set(comps2.keys()) - set(comps1.keys()):
            added.append({
                "component_id": comp_id,
                "material_code": comps2[comp_id].component.code,
                "material_name": comps2[comp_id].component.name,
                "quantity": comps2[comp_id].quantity,
                "uom": comps2[comp_id].uom
            })
        
        # Find removed
        for comp_id in set(comps1.keys()) - set(comps2.keys()):
            removed.append({
                "component_id": comp_id,
                "material_code": comps1[comp_id].component.code,
                "material_name": comps1[comp_id].component.name,
                "quantity": comps1[comp_id].quantity,
                "uom": comps1[comp_id].uom
            })
        
        # Find modified
        for comp_id in set(comps1.keys()) & set(comps2.keys()):
            c1, c2 = comps1[comp_id], comps2[comp_id]
            
            if (c1.quantity != c2.quantity or 
                c1.uom != c2.uom or
                c1.scrap_percent != c2.scrap_percent or
                c1.is_optional != c2.is_optional):
                
                modified.append({
                    "component_id": comp_id,
                    "material_code": c1.component.code,
                    "material_name": c1.component.name,
                    "quantity_change": f"{c1.quantity} → {c2.quantity}",
                    "scrap_change": f"{c1.scrap_percent}% → {c2.scrap_percent}%",
                    "optional_change": f"{c1.is_optional} → {c2.is_optional}"
                })
            else:
                unchanged += 1
        
        return {
            "bom1_revision": bom1.revision,
            "bom2_revision": bom2.revision,
            "added_count": len(added),
            "removed_count": len(removed),
            "modified_count": len(modified),
            "unchanged_count": unchanged,
            "added": added,
            "removed": removed,
            "modified": modified,
            "total_change_impact": len(added) + len(removed) + len(modified)
        }
    
    def rollback_to_version(
        self,
        bom_number: str,
        source_revision: str,
        created_by: Optional[int] = None
    ) -> BOMHeader:
        """Create a new version based on a previous revision (rollback)"""
        
        source_bom = self.db.query(BOMHeader).filter(
            and_(
                BOMHeader.bom_number == bom_number,
                BOMHeader.revision == source_revision
            )
        ).first()
        
        if not source_bom:
            raise HTTPException(status_code=404, detail=f"BOM {bom_number} revision {source_revision} not found")
        
        # Get the primary/latest version to calculate next revision
        latest = self.db.query(BOMHeader).filter(
            BOMHeader.bom_number == bom_number
        ).order_by(BOMHeader.revision.desc()).first()
        
        next_revision = self._get_next_revision(latest.revision if latest else source_revision)
        
        # Create new version from source
        new_bom = BOMHeader(
            bom_number=source_bom.bom_number,
            revision=next_revision,
            bom_name=source_bom.bom_name,
            material_id=source_bom.material_id,
            bom_type=source_bom.bom_type,
            status="Draft",
            output_qty=source_bom.output_qty,
            output_uom=source_bom.output_uom,
            batch_size=source_bom.batch_size,
            effectivity_type=source_bom.effectivity_type,
            effective_from=source_bom.effective_from,
            effective_to=source_bom.effective_to,
            serial_from=source_bom.serial_from,
            serial_to=source_bom.serial_to,
            process_scrap_percent=source_bom.process_scrap_percent,
            setup_time_hours=source_bom.setup_time_hours,
            cycle_time_hours=source_bom.cycle_time_hours,
            drawing_number=source_bom.drawing_number,
            drawing_revision=source_bom.drawing_revision,
            specification=source_bom.specification,
            notes=source_bom.notes,
            process_notes=source_bom.process_notes,
            is_primary=False,
            is_configurable=source_bom.is_configurable,
            is_phantom=source_bom.is_phantom,
            is_active=True,
            created_by=created_by
        )
        
        self.db.add(new_bom)
        self.db.flush()
        
        # Clone components from source
        for comp in source_bom.components:
            new_comp = BOMComponent(
                bom_id=new_bom.id,
                component_id=comp.component_id,
                sequence=comp.sequence,
                find_number=comp.find_number,
                reference_designator=comp.reference_designator,
                quantity=comp.quantity,
                uom=comp.uom,
                quantity_per_assembly=comp.quantity_per_assembly,
                scrap_percent=comp.scrap_percent,
                yield_percent=comp.yield_percent,
                is_critical=comp.is_critical,
                is_optional=comp.is_optional,
                is_phantom=comp.is_phantom,
                component_type=comp.component_type,
                unit_cost=comp.unit_cost,
                extended_cost=comp.extended_cost,
                effective_from=comp.effective_from,
                effective_to=comp.effective_to,
                notes=comp.notes,
                specification_notes=comp.specification_notes
            )
            self.db.add(new_comp)
        
        self.db.commit()
        self.db.refresh(new_bom)
        
        # Record rollback
        self._create_revision_record(
            bom_id=new_bom.id,
            revision=next_revision,
            change_description=f"Rollback to revision {source_revision}",
            created_by=created_by,
            changes_summary=f"Recreated from revision {source_revision}"
        )
        
        return new_bom