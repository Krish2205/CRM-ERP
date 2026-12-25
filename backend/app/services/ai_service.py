import datetime
import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, List
from dotenv import load_dotenv
from sqlalchemy.orm import Session

from app.models.inventory import InventoryItem, InventoryTransaction, PurchaseOrder, PurchaseOrderItem
from app.models.material import Material
from app.services.inventory_service import get_low_stock_alerts, get_material_stock

load_dotenv()


TOOL_DECLARATIONS = [
    {
        "name": "get_low_stock_alerts",
        "description": "Get all active materials that are at or below their reorder level.",
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "get_material_stock",
        "description": "Look up live stock levels for a material by its code or name.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"query": {"type": "STRING", "description": "Material code or name"}},
            "required": ["query"],
        },
    },
    {
        "name": "adjust_inventory_stock",
        "description": "Create or update inventory stock for a material (IN, OUT, RESERVE, RELEASE, ADJUST).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "material_code": {"type": "STRING", "description": "Material code, e.g. RM-001"},
                "transaction_type": {"type": "STRING", "enum": ["IN", "OUT", "RESERVE", "RELEASE", "ADJUST"]},
                "quantity": {"type": "NUMBER", "description": "Quantity to adjust"},
                "notes": {"type": "STRING", "description": "Optional reason"},
            },
            "required": ["material_code", "transaction_type", "quantity"],
        },
    },
    {
        "name": "create_purchase_order",
        "description": "Create a new Purchase Order (PO) for a material.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "material_code": {"type": "STRING", "description": "Material code"},
                "quantity": {"type": "NUMBER", "description": "Order quantity"},
                "supplier_name": {"type": "STRING", "description": "Supplier name"},
            },
            "required": ["material_code", "quantity"],
        },
    },
    {
        "name": "list_leads",
        "description": "List recent CRM leads.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"limit": {"type": "INTEGER", "description": "Max leads to return"}},
        },
    },
    {
        "name": "create_lead",
        "description": "Create a new CRM lead.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "name": {"type": "STRING", "description": "Lead contact name"},
                "company": {"type": "STRING", "description": "Company name"},
                "email": {"type": "STRING", "description": "Email address"},
                "phone": {"type": "STRING", "description": "Phone number"},
                "status": {"type": "STRING", "description": "Lead status, e.g. New, Qualified"},
            },
            "required": ["name"],
        },
    },
    {
        "name": "update_lead_status",
        "description": "Update the status of an existing CRM lead by ID or name.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "lead_id": {"type": "INTEGER", "description": "Lead ID"},
                "status": {"type": "STRING", "description": "New status"},
            },
            "required": ["lead_id", "status"],
        },
    },
    {
        "name": "delete_lead",
        "description": "Delete a CRM lead by ID.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"lead_id": {"type": "INTEGER", "description": "Lead ID to delete"}},
            "required": ["lead_id"],
        },
    },
    {
        "name": "get_dashboard_summary",
        "description": "Get an executive summary of leads, quotations, sales orders, and low-stock alerts.",
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "list_quotations",
        "description": "List recent CRM quotations.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"limit": {"type": "INTEGER", "description": "Max quotations to return"}},
        },
    },
    {
        "name": "list_sales_orders",
        "description": "List recent Sales Orders.",
        "parameters": {
            "type": "OBJECT",
            "properties": {"limit": {"type": "INTEGER", "description": "Max sales orders to return"}},
        },
    },
    {
        "name": "list_materials",
        "description": "List active materials (RM, SF, FG).",
        "parameters": {
            "type": "OBJECT",
            "properties": {"limit": {"type": "INTEGER", "description": "Max materials to return"}},
        },
    },
]


