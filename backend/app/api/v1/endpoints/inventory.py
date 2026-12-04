import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.material import Material
from app.models.inventory import InventoryItem, InventoryTransaction, PurchaseOrder, PurchaseOrderItem
from app.schemas.inventory import (
    InventoryAdjustRequest,
    InventoryItemResponse,
    InventoryTransactionResponse,
    PurchaseOrderCreate,
    PurchaseOrderItemResponse,
    PurchaseOrderResponse,
)
from app.services.inventory_service import get_low_stock_alerts, get_material_stock

router = APIRouter()


def _to_item_response(item: InventoryItem, material: Material) -> InventoryItemResponse:
    free = max(0.0, (item.quantity_available or 0.0) - (item.quantity_reserved or 0.0))
    return InventoryItemResponse(
        id=item.id,
        material_id=material.id,
        material_code=material.code,
        material_name=material.name,
        material_type=material.material_type,
        base_uom=material.base_uom,
        quantity_available=item.quantity_available,
        quantity_reserved=item.quantity_reserved,
        free_stock=free,
        reorder_level=item.reorder_level,
        is_low_stock=free <= (item.reorder_level or 0.0),
        warehouse_location=item.warehouse_location,
        updated_at=item.updated_at,
    )


@router.get("/", response_model=List[InventoryItemResponse])
def list_inventory(db: Session = Depends(get_db)):
    """Return live stock levels for all active materials."""
    materials = db.query(Material).filter(Material.is_active == True).order_by(Material.code).all()
    existing = {
        inv.material_id: inv
        for inv in db.query(InventoryItem).all()
    }

    results = []
    created_any = False
    for mat in materials:
        inv = existing.get(mat.id)
        if not inv:
            inv = InventoryItem(material_id=mat.id, quantity_available=0.0, quantity_reserved=0.0, reorder_level=0.0)
            db.add(inv)
            created_any = True
        results.append((inv, mat))

    if created_any:
        db.commit()
        for inv, _ in results:
            db.refresh(inv)

    return [_to_item_response(inv, mat) for inv, mat in results]


@router.post("/adjust", response_model=InventoryItemResponse)
def adjust_inventory(payload: InventoryAdjustRequest, db: Session = Depends(get_db)):
    """Adjust stock (IN, OUT, RESERVE, RELEASE, ADJUST) and record a transaction."""
    material = db.query(Material).filter(Material.id == payload.material_id).first()
    if not material:
        raise HTTPException(status_code=404, detail="Material not found")

    inv = db.query(InventoryItem).filter(InventoryItem.material_id == payload.material_id).first()
    if not inv:
        inv = InventoryItem(material_id=payload.material_id, quantity_available=0.0, quantity_reserved=0.0, reorder_level=0.0)
        db.add(inv)
        db.flush()

    qty = payload.quantity
    tx_type = payload.transaction_type

    if tx_type == "IN":
        inv.quantity_available += qty
    elif tx_type == "OUT":
        if inv.quantity_available < qty:
            raise HTTPException(status_code=400, detail="Insufficient available stock for outward movement")
        inv.quantity_available -= qty
    elif tx_type == "RESERVE":
        free = inv.quantity_available - inv.quantity_reserved
        if free < qty:
            raise HTTPException(status_code=400, detail="Insufficient free stock to reserve")
        inv.quantity_reserved += qty
    elif tx_type == "RELEASE":
        if inv.quantity_reserved < qty:
            raise HTTPException(status_code=400, detail="Cannot release more than reserved quantity")
        inv.quantity_reserved -= qty
    elif tx_type == "ADJUST":
        inv.quantity_available = qty

    if payload.reorder_level is not None:
        inv.reorder_level = payload.reorder_level
    if payload.warehouse_location is not None:
        inv.warehouse_location = payload.warehouse_location

    tx = InventoryTransaction(
        material_id=payload.material_id,
        transaction_type=tx_type,
        quantity=qty,
        reference_type=payload.reference_type,
        reference_id=payload.reference_id,
        notes=payload.notes,
    )
    db.add(tx)
    db.commit()
    db.refresh(inv)

    return _to_item_response(inv, material)


