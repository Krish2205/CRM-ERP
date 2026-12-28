from typing import Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session

from app.models.access_control import Permission, Role, RolePermission, UserRole
from app.models.user import User


PermissionCode = str


MODULES = [
    "dashboard",
    "leads",
    "campaigns",
    "quotations",
    "invoices",
    "materials",
    "bom",
    "config",
    "users",
    "auth",
    "workspace",
    "custom_fields",
    "activities",
    "workflows",
    "search",
    "data_imports",
    "integrations",
]

ACTIONS = ["read", "create", "update", "delete", "manage"]


DEFAULT_PERMISSION_DESCRIPTIONS: Dict[str, str] = {
    "dashboard:read": "Read dashboard and KPIs",
    "leads:read": "Read leads",
    "leads:create": "Create leads",
    "leads:update": "Update leads",
    "leads:delete": "Delete leads",
    "campaigns:read": "Read campaigns",
    "campaigns:create": "Create campaigns",
    "campaigns:update": "Update campaigns",
    "campaigns:delete": "Delete campaigns",
    "quotations:read": "Read quotations",
    "quotations:create": "Create quotations",
    "quotations:update": "Update quotations",
    "quotations:delete": "Delete quotations",
    "invoices:read": "Read invoices",
    "invoices:create": "Create invoices",
    "invoices:update": "Update invoices",
    "invoices:delete": "Delete invoices",
    "materials:read": "Read materials",
    "materials:create": "Create materials",
    "materials:update": "Update materials",
    "materials:delete": "Delete materials",
    "bom:read": "Read BOM data",
    "bom:create": "Create BOM data",
    "bom:update": "Update BOM data",
    "bom:delete": "Delete BOM data",
    "config:read": "Read configuration",
    "config:create": "Create configuration",
    "config:update": "Update configuration",
    "config:delete": "Delete configuration",
    "users:read": "Read user and role assignments",
    "users:update": "Update user and role assignments",
    "auth:manage": "Manage auth settings (SSO/RBAC)",
    "workspace:read": "Read workspace preferences",
    "workspace:update": "Update workspace preferences",
    "custom_fields:read": "Read custom field definitions and values",
    "custom_fields:create": "Create custom field definitions",
    "custom_fields:update": "Update custom field definitions and values",
    "custom_fields:delete": "Delete custom field definitions",
    "activities:read": "Read record activities and reminders",
    "activities:create": "Create record activities and reminders",
    "activities:update": "Update record activities and reminders",
    "activities:delete": "Delete record activities and reminders",
    "workflows:read": "Read workflow pipelines and rules",
    "workflows:create": "Create workflow pipelines and rules",
    "workflows:update": "Update workflow pipelines and rules",
    "workflows:delete": "Delete workflow pipelines and rules",
    "search:read": "Search records the user can access",
    "data_imports:read": "View owned data import jobs",
    "data_imports:create": "Create data import jobs",
    "integrations:read": "View API credentials and webhook delivery logs",
    "integrations:manage": "Manage API credentials and webhook subscriptions",
}


def _all_default_permission_codes() -> Set[str]:
    perms: Set[str] = set()
    for module in MODULES:
        for action in ACTIONS:
            code = f"{module}:{action}"
            perms.add(code)
    # Keep explicit descriptions authoritative but allow broad defaults.
    perms.update(DEFAULT_PERMISSION_DESCRIPTIONS.keys())
    return perms


