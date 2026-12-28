from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.access_control import get_user_permission_codes, has_permission
from app.core.security import get_current_user
from app.db.session import get_db
from app.models.bom import BOMHeader
from app.models.bom_item import BOMSimple
from app.models.crm import CRMLead, CRMCampaign, CRMQuotation, CRMSalesOrder, CRMInvoice
from app.models.material import Material
from app.models.user import User


router = APIRouter()


@router.get("")
def global_search(
    q: str = Query(min_length=2, max_length=120),
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    term = q.strip()
    if len(term) < 2:
        return []
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        return []
    permission_codes = get_user_permission_codes(db, user)
    like = f"%{term}%"
    results = []

    def allowed(module):
        return has_permission(permission_codes, f"{module}:read")

    if allowed("leads"):
        rows = db.query(CRMLead).filter(
            CRMLead.is_active.is_(True),
            or_(CRMLead.name.ilike(like), CRMLead.company.ilike(like), CRMLead.email.ilike(like), CRMLead.phone.ilike(like)),
        ).order_by(CRMLead.updated_at.desc()).limit(6).all()
        results.extend({"type": "Lead", "label": row.name, "detail": row.company or row.email or "Lead", "route": "/leads", "recordId": row.id} for row in rows)

    if allowed("campaigns"):
        rows = db.query(CRMCampaign).filter(
            CRMCampaign.is_active.is_(True),
            or_(CRMCampaign.name.ilike(like), CRMCampaign.campaign_owner.ilike(like), CRMCampaign.type.ilike(like)),
        ).order_by(CRMCampaign.id.desc()).limit(4).all()
        results.extend({"type": "Campaign", "label": row.name, "detail": row.type or row.campaign_owner or "Campaign", "route": "/campaigns", "recordId": row.id} for row in rows)

    if allowed("quotations"):
        rows = db.query(CRMQuotation).filter(
            CRMQuotation.is_active.is_(True),
            or_(CRMQuotation.quote_number.ilike(like), CRMQuotation.name.ilike(like), CRMQuotation.reference_number.ilike(like)),
        ).order_by(CRMQuotation.created_at.desc()).limit(5).all()
        results.extend({"type": "Quotation", "label": row.quote_number or row.name or f"Quotation {row.id}", "detail": row.name or row.status or "Quotation", "route": "/quotations", "recordId": row.id} for row in rows)

    if allowed("quotations"):
        rows = db.query(CRMSalesOrder).filter(
            or_(CRMSalesOrder.sales_order_number.ilike(like), CRMSalesOrder.purchase_order_number.ilike(like)),
        ).order_by(CRMSalesOrder.id.desc()).limit(4).all()
        results.extend({"type": "Sales order", "label": row.sales_order_number or f"Sales order {row.id}", "detail": row.purchase_order_number or row.status or "Sales order", "route": "/sales-orders", "recordId": row.id} for row in rows)

    if allowed("invoices"):
        rows = db.query(CRMInvoice).filter(CRMInvoice.invoice_number.ilike(like)).order_by(CRMInvoice.created_at.desc()).limit(4).all()
        results.extend({"type": "Invoice", "label": row.invoice_number or f"Invoice {row.id}", "detail": row.status or "Invoice", "route": "/invoices", "recordId": row.id} for row in rows)

    if allowed("materials"):
        rows = db.query(Material).filter(
            Material.is_active.is_(True),
            or_(Material.code.ilike(like), Material.name.ilike(like), Material.category.ilike(like)),
        ).order_by(Material.code).limit(5).all()
        results.extend({"type": "Material", "label": row.code, "detail": row.name or row.category or "Material", "route": "/materials", "recordId": row.id} for row in rows)

    if allowed("bom"):
        headers = db.query(BOMHeader).filter(or_(BOMHeader.bom_number.ilike(like), BOMHeader.bom_name.ilike(like))).order_by(BOMHeader.id.desc()).limit(4).all()
        results.extend({"type": "BOM", "label": row.bom_number, "detail": row.bom_name or "Bill of materials", "route": "/bom", "recordId": row.id} for row in headers)
        simple = db.query(BOMSimple).filter(or_(BOMSimple.bom_name.ilike(like), BOMSimple.description.ilike(like))).order_by(BOMSimple.id.desc()).limit(3).all()
        results.extend({"type": "BOM", "label": row.bom_name or f"BOM {row.id}", "detail": row.description or row.status or "Bill of materials", "route": "/bom", "recordId": row.id} for row in simple)

    return results[:30]
