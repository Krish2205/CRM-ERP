"""Procurement workspace endpoints."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.inventory import PurchaseOrder
from app.models.procurement import GoodsReceipt, PurchaseRequisition, Supplier
from app.services import procurement_service as service

router = APIRouter()


class SupplierInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    contact_name: str | None = Field(default=None, max_length=200)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=50)
    notes: str | None = None
    is_active: bool = True


class LineInput(BaseModel):
    material_id: int
    quantity: float = Field(gt=0, allow_inf_nan=False)
    unit_cost: float = Field(default=0, ge=0, allow_inf_nan=False)


class RequisitionInput(BaseModel):
    requester: str = Field(min_length=1, max_length=200)
    notes: str | None = None
    items: list[LineInput] = Field(min_length=1)


class OrderInput(BaseModel):
    supplier_id: int
    notes: str | None = None
    items: list[LineInput] = Field(min_length=1)


class SupplierSelection(BaseModel):
    supplier_id: int


class ReceiptLine(BaseModel):
    purchase_order_item_id: int
    quantity: float = Field(gt=0, allow_inf_nan=False)


class ReceiptInput(BaseModel):
    items: list[ReceiptLine] = Field(min_length=1)
    notes: str | None = None


def supplier_data(s):
    return {k: getattr(s, k) for k in ("id", "name", "contact_name", "email", "phone", "notes", "is_active", "created_at")}


def line_data(i):
    return {"id": i.id, "material_id": i.material_id, "material_code": i.material.code if i.material else "",
            "material_name": i.material.name if i.material else "", "quantity": i.quantity, "unit_cost": i.unit_cost}


def requisition_data(r):
    return {"id": r.id, "reference": r.reference, "requester": r.requester, "status": r.status,
            "notes": r.notes, "created_at": r.created_at, "items": [line_data(i) for i in r.items]}


def order_data(db, order):
    received = service.received_quantities(db, order)
    if order.status == "RECEIVED" and not received:
        received = {i.id: i.quantity for i in order.items}
    return {"id": order.id, "po_number": order.po_number, "supplier_name": order.supplier_name,
            "supplier_id": order.supplier_id, "requisition_id": order.requisition_id, "status": order.status,
            "notes": order.notes, "created_at": order.created_at, "received_at": order.received_at,
            "items": [{**line_data(i), "received_quantity": received.get(i.id, 0)} for i in order.items]}


@router.get("/suppliers")
def list_suppliers(db: Session = Depends(get_db)):
    return [supplier_data(s) for s in db.query(Supplier).order_by(Supplier.name).all()]


@router.post("/suppliers", status_code=201)
def create_supplier(payload: SupplierInput, db: Session = Depends(get_db)):
    supplier = Supplier(**payload.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier_data(supplier)


@router.put("/suppliers/{supplier_id}")
def update_supplier(supplier_id: int, payload: SupplierInput, db: Session = Depends(get_db)):
    supplier = service.require_record(db, Supplier, supplier_id)
    for key, value in payload.model_dump().items():
        setattr(supplier, key, value)
    db.commit()
    return supplier_data(supplier)


@router.get("/requisitions")
def list_requisitions(db: Session = Depends(get_db)):
    return [requisition_data(r) for r in db.query(PurchaseRequisition).order_by(PurchaseRequisition.id.desc()).all()]


@router.post("/requisitions", status_code=201)
def create_requisition(payload: RequisitionInput, db: Session = Depends(get_db)):
    return requisition_data(service.create_requisition(db, payload))


@router.post("/requisitions/{record_id}/approve")
def approve_requisition(record_id: int, db: Session = Depends(get_db)):
    return requisition_data(service.approve_requisition(db, record_id))


@router.post("/requisitions/{record_id}/create-order", status_code=201)
def convert_requisition(record_id: int, payload: SupplierSelection, db: Session = Depends(get_db)):
    order = service.create_order(db, payload.supplier_id, None, requisition_id=record_id)
    return order_data(db, order)


@router.get("/orders")
def list_orders(db: Session = Depends(get_db)):
    return [order_data(db, o) for o in db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()]


@router.post("/orders", status_code=201)
def create_order(payload: OrderInput, db: Session = Depends(get_db)):
    return order_data(db, service.create_order(db, payload.supplier_id, payload.items, payload.notes))


@router.post("/orders/{order_id}/order")
def mark_ordered(order_id: int, db: Session = Depends(get_db)):
    return order_data(db, service.mark_ordered(db, order_id))


@router.post("/orders/{order_id}/receipts", status_code=201)
def receive_order(order_id: int, payload: ReceiptInput, db: Session = Depends(get_db)):
    return order_data(db, service.receive_order(db, order_id, payload.items, payload.notes))


@router.get("/receipts")
def list_receipts(db: Session = Depends(get_db)):
    return [{"id": r.id, "reference": r.reference, "purchase_order_id": r.purchase_order_id,
             "received_at": r.received_at, "notes": r.notes,
             "items": [{"purchase_order_item_id": i.purchase_order_item_id, "quantity": i.quantity} for i in r.items]}
            for r in db.query(GoodsReceipt).order_by(GoodsReceipt.id.desc()).all()]