def seed_rbac_defaults(db: Session, admin_user: Optional[User]) -> None:
    codes = _all_default_permission_codes()

    existing = {
        p.code: p for p in db.query(Permission).filter(Permission.code.in_(list(codes))).all()
    }
    for code in sorted(codes):
        if code in existing:
            continue
        module, action = code.split(":", 1)
        db.add(
            Permission(
                code=code,
                module=module,
                action=action,
                description=DEFAULT_PERMISSION_DESCRIPTIONS.get(code),
            )
        )
    db.flush()

    roles = {r.name: r for r in db.query(Role).filter(Role.name.in_(["admin", "manager", "viewer"])).all()}

    if "admin" not in roles:
        roles["admin"] = Role(name="admin", description="Full system access", is_system=True)
        db.add(roles["admin"])
    if "manager" not in roles:
        roles["manager"] = Role(
            name="manager",
            description="Operational access for CRM and manufacturing modules",
            is_system=True,
        )
        db.add(roles["manager"])
    if "viewer" not in roles:
        roles["viewer"] = Role(name="viewer", description="Read-only access", is_system=True)
        db.add(roles["viewer"])
    db.flush()

    all_permissions = {p.code: p for p in db.query(Permission).all()}
    manager_codes = {
        c
        for c in all_permissions
        if c.endswith(":read")
        or c in {
            "leads:create",
            "leads:update",
            "campaigns:create",
            "campaigns:update",
            "quotations:create",
            "quotations:update",
            "invoices:create",
            "invoices:update",
            "materials:create",
            "materials:update",
            "bom:create",
            "bom:update",
            "config:update",
            "custom_fields:update",
            "activities:create",
            "activities:update",
            "activities:delete",
            "workflows:create",
            "workflows:update",
            "workflows:delete",
            "data_imports:create",
            "integrations:read",
        }
    }
    viewer_codes = {c for c in all_permissions if c.endswith(":read")}

    role_grants: Dict[str, Set[str]] = {
        "admin": set(all_permissions.keys()),
        "manager": manager_codes,
        "viewer": viewer_codes,
    }

    for role_name, allowed_codes in role_grants.items():
        role = roles[role_name]
        existing_links = {
            rp.permission_id
            for rp in db.query(RolePermission).filter(RolePermission.role_id == role.id).all()
        }
        for code in allowed_codes:
            perm = all_permissions.get(code)
            if not perm or perm.id in existing_links:
                continue
            db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    if admin_user:
        already_admin = db.query(UserRole).filter(
            UserRole.user_id == admin_user.id,
            UserRole.role_id == roles["admin"].id,
        ).first()
        if not already_admin:
            db.add(UserRole(user_id=admin_user.id, role_id=roles["admin"].id))

    db.commit()


def get_user_permission_codes(db: Session, user: User) -> Set[PermissionCode]:
    if user.is_superuser:
        return {"*"}

    rows = (
        db.query(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .join(UserRole, UserRole.role_id == RolePermission.role_id)
        .filter(UserRole.user_id == user.id)
        .all()
    )
    return {r[0] for r in rows}


def get_user_roles(db: Session, user: User) -> List[str]:
    rows = (
        db.query(Role.name)
        .join(UserRole, UserRole.role_id == Role.id)
        .filter(UserRole.user_id == user.id)
        .all()
    )
    return [r[0] for r in rows]


def has_permission(
    permission_codes: Set[str],
    required: PermissionCode,
) -> bool:
    if "*" in permission_codes:
        return True
    return required in permission_codes


def route_permission_from_request(path: str, method: str) -> Optional[str]:
    method = method.upper()
    action_map = {
        "GET": "read",
        "POST": "create",
        "PUT": "update",
        "PATCH": "update",
        "DELETE": "delete",
    }
    action = action_map.get(method)
    if not action:
        return None

    if path.startswith("/api/v1/integrations"):
        if method == "GET":
            return "integrations:read"
        if path.startswith("/api/v1/integrations/events/") and method == "POST":
            return "integrations:create"
        return "integrations:manage"

    path_module_map: List[Tuple[str, str]] = [
        ("/api/v1/materials", "materials"),
        ("/api/v1/bom", "bom"),
        ("/api/v1/bom-items", "bom"),
        ("/api/v1/bom-versions", "bom"),
        ("/api/v1/bom-variants", "bom"),
        ("/api/v1/config", "config"),
        ("/api/v1/custom-fields", "custom_fields"),
        ("/api/v1/activities", "activities"),
        ("/api/v1/workflows", "workflows"),
        ("/api/v1/workspace", "workspace"),
        ("/api/v1/data", "data_imports"),
        ("/api/campaigns", "campaigns"),
        ("/api/leads", "leads"),
        ("/api/quotations", "quotations"),
        ("/api/sales-orders", "quotations"),
        ("/api/invoices", "invoices"),
        ("/api/materials", "materials"),
        ("/api/boms", "bom"),
    ]

    for prefix, module in path_module_map:
        if path.startswith(prefix):
            return f"{module}:{action}"

    if path.startswith("/api/v1/auth/roles") or path.startswith("/api/v1/auth/users") or path.startswith("/api/v1/auth/permissions"):
        return "users:update"
    if path.startswith("/api/v1/auth/bootstrap-rbac"):
        return "auth:manage"

    return None