@router.get("/transactions", response_model=List[InventoryTransactionResponse])
def list_transactions(limit: int = 50, db: Session = Depends(get_db)):
    """Return recent inventory stock movements."""
    rows = (
        db.query(InventoryTransaction)
        .order_by(InventoryTransaction.created_at.desc(), InventoryTransaction.id.desc())
        .limit(limit)
        .all()
    )
    return [
        InventoryTransactionResponse(
            id=tx.id,
            material_id=tx.material_id,
            material_code=tx.material.code if tx.material else "",
            material_name=tx.material.name if tx.material else None,
            transaction_type=tx.transaction_type,
            quantity=tx.quantity,
            reference_type=tx.reference_type,
            reference_id=tx.reference_id,
            notes=tx.notes,
            created_at=tx.created_at,
        )
        for tx in rows
    ]


@router.get("/alerts")
def low_stock_alerts(db: Session = Depends(get_db)):
    """AI & UI helper: return materials at or below reorder level."""
    return get_low_stock_alerts(db)


@router.get("/lookup")
def lookup_material_stock(q: str, db: Session = Depends(get_db)):
    """AI & UI helper: look up stock by material code or name."""
    res = get_material_stock(db, q)
    if not res:
        raise HTTPException(status_code=404, detail="Material not found")
    return res


def _to_po_response(po: PurchaseOrder) -> PurchaseOrderResponse:
    return PurchaseOrderResponse(
        id=po.id,
        po_number=po.po_number,
        supplier_name=po.supplier_name,
        status=po.status,
        notes=po.notes,
        created_at=po.created_at,
        received_at=po.received_at,
        items=[
            PurchaseOrderItemResponse(
                id=it.id,
                material_id=it.material_id,
                material_code=it.material.code if it.material else "",
                material_name=it.material.name if it.material else None,
                quantity=it.quantity,
                unit_cost=it.unit_cost,
            )
            for it in po.items
        ],
    )


@router.get("/purchase-orders", response_model=List[PurchaseOrderResponse])
def list_purchase_orders(db: Session = Depends(get_db)):
    pos = db.query(PurchaseOrder).order_by(PurchaseOrder.created_at.desc()).all()
    return [_to_po_response(po) for po in pos]


@router.post("/purchase-orders", response_model=PurchaseOrderResponse)
def create_purchase_order(payload: PurchaseOrderCreate, db: Session = Depends(get_db)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Purchase order must have at least one item")
    count = db.query(PurchaseOrder).count() + 1
    po_number = f"PO-{datetime.datetime.utcnow().strftime('%Y%m%d')}-{count:03d}"
    po = PurchaseOrder(
        po_number=po_number,
        supplier_name=payload.supplier_name,
        status="DRAFT",
        notes=payload.notes,
    )
    db.add(po)
    db.flush()
    for item in payload.items:
        db.add(PurchaseOrderItem(
            purchase_order_id=po.id,
            material_id=item.material_id,
            quantity=item.quantity,
            unit_cost=item.unit_cost,
        ))
    db.commit()
    db.refresh(po)
    return _to_po_response(po)


@router.post("/purchase-orders/{po_id}/receive", response_model=PurchaseOrderResponse)
def receive_purchase_order(po_id: int, db: Session = Depends(get_db)):
    """Mark a Purchase Order as RECEIVED and automatically add IN stock."""
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if po.status == "RECEIVED":
        raise HTTPException(status_code=400, detail="Purchase order already received")

    for item in po.items:
        inv = db.query(InventoryItem).filter(InventoryItem.material_id == item.material_id).first()
        if not inv:
            inv = InventoryItem(material_id=item.material_id, quantity_available=0.0, quantity_reserved=0.0, reorder_level=0.0)
            db.add(inv)
            db.flush()
        inv.quantity_available += item.quantity
        db.add(InventoryTransaction(
            material_id=item.material_id,
            transaction_type="IN",
            quantity=item.quantity,
            reference_type="PURCHASE_ORDER",
            reference_id=po.id,
            notes=f"Received via {po.po_number}",
        ))

    po.status = "RECEIVED"
    po.received_at = datetime.datetime.utcnow()
    db.commit()
    db.refresh(po)
    return _to_po_response(po)
