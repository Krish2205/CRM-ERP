"""Purchasing transitions and stock posting."""
from datetime import datetime
from math import isfinite
from uuid import uuid4

from fastapi import HTTPException

from app.models.inventory import InventoryItem, InventoryTransaction, PurchaseOrder, PurchaseOrderItem
from app.models.material import Material
from app.models.procurement import GoodsReceipt, GoodsReceiptItem, PurchaseRequisition, RequisitionItem, Supplier


def reference(prefix):
    return f"{prefix}-{uuid4().hex[:16].upper()}"


def require_record(db, model, record_id):
    record = db.get(model, record_id)
    if record is None:
        raise HTTPException(404, detail=f"{model.__name__} not found")
    return record


def validate_lines(db, items):
    if not items:
        raise HTTPException(400, detail="At least one material is required")
    for item in items:
        material = require_record(db, Material, item.material_id)
        if not material.is_active:
            raise HTTPException(400, detail="Inactive materials cannot be ordered")
        if not isfinite(item.quantity) or item.quantity <= 0 or not isfinite(item.unit_cost) or item.unit_cost < 0:
            raise HTTPException(400, detail="Invalid quantity or unit cost")


def create_requisition(db, payload):
    validate_lines(db, payload.items)
    record = PurchaseRequisition(reference=reference("PR"), requester=payload.requester, notes=payload.notes,
                                 items=[RequisitionItem(material_id=i.material_id, quantity=i.quantity, unit_cost=i.unit_cost)
                                        for i in payload.items])
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def approve_requisition(db, record_id):
    record = require_record(db, PurchaseRequisition, record_id)
    if record.status != "DRAFT":
        raise HTTPException(400, detail="Only draft requisitions can be approved")
    record.status = "APPROVED"
    db.commit()
    return record


def create_order(db, supplier_id, items, notes=None, requisition_id=None):
    supplier = require_record(db, Supplier, supplier_id)
    if not supplier.is_active:
        raise HTTPException(400, detail="Supplier is inactive")
    requisition = None
    if requisition_id is not None:
        requisition = db.query(PurchaseRequisition).filter_by(id=requisition_id).with_for_update().first()
        if not requisition:
            raise HTTPException(404, detail="Requisition not found")
        if requisition.status != "APPROVED":
            raise HTTPException(400, detail="Approve the requisition before creating an order")
        items = requisition.items
    validate_lines(db, items)
    order = PurchaseOrder(po_number=reference("PO"), supplier_id=supplier.id, supplier_name=supplier.name,
                          requisition_id=requisition_id, notes=notes,
                          items=[PurchaseOrderItem(material_id=i.material_id, quantity=i.quantity, unit_cost=i.unit_cost)
                                 for i in items])
    db.add(order)
    if requisition:
        requisition.status = "ORDERED"
    db.commit()
    db.refresh(order)
    return order


def mark_ordered(db, order_id):
    order = require_record(db, PurchaseOrder, order_id)
    if order.status != "DRAFT":
        raise HTTPException(400, detail="Only draft orders can be marked ordered")
    order.status = "ORDERED"
    db.commit()
    return order


def received_quantities(db, order):
    rows = (db.query(GoodsReceiptItem.purchase_order_item_id, GoodsReceiptItem.quantity)
            .join(GoodsReceipt, GoodsReceipt.id == GoodsReceiptItem.receipt_id)
            .filter(GoodsReceipt.purchase_order_id == order.id).all())
    totals = {}
    for item_id, quantity in rows:
        totals[item_id] = totals.get(item_id, 0) + quantity
    return totals


def receive_order(db, order_id, lines=None, notes=None, allow_draft=False):
    order = db.query(PurchaseOrder).filter_by(id=order_id).with_for_update().first()
    if not order:
        raise HTTPException(404, detail="Purchase order not found")
    allowed = {"ORDERED", "PARTIALLY_RECEIVED"}
    if allow_draft:
        allowed.add("DRAFT")
    if order.status not in allowed:
        raise HTTPException(400, detail="Order is not available for receiving")
    totals = received_quantities(db, order)
    items = {item.id: item for item in order.items}
    if lines is None:
        quantities = {i: item.quantity - totals.get(i, 0) for i, item in items.items()
                      if item.quantity - totals.get(i, 0) > 1e-9}
    else:
        quantities = {}
        for line in lines:
            item_id, qty = line.purchase_order_item_id, line.quantity
            if item_id in quantities or item_id not in items or not isfinite(qty) or qty <= 0:
                raise HTTPException(400, detail="Invalid or duplicate receipt line")
            remaining = items[item_id].quantity - totals.get(item_id, 0)
            if qty > remaining + 1e-9:
                raise HTTPException(400, detail="Receipt exceeds remaining quantity")
            quantities[item_id] = min(qty, remaining)
    if not quantities:
        raise HTTPException(400, detail="No outstanding quantities to receive")
    receipt = GoodsReceipt(reference=reference("GR"), purchase_order_id=order.id, notes=notes,
                           items=[GoodsReceiptItem(purchase_order_item_id=i, quantity=q)
                                  for i, q in quantities.items()])
    db.add(receipt)
    db.flush()
    stocks = {}
    for item_id, qty in quantities.items():
        item = items[item_id]
        stock = stocks.get(item.material_id)
        if stock is None:
            stock = db.query(InventoryItem).filter_by(material_id=item.material_id).with_for_update().first()
        if not stock:
            stock = InventoryItem(material_id=item.material_id, quantity_available=0, quantity_reserved=0, reorder_level=0)
            db.add(stock)
        stocks[item.material_id] = stock
        stock.quantity_available += qty
        db.add(InventoryTransaction(material_id=item.material_id, transaction_type="IN", quantity=qty,
                                    reference_type="GOODS_RECEIPT", reference_id=receipt.id,
                                    notes=f"Received via {order.po_number}"))
        totals[item_id] = totals.get(item_id, 0) + qty
    complete = all(totals.get(i, 0) >= item.quantity - 1e-9 for i, item in items.items())
    order.status = "RECEIVED" if complete else "PARTIALLY_RECEIVED"
    if complete:
        order.received_at = datetime.utcnow()
    db.commit()
    return order
