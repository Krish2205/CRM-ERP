import unittest
from types import SimpleNamespace

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.db.model_registry  # noqa: F401
from app.db.base import Base
from app.models.inventory import InventoryItem, InventoryTransaction
from app.models.material import Material
from app.models.procurement import GoodsReceipt, Supplier
from app.services import procurement_service as service


class ProcurementTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()
        self.material = Material(code="TEST", name="Test material", material_type="RM", base_uom="KG")
        self.supplier = Supplier(name="Test supplier")
        self.db.add_all([self.material, self.supplier])
        self.db.commit()
        self.line = SimpleNamespace(material_id=self.material.id, quantity=10, unit_cost=2)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_requisition_to_partial_and_final_receipt(self):
        req = service.create_requisition(self.db, SimpleNamespace(requester="Buyer", notes=None, items=[self.line]))
        with self.assertRaises(HTTPException):
            service.create_order(self.db, self.supplier.id, None, requisition_id=req.id)
        service.approve_requisition(self.db, req.id)
        order = service.create_order(self.db, self.supplier.id, None, requisition_id=req.id)
        self.assertEqual(req.status, "ORDERED")
        with self.assertRaises(HTTPException):
            service.create_order(self.db, self.supplier.id, None, requisition_id=req.id)
        service.mark_ordered(self.db, order.id)
        line_id = order.items[0].id
        service.receive_order(self.db, order.id, [SimpleNamespace(purchase_order_item_id=line_id, quantity=4)])
        self.assertEqual(order.status, "PARTIALLY_RECEIVED")
        with self.assertRaises(HTTPException):
            service.receive_order(self.db, order.id, [SimpleNamespace(purchase_order_item_id=line_id, quantity=7)])
        service.receive_order(self.db, order.id, allow_draft=True)
        self.assertEqual(order.status, "RECEIVED")
        with self.assertRaises(HTTPException):
            service.receive_order(self.db, order.id, allow_draft=True)
        self.assertEqual(self.db.query(InventoryItem).one().quantity_available, 10)
        self.assertEqual(self.db.query(InventoryTransaction).count(), 2)
        self.assertEqual(self.db.query(GoodsReceipt).count(), 2)

    def test_draft_legacy_receipt_and_invalid_lines(self):
        order = service.create_order(self.db, self.supplier.id, [self.line])
        with self.assertRaises(HTTPException):
            service.receive_order(self.db, order.id)
        service.receive_order(self.db, order.id, allow_draft=True)
        self.assertEqual(order.status, "RECEIVED")
        with self.assertRaises(HTTPException):
            service.create_order(self.db, self.supplier.id, [SimpleNamespace(material_id=self.material.id, quantity=-1, unit_cost=0)])

    def test_repeated_material_lines_share_stock_record(self):
        order = service.create_order(self.db, self.supplier.id, [self.line, self.line])
        service.receive_order(self.db, order.id, allow_draft=True)
        self.assertEqual(self.db.query(InventoryItem).count(), 1)
        self.assertEqual(self.db.query(InventoryItem).one().quantity_available, 20)


if __name__ == "__main__":
    unittest.main()