def _execute_tool(db: Session, name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    """Execute a declared tool against the live database."""
    if name == "get_low_stock_alerts":
        return {"alerts": get_low_stock_alerts(db)}

    if name == "get_material_stock":
        res = get_material_stock(db, args.get("query", ""))
        return res or {"error": "Material not found"}

    if name == "adjust_inventory_stock":
        code = args["material_code"]
        mat = db.query(Material).filter(Material.code.ilike(code)).first()
        if not mat:
            return {"error": f"Material '{code}' not found"}
        inv = db.query(InventoryItem).filter(InventoryItem.material_id == mat.id).first()
        if not inv:
            inv = InventoryItem(material_id=mat.id, quantity_available=0.0, quantity_reserved=0.0, reorder_level=0.0)
            db.add(inv)
            db.flush()
        qty = float(args["quantity"])
        tx_type = args["transaction_type"]
        if tx_type == "IN":
            inv.quantity_available += qty
        elif tx_type == "OUT":
            if inv.quantity_available < qty:
                return {"error": "Insufficient available stock"}
            inv.quantity_available -= qty
        elif tx_type == "RESERVE":
            if (inv.quantity_available - inv.quantity_reserved) < qty:
                return {"error": "Insufficient free stock"}
            inv.quantity_reserved += qty
        elif tx_type == "RELEASE":
            inv.quantity_reserved = max(0.0, inv.quantity_reserved - qty)
        elif tx_type == "ADJUST":
            inv.quantity_available = qty
        db.add(InventoryTransaction(
            material_id=mat.id,
            transaction_type=tx_type,
            quantity=qty,
            reference_type="AI_COPILOT",
            notes=args.get("notes") or "Adjusted by AI Copilot",
        ))
        db.commit()
        return {"status": "success", "material_code": mat.code, "quantity_available": inv.quantity_available}

    if name == "create_purchase_order":
        code = args["material_code"]
        mat = db.query(Material).filter(Material.code.ilike(code)).first()
        if not mat:
            return {"error": f"Material '{code}' not found"}
        count = db.query(PurchaseOrder).count() + 1
        po_number = f"PO-{datetime.datetime.utcnow().strftime('%Y%m%d')}-{count:03d}"
        po = PurchaseOrder(
            po_number=po_number,
            supplier_name=args.get("supplier_name") or "Default Supplier",
            status="DRAFT",
            notes="Created by AI Copilot",
        )
        db.add(po)
        db.flush()
        db.add(PurchaseOrderItem(
            purchase_order_id=po.id,
            material_id=mat.id,
            quantity=float(args["quantity"]),
            unit_cost=0.0,
        ))
        db.commit()
        return {"status": "created", "po_number": po_number, "material_code": mat.code, "quantity": args["quantity"]}

    if name in ("list_leads", "create_lead", "update_lead_status", "delete_lead"):
        from app.main import CRMLead
        if name == "list_leads":
            limit = int(args.get("limit") or 10)
            rows = db.query(CRMLead).order_by(CRMLead.id.desc()).limit(limit).all()
            return {"leads": [{"id": r.id, "name": r.name, "company": r.company, "status": r.status} for r in rows]}
        if name == "create_lead":
            lead = CRMLead(
                name=args["name"],
                company=args.get("company", ""),
                email=args.get("email", ""),
                phone=args.get("phone", ""),
                status=args.get("status", "New"),
            )
            db.add(lead)
            db.commit()
            db.refresh(lead)
            return {"status": "created", "id": lead.id, "name": lead.name}
        if name == "update_lead_status":
            lead = db.query(CRMLead).get(int(args["lead_id"]))
            if not lead:
                return {"error": "Lead not found"}
            lead.status = args["status"]
            db.commit()
            return {"status": "updated", "id": lead.id, "new_status": lead.status}
        if name == "delete_lead":
            lead = db.query(CRMLead).get(int(args["lead_id"]))
            if not lead:
                return {"error": "Lead not found"}
            db.delete(lead)
            db.commit()
            return {"status": "deleted", "id": args["lead_id"]}

    if name == "get_dashboard_summary":
        from app.main import CRMLead, CRMQuotation, CRMSalesOrder
        return {
            "total_leads": db.query(CRMLead).count(),
            "total_quotations": db.query(CRMQuotation).count(),
            "total_sales_orders": db.query(CRMSalesOrder).count(),
            "low_stock_alerts_count": len(get_low_stock_alerts(db)),
        }

    if name == "list_quotations":
        from app.main import CRMQuotation
        limit = int(args.get("limit") or 10)
        rows = db.query(CRMQuotation).order_by(CRMQuotation.id.desc()).limit(limit).all()
        return {"quotations": [{"id": r.id, "quote_number": r.quote_number, "customer": r.customer_name, "total": r.total, "status": r.status} for r in rows]}

    if name == "list_sales_orders":
        from app.main import CRMSalesOrder
        limit = int(args.get("limit") or 10)
        rows = db.query(CRMSalesOrder).order_by(CRMSalesOrder.id.desc()).limit(limit).all()
        return {"sales_orders": [{"id": r.id, "so_number": r.sales_order_number, "customer": r.customer_name, "total": r.total, "status": r.status} for r in rows]}

    if name == "list_materials":
        limit = int(args.get("limit") or 20)
        rows = db.query(Material).filter(Material.is_active == True).order_by(Material.code).limit(limit).all()
        return {"materials": [{"id": m.id, "code": m.code, "name": m.name, "type": m.material_type, "uom": m.base_uom} for m in rows]}

    return {"error": f"Unknown tool: {name}"}


def _call_gemini(api_key: str, model: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def chat_with_assistant(
    db: Session,
    message: str,
    history: List[Dict[str, str]] | None = None,
) -> Dict[str, Any]:
    """Chat with Gemini using live function calling for CRUD actions and suggestions."""
    api_key = os.getenv("AI_API_KEY", "").strip()
    model = os.getenv("AI_MODEL", "gemini-2.5-flash").strip()

    if not api_key or api_key == "your-gemini-api-key-here":
        return {
            "reply": "Please set `AI_API_KEY` in `backend/.env` to enable the AI Agent.",
            "provider": "unconfigured",
        }

    system_prompt = (
        "You are the BOPP ERP & CRM AI Agent. You can read live data AND perform create, update, "
        "and delete actions using your tools. Always confirm what action you took, and proactively "
        "give 1-2 helpful next-step suggestions."
    )

    contents = []
    for h in (history or [])[-8:]:
        role = "model" if h.get("role") == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": h.get("content", "")}]})
    contents.append({"role": "user", "parts": [{"text": message}]})

    payload: Dict[str, Any] = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "tools": [{"functionDeclarations": TOOL_DECLARATIONS}],
    }

    try:
        for _ in range(3):
            data = _call_gemini(api_key, model, payload)
            candidate = data.get("candidates", [{}])[0]
            parts = candidate.get("content", {}).get("parts", [])
            fn_calls = [p["functionCall"] for p in parts if "functionCall" in p]

            if not fn_calls:
                text = "".join(p.get("text", "") for p in parts) or "Done."
                return {"reply": text, "provider": model}

            contents.append({"role": "model", "parts": parts})
            fn_responses = []
            for fc in fn_calls:
                result = _execute_tool(db, fc["name"], fc.get("args", {}))
                fn_responses.append({
                    "functionResponse": {
                        "name": fc["name"],
                        "response": {"result": result},
                    }
                })
            contents.append({"role": "user", "parts": fn_responses})
            payload["contents"] = contents

        return {"reply": "Completed requested actions.", "provider": model}
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8", errors="ignore")
        return {"reply": f"AI provider error ({e.code}): {err_body[:200]}", "provider": "error"}
    except Exception as e:
        return {"reply": f"Could not reach AI provider: {str(e)}", "provider": "error"}
