from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.models.inventory import InventoryItem, InventoryTransaction
from app.models.material import Material


def get_material_stock(db: Session, query: str) -> Optional[Dict[str, Any]]:
    """AI-ready helper: look up live stock for a material by code or name."""
    mat = (
        db.query(Material)
        .filter((Material.code.ilike(f"%{query}%")) | (Material.name.ilike(f"%{query}%")))
        .first()
    )
    if not mat:
        return None
    inv = db.query(InventoryItem).filter(InventoryItem.material_id == mat.id).first()
    avail = inv.quantity_available if inv else 0.0
    res = inv.quantity_reserved if inv else 0.0
    reorder = inv.reorder_level if inv else 0.0
    free = max(0.0, avail - res)
    return {
        "material_id": mat.id,
        "material_code": mat.code,
        "material_name": mat.name,
        "base_uom": mat.base_uom,
        "quantity_available": avail,
        "quantity_reserved": res,
        "free_stock": free,
        "reorder_level": reorder,
        "is_low_stock": free <= reorder,
    }


def get_low_stock_alerts(db: Session) -> List[Dict[str, Any]]:
    """AI-ready helper: return all active materials at or below reorder level."""
    rows = db.query(InventoryItem).join(Material).filter(Material.is_active == True).all()
    alerts = []
    for inv in rows:
        free = max(0.0, (inv.quantity_available or 0.0) - (inv.quantity_reserved or 0.0))
        if free <= (inv.reorder_level or 0.0):
            alerts.append({
                "material_id": inv.material_id,
                "material_code": inv.material.code,
                "material_name": inv.material.name,
                "free_stock": free,
                "reorder_level": inv.reorder_level,
                "base_uom": inv.material.base_uom,
            })
    return alerts


def reserve_for_sales_order(db: Session, sales_order_id: int, material_quantities: Dict[int, float]) -> List[Dict[str, Any]]:
    """Reserve stock for a Sales Order; returns a list of any material shortages."""
    shortages = []
    for mat_id, req_qty in material_quantities.items():
        if req_qty <= 0:
            continue
        inv = db.query(InventoryItem).filter(InventoryItem.material_id == mat_id).first()
        if not inv:
            inv = InventoryItem(material_id=mat_id, quantity_available=0.0, quantity_reserved=0.0, reorder_level=0.0)
            db.add(inv)
            db.flush()

        free = max(0.0, inv.quantity_available - inv.quantity_reserved)
        to_reserve = min(free, req_qty)
        if to_reserve > 0:
            inv.quantity_reserved += to_reserve
            db.add(InventoryTransaction(
                material_id=mat_id,
                transaction_type="RESERVE",
                quantity=to_reserve,
                reference_type="SALES_ORDER",
                reference_id=sales_order_id,
                notes=f"Auto-reserved for Sales Order #{sales_order_id}",
            ))
        if free < req_qty:
            shortages.append({
                "material_id": mat_id,
                "required": req_qty,
                "available": free,
                "shortage": req_qty - free,
            })
    return shortages


def deduct_for_sales_order(db: Session, sales_order_id: int) -> None:
    """Convert reserved stock for a Sales Order into permanent OUT deductions on dispatch/invoice."""
    reserved_txs = (
        db.query(InventoryTransaction)
        .filter(
            InventoryTransaction.reference_type == "SALES_ORDER",
            InventoryTransaction.reference_id == sales_order_id,
            InventoryTransaction.transaction_type == "RESERVE",
        )
        .all()
    )
    for rtx in reserved_txs:
        inv = db.query(InventoryItem).filter(InventoryItem.material_id == rtx.material_id).first()
        if not inv:
            continue
        deduct_qty = min(inv.quantity_available, rtx.quantity)
        inv.quantity_reserved = max(0.0, inv.quantity_reserved - rtx.quantity)
        inv.quantity_available = max(0.0, inv.quantity_available - deduct_qty)
        db.add(InventoryTransaction(
            material_id=rtx.material_id,
            transaction_type="OUT",
            quantity=deduct_qty,
            reference_type="SALES_ORDER",
            reference_id=sales_order_id,
            notes=f"Auto-deducted on dispatch/invoice for Sales Order #{sales_order_id}",
        ))
