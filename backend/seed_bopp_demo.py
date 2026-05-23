"""
Full-flow seed for woven bag configurator.

Seeds:
- v1 characteristics (Characteristic/ProductCharacteristic)
- v2 characteristics + class + dependency rules
- materials + material characteristic assignments
- standard BOM + BOM types (variants)
- hierarchical BOM
- super BOM
- sample runtime configuration
"""

from __future__ import annotations

from typing import Dict, Iterable, Optional, Tuple

from sqlalchemy import text

import app.db.model_registry  # noqa: F401
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import (
    BOMComponent,
    BOMConfiguration,
    BOMHeader,
    BOMItem,
    BOMSelectionVariant,
    BOMSimple,
    Characteristic,
    CharacteristicClass,
    CharacteristicClassItem,
    CharacteristicDependencyRule,
    CharacteristicValue,
    GlobalCharacteristic,
    GlobalCharacteristicValue,
    ItemType,
    Material,
    MaterialCharacteristicValue,
    ProductCharacteristic,
    SuperBOM,
    SuperBOMComponent,
)

KEEP_TABLES = {
    "users",
    "crm_users",
    "roles",
    "permissions",
    "role_permissions",
    "user_roles",
    "alembic_version",
}


def reset_business_data(db):
    rows = db.execute(
        text("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    ).fetchall()
    all_tables = [row[0] for row in rows]
    delete_tables = [t for t in all_tables if t not in KEEP_TABLES]

    db.execute(text("PRAGMA foreign_keys=OFF"))
    for table in delete_tables:
        db.execute(text(f'DELETE FROM "{table}"'))
    db.execute(text("PRAGMA foreign_keys=ON"))
    db.commit()


def create_v2_char(
    db,
    *,
    code: str,
    name: str,
    dtype: str,
    values: Iterable[str],
    unit: Optional[str],
    required: bool,
    sequence: int,
) -> Tuple[GlobalCharacteristic, Dict[str, GlobalCharacteristicValue]]:
    ch = GlobalCharacteristic(
        code=code,
        name=name,
        data_type=dtype,
        unit=unit,
        is_required=required,
        is_active=True,
        sequence=sequence,
    )
    db.add(ch)
    db.flush()

    out: Dict[str, GlobalCharacteristicValue] = {}
    for idx, value in enumerate(values):
        row = GlobalCharacteristicValue(
            characteristic_id=ch.id,
            value=str(value),
            sequence=idx,
            is_active=True,
        )
        db.add(row)
        db.flush()
        out[str(value).upper()] = row
    return ch, out


def create_v1_char(
    db,
    *,
    code: str,
    name: str,
    dtype: str,
    values: Iterable[str],
    unit: Optional[str],
    mandatory: bool,
) -> Tuple[Characteristic, Dict[str, CharacteristicValue]]:
    ch = Characteristic(
        char_code=code,
        char_name=name,
        data_type=dtype,
        unit=unit,
        is_mandatory=mandatory,
        is_active=True,
    )
    db.add(ch)
    db.flush()

    out: Dict[str, CharacteristicValue] = {}
    for idx, value in enumerate(values):
        num_val = None
        try:
            num_val = float(str(value))
        except ValueError:
            pass
        row = CharacteristicValue(
            char_id=ch.id,
            value_code=str(value).upper(),
            value_description=str(value),
            sort_order=idx,
            numeric_value=num_val,
            is_default=(idx == 0),
            is_active=True,
        )
        db.add(row)
        db.flush()
        out[str(value).upper()] = row
    return ch, out


def create_material(
    db,
    *,
    code: str,
    name: str,
    material_type: str,
    category: str,
    uom: str,
    cost: float,
    is_configurable: bool = False,
    class_id: Optional[int] = None,
):
    row = Material(
        code=code,
        name=name,
        material_type=material_type,
        category=category,
        base_uom=uom,
        standard_cost=cost,
        is_configurable=is_configurable,
        characteristic_class_id=class_id,
        is_active=True,
    )
    db.add(row)
    db.flush()
    return row


def assign_mat_char(db, material_id: int, char_id: int, value_id: int):
    db.add(
        MaterialCharacteristicValue(
            material_id=material_id, characteristic_id=char_id, value_id=value_id
        )
    )


def add_std_component(db, **kwargs):
    row = BOMComponent(**kwargs)
    db.add(row)
    db.flush()
    return row


def add_simple_item(db, **kwargs):
    row = BOMItem(**kwargs)
    db.add(row)
    db.flush()
    return row


def add_super_component(db, **kwargs):
    row = SuperBOMComponent(**kwargs)
    db.add(row)
    db.flush()
    return row


def main():
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=engine)
        print("[SEED] Resetting existing business data...")
        reset_business_data(db)

        # v2 characteristics
        print("[SEED] Creating v2 characteristics and class...")
        v2_chars: Dict[str, GlobalCharacteristic] = {}
        v2_vals: Dict[str, Dict[str, GlobalCharacteristicValue]] = {}
        v2_spec = [
            ("WIDTH_MM", "Bag Width (mm)", "NUMBER", ["18", "20", "24"], "mm", True),
            ("LENGTH_MM", "Bag Length (mm)", "NUMBER", ["30", "36", "40"], "mm", True),
            ("GSM", "GSM", "NUMBER", ["50", "60", "75"], "gsm", True),
            ("BAG_WEIGHT_KG", "Bag Weight (kg)", "NUMBER", ["25", "30", "40"], "kg", True),
            ("FABRIC_COLOR", "Fabric Color", "STRING", ["WHITE", "TRANSPARENT", "BLUE"], None, True),
            ("FABRIC_TYPE", "Fabric Type", "STRING", ["PP_WOVEN", "BOPP_LAMINATED"], None, True),
            ("UV_COATING", "UV Coating", "STRING", ["YES", "NO"], None, True),
            ("PRINTING_TYPE", "Printing Type", "STRING", ["FLEXO", "ROTOGRAVURE"], None, True),
            ("NUMBER_OF_COLORS", "Number of Colors", "NUMBER", ["1", "2", "4", "6"], None, True),
            ("PRINTING_SIDE", "Printing Side", "STRING", ["SINGLE", "BOTH"], None, True),
            ("LAMINATION", "Lamination", "STRING", ["YES", "NO"], None, True),
            ("LAMINATION_TYPE", "Lamination Type", "STRING", ["GLOSSY", "MATTE"], None, False),
            ("BOPP_THICKNESS_MICRON", "BOPP Thickness (Micron)", "NUMBER", ["15", "18", "25"], "micron", False),
            ("VALVE_TYPE", "Valve Type", "STRING", ["NONE", "CEMENT_VALVE"], None, False),
            ("HANDLE_TYPE", "Handle Type", "STRING", ["NONE", "D_CUT", "LOOP"], None, False),
            ("PACKING_TYPE", "Packing Type", "STRING", ["BALE", "BUNDLE"], None, False),
            ("BAGS_PER_BALE", "Bags Per Bale", "NUMBER", ["100", "250", "500"], None, False),
        ]
        for seq, row in enumerate(v2_spec, start=1):
            code, name, dtype, values, unit, req = row
            ch, vals = create_v2_char(
                db, code=code, name=name, dtype=dtype, values=values, unit=unit, required=req, sequence=seq
            )
            v2_chars[code] = ch
            v2_vals[code] = vals

        bag_class = CharacteristicClass(
            name="Woven Bag Config Class",
            code="WOVEN_BAG_CONFIG",
            description="Class for woven bag configuration",
            is_active=True,
            sequence=1,
        )
        db.add(bag_class)
        db.flush()
        required_codes = {
            "WIDTH_MM", "LENGTH_MM", "GSM", "FABRIC_TYPE", "FABRIC_COLOR",
            "LAMINATION", "PRINTING_TYPE", "NUMBER_OF_COLORS", "PRINTING_SIDE",
        }
        for seq, code in enumerate(v2_chars.keys(), start=1):
            db.add(
                CharacteristicClassItem(
                    class_id=bag_class.id,
                    characteristic_id=v2_chars[code].id,
                    sequence=seq,
                    is_required=(code in required_codes),
                )
            )
        db.add(
            CharacteristicDependencyRule(
                class_id=bag_class.id,
                name="BOPP laminated requires lamination",
                rule_type="VALUE_FILTER",
                source_characteristic_id=v2_chars["FABRIC_TYPE"].id,
                source_values=["BOPP_LAMINATED"],
                target_characteristic_id=v2_chars["LAMINATION"].id,
                allowed_values=["YES"],
                message="Fabric type BOPP_LAMINATED requires lamination YES.",
                sequence=10,
                is_active=True,
            )
        )
        db.add(
            CharacteristicDependencyRule(
                class_id=bag_class.id,
                name="High color count needs rotogravure",
                rule_type="VALUE_FILTER",
                source_characteristic_id=v2_chars["NUMBER_OF_COLORS"].id,
                source_values=["6"],
                target_characteristic_id=v2_chars["PRINTING_TYPE"].id,
                allowed_values=["ROTOGRAVURE"],
                message="When colors are above 4, printing type must be ROTOGRAVURE.",
                sequence=20,
                is_active=True,
            )
        )

        # materials
        print("[SEED] Creating materials...")
        mats = {}
        mats["FG"] = create_material(
            db,
            code="FG-WOVEN-BAG-CONFIG",
            name="Configurable Woven Bag",
            material_type="FG",
            category="Finished Goods",
            uom="BAG",
            cost=0.0,
            is_configurable=True,
            class_id=bag_class.id,
        )
        material_spec = [
            ("RM-PP-VIRGIN", "Virgin PP Granules", "RM", "Raw Material", "KG", 1.45),
            ("RM-MB-WHITE", "Masterbatch White", "RM", "Raw Material", "KG", 1.75),
            ("RM-MB-BLUE", "Masterbatch Blue", "RM", "Raw Material", "KG", 1.80),
            ("RM-MB-TRANSPARENT", "Masterbatch Transparent", "RM", "Raw Material", "KG", 1.70),
            ("RM-CACO3", "Calcium Filler", "RM", "Raw Material", "KG", 0.45),
            ("RM-UV-CHEM", "UV Chemical", "RM", "Raw Material", "KG", 2.20),
            ("RM-BOPP-GLOSSY", "BOPP Film Glossy", "RM", "Raw Material", "KG", 2.40),
            ("RM-BOPP-MATTE", "BOPP Film Matte", "RM", "Raw Material", "KG", 2.35),
            ("RM-LDPE", "LDPE Resin", "RM", "Raw Material", "KG", 1.60),
            ("RM-LAM-ADH", "Lamination Adhesive", "RM", "Raw Material", "KG", 2.10),
            ("RM-INK-BLACK", "Printing Ink Black", "RM", "Raw Material", "KG", 2.95),
            ("RM-INK-BLUE", "Printing Ink Blue", "RM", "Raw Material", "KG", 3.00),
            ("RM-INK-RED", "Printing Ink Red", "RM", "Raw Material", "KG", 3.10),
            ("RM-INK-YELLOW", "Printing Ink Yellow", "RM", "Raw Material", "KG", 3.05),
            ("RM-SOLVENT", "Printing Solvent", "RM", "Raw Material", "KG", 1.20),
            ("RM-SEW-THREAD", "Sewing Thread", "RM", "Raw Material", "KG", 1.05),
            ("RM-VALVE-PATCH", "Valve Patch", "RM", "Raw Material", "KG", 0.32),
            ("RM-HANDLE-TAPE-D", "Handle Tape D-Cut", "RM", "Raw Material", "KG", 0.58),
            ("RM-HANDLE-TAPE-LOOP", "Handle Tape Loop", "RM", "Raw Material", "KG", 0.61),
            ("PM-BALE-STRAP", "Bale Strap", "PM", "Packaging", "NOS", 0.22),
            ("PM-LABELS", "Labels", "PM", "Packaging", "NOS", 0.03),
            ("PM-STRETCH-WRAP", "Stretch Wrap", "PM", "Packaging", "NOS", 0.18),
            ("UTL-POWER", "Utilities - Power", "UTL", "Utilities", "KWH", 0.10),
        ]
        for code, name, mtype, cat, uom, cost in material_spec:
            mats[code] = create_material(db, code=code, name=name, material_type=mtype, category=cat, uom=uom, cost=cost)

        assign_mat_char(db, mats["RM-MB-WHITE"].id, v2_chars["FABRIC_COLOR"].id, v2_vals["FABRIC_COLOR"]["WHITE"].id)
        assign_mat_char(db, mats["RM-MB-BLUE"].id, v2_chars["FABRIC_COLOR"].id, v2_vals["FABRIC_COLOR"]["BLUE"].id)
        assign_mat_char(db, mats["RM-MB-TRANSPARENT"].id, v2_chars["FABRIC_COLOR"].id, v2_vals["FABRIC_COLOR"]["TRANSPARENT"].id)
        assign_mat_char(db, mats["RM-UV-CHEM"].id, v2_chars["UV_COATING"].id, v2_vals["UV_COATING"]["YES"].id)
        assign_mat_char(db, mats["RM-BOPP-GLOSSY"].id, v2_chars["LAMINATION_TYPE"].id, v2_vals["LAMINATION_TYPE"]["GLOSSY"].id)
        assign_mat_char(db, mats["RM-BOPP-MATTE"].id, v2_chars["LAMINATION_TYPE"].id, v2_vals["LAMINATION_TYPE"]["MATTE"].id)
        assign_mat_char(db, mats["RM-VALVE-PATCH"].id, v2_chars["VALVE_TYPE"].id, v2_vals["VALVE_TYPE"]["CEMENT_VALVE"].id)
        assign_mat_char(db, mats["RM-HANDLE-TAPE-D"].id, v2_chars["HANDLE_TYPE"].id, v2_vals["HANDLE_TYPE"]["D_CUT"].id)
        assign_mat_char(db, mats["RM-HANDLE-TAPE-LOOP"].id, v2_chars["HANDLE_TYPE"].id, v2_vals["HANDLE_TYPE"]["LOOP"].id)

        # v1 characteristics
        print("[SEED] Creating v1 characteristics and assignment...")
        v1_chars = {}
        v1_vals = {}
        v1_spec = [
            ("WIDTH_MM", "Bag Width (mm)", "Number", ["18", "20", "24"], "mm", True),
            ("LENGTH_MM", "Bag Length (mm)", "Number", ["30", "36", "40"], "mm", True),
            ("GSM", "GSM", "Number", ["50", "60", "75"], "gsm", True),
            ("FABRIC_COLOR", "Fabric Color", "String", ["WHITE", "TRANSPARENT", "BLUE"], None, True),
            ("FABRIC_TYPE", "Fabric Type", "String", ["PP_WOVEN", "BOPP_LAMINATED"], None, True),
            ("UV_COATING", "UV Coating", "String", ["YES", "NO"], None, True),
            ("LAMINATION", "Lamination", "String", ["YES", "NO"], None, True),
            ("LAMINATION_TYPE", "Lamination Type", "String", ["GLOSSY", "MATTE"], None, False),
            ("NUMBER_OF_COLORS", "Number of Colors", "Number", ["1", "2", "4", "6"], None, True),
            ("PRINTING_TYPE", "Printing Type", "String", ["FLEXO", "ROTOGRAVURE"], None, True),
            ("PRINTING_SIDE", "Printing Side", "String", ["SINGLE", "BOTH"], None, True),
            ("HANDLE_TYPE", "Handle Type", "String", ["NONE", "D_CUT", "LOOP"], None, False),
        ]
        for code, name, dtype, values, unit, mandatory in v1_spec:
            ch, vals = create_v1_char(db, code=code, name=name, dtype=dtype, values=values, unit=unit, mandatory=mandatory)
            v1_chars[code] = ch
            v1_vals[code] = vals
        for seq, code in enumerate(v1_chars.keys(), start=1):
            db.add(
                ProductCharacteristic(
                    product_id=mats["FG"].id,
                    char_id=v1_chars[code].id,
                    is_required=(code in required_codes),
                    default_value_id=next(iter(v1_vals[code].values())).id,
                    allow_multiple_values=False,
                    sequence=seq,
                )
            )

        # standard BOM + variants
        print("[SEED] Creating standard BOM and types...")
        std_bom = BOMHeader(
            bom_number="BOM-WOVEN-STD-001",
            revision="A",
            bom_name="Woven Bag Standard Config BOM",
            material_id=mats["FG"].id,
            bom_type="Manufacturing",
            status="Active",
            output_qty=1.0,
            output_uom="BAG",
            is_configurable=True,
            is_primary=True,
            is_active=True,
        )
        db.add(std_bom)
        db.flush()

        var_lam = BOMSelectionVariant(
            bom_id=std_bom.id,
            material_id=mats["FG"].id,
            variant_code="WBG-LAM-HANDLE",
            variant_name="Laminated with D-Cut Handle",
            selections={"LAMINATION": "YES", "LAMINATION_TYPE": "GLOSSY", "HANDLE_TYPE": "D_CUT", "UV_COATING": "YES", "NUMBER_OF_COLORS": "4"},
            is_active=True,
            sequence=1,
            created_by=1,
        )
        var_basic = BOMSelectionVariant(
            bom_id=std_bom.id,
            material_id=mats["FG"].id,
            variant_code="WBG-BASIC-NOLAM",
            variant_name="Basic Non-Laminated",
            selections={"LAMINATION": "NO", "HANDLE_TYPE": "NONE", "UV_COATING": "NO", "NUMBER_OF_COLORS": "2"},
            is_active=True,
            sequence=2,
            created_by=1,
        )
        db.add(var_lam)
        db.add(var_basic)
        db.flush()

        a_fabric = add_std_component(db, bom_id=std_bom.id, is_assembly=True, assembly_name="Fabric Assembly", sequence=10, quantity=1, uom="EA", is_optional=False)
        a_lam = add_std_component(db, bom_id=std_bom.id, is_assembly=True, assembly_name="Lamination Assembly", sequence=20, quantity=1, uom="EA", is_optional=True)
        a_print = add_std_component(db, bom_id=std_bom.id, is_assembly=True, assembly_name="Printing Assembly", sequence=30, quantity=1, uom="EA", is_optional=False)
        a_stitch = add_std_component(db, bom_id=std_bom.id, is_assembly=True, assembly_name="Stitching Assembly", sequence=40, quantity=1, uom="EA", is_optional=False)
        a_pack = add_std_component(db, bom_id=std_bom.id, is_assembly=True, assembly_name="Packaging Assembly", sequence=50, quantity=1, uom="EA", is_optional=False)

        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_fabric.id, component_id=mats["RM-PP-VIRGIN"].id, sequence=101, quantity=1.0, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_fabric.id, component_id=mats["RM-CACO3"].id, sequence=102, quantity=0.05, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_print.id, component_id=mats["RM-SOLVENT"].id, sequence=301, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_stitch.id, component_id=mats["RM-SEW-THREAD"].id, sequence=401, quantity=0.02, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_pack.id, component_id=mats["PM-BALE-STRAP"].id, sequence=501, quantity=1, uom="NOS", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, parent_component_id=a_pack.id, component_id=mats["PM-LABELS"].id, sequence=502, quantity=1, uom="NOS", is_optional=False)

        # laminated variant components
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_fabric.id, component_id=mats["RM-MB-WHITE"].id, sequence=111, quantity=0.015, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_fabric.id, component_id=mats["RM-UV-CHEM"].id, sequence=112, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_lam.id, component_id=mats["RM-BOPP-GLOSSY"].id, sequence=201, quantity=0.06, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_lam.id, component_id=mats["RM-LDPE"].id, sequence=202, quantity=0.03, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_lam.id, component_id=mats["RM-LAM-ADH"].id, sequence=203, quantity=0.02, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_print.id, component_id=mats["RM-INK-RED"].id, sequence=311, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_print.id, component_id=mats["RM-INK-BLUE"].id, sequence=312, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_print.id, component_id=mats["RM-INK-BLACK"].id, sequence=313, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_print.id, component_id=mats["RM-INK-YELLOW"].id, sequence=314, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_lam.id, parent_component_id=a_stitch.id, component_id=mats["RM-HANDLE-TAPE-D"].id, sequence=421, quantity=0.006, uom="KG", is_optional=False)

        # basic variant components
        add_std_component(db, bom_id=std_bom.id, variant_id=var_basic.id, parent_component_id=a_fabric.id, component_id=mats["RM-MB-WHITE"].id, sequence=121, quantity=0.015, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_basic.id, parent_component_id=a_print.id, component_id=mats["RM-INK-BLUE"].id, sequence=321, quantity=0.01, uom="KG", is_optional=False)
        add_std_component(db, bom_id=std_bom.id, variant_id=var_basic.id, parent_component_id=a_print.id, component_id=mats["RM-INK-BLACK"].id, sequence=322, quantity=0.01, uom="KG", is_optional=False)

        # hierarchical BOM
        print("[SEED] Creating hierarchical BOM...")
        hbom = BOMSimple(
            finished_good_id=mats["FG"].id,
            bom_name="Woven Bag Hierarchical BOM",
            version="1.0",
            revision="A",
            status="Active",
            is_active=True,
            output_qty=1.0,
            output_uom="BAG",
            is_primary=True,
        )
        db.add(hbom)
        db.flush()
        h_fabric = add_simple_item(db, bom_id=hbom.id, item_type=ItemType.ASSEMBLY, name="Fabric Assembly", sequence=10, quantity=1, uom="EA", is_optional=False)
        h_lam = add_simple_item(db, bom_id=hbom.id, item_type=ItemType.ASSEMBLY, name="Lamination Assembly", sequence=20, quantity=1, uom="EA", is_optional=True)
        h_print = add_simple_item(db, bom_id=hbom.id, item_type=ItemType.ASSEMBLY, name="Printing Assembly", sequence=30, quantity=1, uom="EA", is_optional=False)
        h_stitch = add_simple_item(db, bom_id=hbom.id, item_type=ItemType.ASSEMBLY, name="Stitching Assembly", sequence=40, quantity=1, uom="EA", is_optional=False)
        h_pack = add_simple_item(db, bom_id=hbom.id, item_type=ItemType.ASSEMBLY, name="Packaging Assembly", sequence=50, quantity=1, uom="EA", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_fabric.id, item_type=ItemType.COMPONENT, material_id=mats["RM-PP-VIRGIN"].id, sequence=101, quantity=1.0, uom="KG", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_fabric.id, item_type=ItemType.COMPONENT, material_id=mats["RM-CACO3"].id, sequence=102, quantity=0.05, uom="KG", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_fabric.id, item_type=ItemType.COMPONENT, material_id=mats["RM-MB-WHITE"].id, sequence=103, quantity=0.015, uom="KG", is_optional=True, characteristic_id=v2_chars["FABRIC_COLOR"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_fabric.id, item_type=ItemType.COMPONENT, material_id=mats["RM-MB-BLUE"].id, sequence=104, quantity=0.015, uom="KG", is_optional=True, characteristic_id=v2_chars["FABRIC_COLOR"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_fabric.id, item_type=ItemType.COMPONENT, material_id=mats["RM-UV-CHEM"].id, sequence=105, quantity=0.01, uom="KG", is_optional=True, characteristic_id=v2_chars["UV_COATING"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_lam.id, item_type=ItemType.COMPONENT, material_id=mats["RM-BOPP-GLOSSY"].id, sequence=201, quantity=0.06, uom="KG", is_optional=True, characteristic_id=v2_chars["LAMINATION_TYPE"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_lam.id, item_type=ItemType.COMPONENT, material_id=mats["RM-BOPP-MATTE"].id, sequence=202, quantity=0.06, uom="KG", is_optional=True, characteristic_id=v2_chars["LAMINATION_TYPE"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_print.id, item_type=ItemType.COMPONENT, material_id=mats["RM-INK-BLACK"].id, sequence=301, quantity=0.01, uom="KG", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_print.id, item_type=ItemType.COMPONENT, material_id=mats["RM-SOLVENT"].id, sequence=302, quantity=0.01, uom="KG", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_stitch.id, item_type=ItemType.COMPONENT, material_id=mats["RM-SEW-THREAD"].id, sequence=401, quantity=0.02, uom="KG", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_stitch.id, item_type=ItemType.COMPONENT, material_id=mats["RM-HANDLE-TAPE-D"].id, sequence=402, quantity=0.006, uom="KG", is_optional=True, characteristic_id=v2_chars["HANDLE_TYPE"].id)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_pack.id, item_type=ItemType.COMPONENT, material_id=mats["PM-BALE-STRAP"].id, sequence=501, quantity=1, uom="NOS", is_optional=False)
        add_simple_item(db, bom_id=hbom.id, parent_id=h_pack.id, item_type=ItemType.COMPONENT, material_id=mats["PM-LABELS"].id, sequence=502, quantity=1, uom="NOS", is_optional=False)

        # super BOM
        print("[SEED] Creating super BOM...")
        sbom = SuperBOM(
            product_id=mats["FG"].id,
            super_bom_number="SBOM-WOVEN-BAG-001",
            version="1.0",
            description="Configurable Super BOM for woven bag manufacturing",
            status="Active",
        )
        db.add(sbom)
        db.flush()
        s_fabric = add_super_component(db, super_bom_id=sbom.id, is_assembly=True, assembly_name="Fabric Assembly", sequence=10, quantity=1, uom="EA", is_optional=False)
        s_lam = add_super_component(db, super_bom_id=sbom.id, is_assembly=True, assembly_name="Lamination Assembly", sequence=20, quantity=1, uom="EA", is_optional=True, dependency_rule="LAMINATION == 'YES'")
        s_print = add_super_component(db, super_bom_id=sbom.id, is_assembly=True, assembly_name="Printing Assembly", sequence=30, quantity=1, uom="EA", is_optional=False)
        s_stitch = add_super_component(db, super_bom_id=sbom.id, is_assembly=True, assembly_name="Stitching Assembly", sequence=40, quantity=1, uom="EA", is_optional=False)
        s_pack = add_super_component(db, super_bom_id=sbom.id, is_assembly=True, assembly_name="Packaging Assembly", sequence=50, quantity=1, uom="EA", is_optional=False)
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_fabric.id, is_assembly=False, material_id=mats["RM-PP-VIRGIN"].id, sequence=101, quantity=1, uom="KG", quantity_formula="(WIDTH_MM * LENGTH_MM * GSM) / 1000000")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_fabric.id, is_assembly=False, material_id=mats["RM-MB-WHITE"].id, sequence=102, quantity=0.015, uom="KG", dependency_rule="FABRIC_COLOR == 'WHITE'")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_fabric.id, is_assembly=False, material_id=mats["RM-CACO3"].id, sequence=103, quantity=0.05, uom="KG")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_lam.id, is_assembly=False, material_id=mats["RM-BOPP-GLOSSY"].id, sequence=201, quantity=0.06, uom="KG", dependency_rule="LAMINATION == 'YES' AND LAMINATION_TYPE == 'GLOSSY'")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_print.id, is_assembly=False, material_id=mats["RM-INK-BLACK"].id, sequence=301, quantity=0.01, uom="KG")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_stitch.id, is_assembly=False, material_id=mats["RM-SEW-THREAD"].id, sequence=401, quantity=0.02, uom="KG")
        add_super_component(db, super_bom_id=sbom.id, parent_id=s_pack.id, is_assembly=False, material_id=mats["PM-BALE-STRAP"].id, sequence=501, quantity=1, uom="NOS")

        db.add(
            BOMConfiguration(
                configuration_code="CFG-WOVEN-SAMPLE-001",
                configuration_name="Sample 20x36 Laminated Printed Bag",
                product_id=mats["FG"].id,
                configuration_data={
                    "WIDTH_MM": 20,
                    "LENGTH_MM": 36,
                    "GSM": 75,
                    "FABRIC_COLOR": "WHITE",
                    "FABRIC_TYPE": "BOPP_LAMINATED",
                    "LAMINATION": "YES",
                    "LAMINATION_TYPE": "GLOSSY",
                    "NUMBER_OF_COLORS": 4,
                    "PRINTING_TYPE": "FLEXO",
                    "PRINTING_SIDE": "SINGLE",
                    "HANDLE_TYPE": "D_CUT",
                    "UV_COATING": "YES",
                },
                is_active=True,
            )
        )

        db.commit()
        print("[SEED] Completed successfully.")
        print(f"  Materials: {db.query(Material).count()}")
        print(f"  v1 Characteristics: {db.query(Characteristic).count()}")
        print(f"  ProductCharacteristic: {db.query(ProductCharacteristic).count()}")
        print(f"  v2 Characteristics: {db.query(GlobalCharacteristic).count()}")
        print(f"  MaterialCharacteristicValues: {db.query(MaterialCharacteristicValue).count()}")
        print(f"  BOMHeader: {db.query(BOMHeader).count()}")
        print(f"  BOMComponent: {db.query(BOMComponent).count()}")
        print(f"  BOMSelectionVariant: {db.query(BOMSelectionVariant).count()}")
        print(f"  BOMSimple: {db.query(BOMSimple).count()}")
        print(f"  BOMItem: {db.query(BOMItem).count()}")
        print(f"  SuperBOM: {db.query(SuperBOM).count()}")
        print(f"  SuperBOMComponent: {db.query(SuperBOMComponent).count()}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
