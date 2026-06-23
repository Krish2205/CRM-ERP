from datetime import datetime, timedelta, timezone
import base64
import json
from secrets import token_urlsafe
from typing import Dict, List, Optional
from urllib.parse import urlencode
from xml.etree import ElementTree as ET

import httpx
from fastapi import APIRouter, Depends, Form, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.access_control import (
    get_user_permission_codes,
    get_user_roles,
    seed_rbac_defaults,
)
from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_current_active_user,
    get_password_hash,
    verify_password,
)
from app.db.session import get_db
from app.models.access_control import Permission, Role, RolePermission, UserRole
from app.models.user import User

router = APIRouter()


class Token(BaseModel):
    access_token: str
    token_type: str
    user: dict


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    is_active: bool
    must_change_password: bool = False
    roles: List[str] = []
    permissions: List[str] = []

    class Config:
        from_attributes = True


class SSOProvidersResponse(BaseModel):
    oidc_enabled: bool
    saml_enabled: bool


class OIDCAuthorizeResponse(BaseModel):
    authorization_url: str
    state: str


class OIDCExchangeRequest(BaseModel):
    code: str
    state: Optional[str] = None
    redirect_uri: Optional[str] = None


class RoleCreateRequest(BaseModel):
    name: str
    description: Optional[str] = None
    permission_codes: List[str] = []


class RoleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    permission_codes: Optional[List[str]] = None


class AssignUserRolesRequest(BaseModel):
    role_names: List[str]


class AdminUserCreateRequest(BaseModel):
    email: EmailStr
    full_name: str
    password: str
    role_names: List[str] = []
    is_active: bool = True


class AdminUserUpdateRequest(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None
    role_names: Optional[List[str]] = None


class PasswordChangeFirstLoginRequest(BaseModel):
    current_password: str
    new_password: str


PASSWORD_POLICY_MIN_LENGTH = 8
PASSWORD_POLICY_REQUIRED_SCORE = 4


def _normalize_role_names(role_names: List[str]) -> List[str]:
    return [name.strip().lower() for name in role_names if name and name.strip()]


def _load_roles_or_400(db: Session, role_names: List[str]) -> List[Role]:
    roles = db.query(Role).filter(Role.name.in_(role_names)).all()
    found = {r.name for r in roles}
    missing = sorted(set(role_names) - found)
    if missing:
        raise HTTPException(status_code=400, detail=f"Unknown roles: {', '.join(missing)}")
    return roles


def _password_policy_evaluation(password: str, email: Optional[str] = None) -> Dict[str, object]:
    email_value = (email or "").strip().lower()
    email_local_part = email_value.split("@", 1)[0] if "@" in email_value else email_value

    checks = {
        "min_length": len(password) >= PASSWORD_POLICY_MIN_LENGTH,
        "has_lower": any(c.islower() for c in password),
        "has_upper": any(c.isupper() for c in password),
        "has_digit": any(c.isdigit() for c in password),
        "has_symbol": any(not c.isalnum() for c in password),
        "does_not_include_email": (not email_local_part) or (email_local_part not in password.lower()),
    }
    score = sum(1 for passed in checks.values() if passed)

    if score <= 2:
        strength = "weak"
    elif score <= 4:
        strength = "medium"
    else:
        strength = "strong"

    return {
        "min_length": PASSWORD_POLICY_MIN_LENGTH,
        "required_score": PASSWORD_POLICY_REQUIRED_SCORE,
        "score": score,
        "max_score": len(checks),
        "strength": strength,
        "checks": checks,
    }


def _validate_password_or_400(password: str, email: Optional[str] = None) -> None:
    result = _password_policy_evaluation(password, email=email)
    failed_checks = [key for key, passed in result["checks"].items() if not passed]
    if result["score"] < PASSWORD_POLICY_REQUIRED_SCORE:
        raise HTTPException(
            status_code=400,
            detail=(
                "Password does not meet policy requirements. "
                f"Failed checks: {', '.join(failed_checks)}"
            ),
        )


def _build_user_payload(db: Session, user: User) -> dict:
    permissions = sorted(get_user_permission_codes(db, user))
    roles = sorted(get_user_roles(db, user))
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "must_change_password": bool(user.force_password_change),
        "roles": roles,
        "permissions": permissions,
    }


def _serialize_users(db: Session, users: List[User]) -> List[dict]:
    if not users:
        return []

    user_ids = [user.id for user in users]

    role_rows = (
        db.query(UserRole.user_id, Role.name)
        .join(Role, Role.id == UserRole.role_id)
        .filter(UserRole.user_id.in_(user_ids))
        .all()
    )
    roles_by_user: Dict[int, List[str]] = {user_id: [] for user_id in user_ids}
    for user_id, role_name in role_rows:
        roles_by_user.setdefault(user_id, []).append(role_name)

    permission_rows = (
        db.query(UserRole.user_id, Permission.code)
        .join(RolePermission, RolePermission.role_id == UserRole.role_id)
        .join(Permission, Permission.id == RolePermission.permission_id)
        .filter(UserRole.user_id.in_(user_ids))
        .all()
    )
    permissions_by_user: Dict[int, set] = {user_id: set() for user_id in user_ids}
    for user_id, permission_code in permission_rows:
        permissions_by_user.setdefault(user_id, set()).add(permission_code)

    result = []
    for user in users:
        result.append(
            {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "is_active": user.is_active,
                "is_superuser": user.is_superuser,
                "must_change_password": bool(user.force_password_change),
                "roles": sorted(roles_by_user.get(user.id, [])),
                "permissions": sorted(permissions_by_user.get(user.id, set())),
            }
        )
    return result


def _user_has_admin_role(db: Session, user_id: int) -> bool:
    admin_role = db.query(Role).filter(Role.name == "admin").first()
    if not admin_role:
        return False
    link = db.query(UserRole).filter(
        UserRole.user_id == user_id,
        UserRole.role_id == admin_role.id,
    ).first()
    return bool(link)


def _is_admin_actor(db: Session, user: User) -> bool:
    return user.is_superuser or _user_has_admin_role(db, user.id)


def _active_admin_count(db: Session, exclude_user_id: Optional[int] = None) -> int:
    users = db.query(User).filter(User.is_active == True).all()
    count = 0
    for user in users:
        if exclude_user_id is not None and user.id == exclude_user_id:
            continue
        if _is_admin_actor(db, user):
            count += 1
    return count


def _issue_token(db: Session, user: User, auth_method: str) -> dict:
    user_payload = _build_user_payload(db, user)
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={
            "sub": str(user.id),
            "email": user.email,
            "roles": user_payload["roles"],
            "permissions": user_payload["permissions"],
            "auth_method": auth_method,
            "must_change_password": user_payload["must_change_password"],
        },
        expires_delta=access_token_expires,
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user_payload,
    }


def _require_admin_or_users_manage(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> User:
    if current_user.is_superuser:
        return current_user
    perms = get_user_permission_codes(db, current_user)
    if "users:update" not in perms and "*" not in perms:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
    return current_user


@router.post("/login", response_model=Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    email = (form_data.username or "").strip().lower()
    user = db.query(User).filter(User.email == email).first()
    password_valid = user and verify_password(form_data.password, user.hashed_password)

    if not password_valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user")

    return _issue_token(db, user, auth_method="password")


@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    email = user_data.email.strip().lower()
    _validate_password_or_400(user_data.password, email=email)

    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

    new_user = User(
        email=email,
        hashed_password=get_password_hash(user_data.password),
        full_name=user_data.full_name,
        is_active=True,
        force_password_change=False,
        last_password_changed_at=datetime.utcnow(),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    viewer_role = db.query(Role).filter(Role.name == "viewer").first()
    if viewer_role:
        db.add(UserRole(user_id=new_user.id, role_id=viewer_role.id))
        db.commit()

    return UserResponse(**_build_user_payload(db, new_user))


@router.get("/me", response_model=UserResponse)
def get_current_user_info(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    return UserResponse(**_build_user_payload(db, current_user))


@router.get("/password-policy")
def get_password_policy():
    return {
        "min_length": PASSWORD_POLICY_MIN_LENGTH,
        "required_score": PASSWORD_POLICY_REQUIRED_SCORE,
        "checks": [
            "min_length",
            "has_lower",
            "has_upper",
            "has_digit",
            "has_symbol",
            "does_not_include_email",
        ],
    }


@router.post("/password/change-first-login")
def change_password_on_first_login(
    payload: PasswordChangeFirstLoginRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    if not current_user.force_password_change:
        raise HTTPException(status_code=400, detail="Password change is not required for this user.")
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="New password must be different from current password.")

    _validate_password_or_400(payload.new_password, email=current_user.email)
    current_user.hashed_password = get_password_hash(payload.new_password)
    current_user.force_password_change = False
    current_user.last_password_changed_at = datetime.utcnow()
    db.commit()

    return {"message": "Password changed successfully. Please sign in again."}


@router.get("/sso/providers", response_model=SSOProvidersResponse)
def get_sso_providers():
    return SSOProvidersResponse(
        oidc_enabled=settings.OIDC_ENABLED,
        saml_enabled=settings.SAML_ENABLED,
    )


async def _oidc_discovery_document() -> dict:
    if not settings.OIDC_ISSUER_URL:
        raise HTTPException(status_code=400, detail="OIDC issuer is not configured")
    discovery_url = settings.OIDC_ISSUER_URL.rstrip("/") + "/.well-known/openid-configuration"
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.get(discovery_url)
    if response.status_code >= 400:
        raise HTTPException(status_code=502, detail="Failed to load OIDC discovery document")
    return response.json()


@router.get("/sso/oidc/authorize-url", response_model=OIDCAuthorizeResponse)
async def oidc_authorize_url():
    if not settings.OIDC_ENABLED:
        raise HTTPException(status_code=400, detail="OIDC SSO is not enabled")
    if not settings.OIDC_CLIENT_ID:
        raise HTTPException(status_code=400, detail="OIDC client_id is not configured")

    discovery = await _oidc_discovery_document()
    auth_endpoint = discovery.get("authorization_endpoint")
    if not auth_endpoint:
        raise HTTPException(status_code=502, detail="OIDC authorization endpoint missing")

    state = token_urlsafe(24)
    params = {
        "client_id": settings.OIDC_CLIENT_ID,
        "response_type": "code",
        "scope": settings.OIDC_SCOPES,
        "redirect_uri": settings.OIDC_REDIRECT_URI,
        "state": state,
    }
    return OIDCAuthorizeResponse(
        authorization_url=f"{auth_endpoint}?{urlencode(params)}",
        state=state,
    )


@router.post("/sso/oidc/exchange", response_model=Token)
async def oidc_exchange_code(
    payload: OIDCExchangeRequest,
    db: Session = Depends(get_db),
):
    if not settings.OIDC_ENABLED:
        raise HTTPException(status_code=400, detail="OIDC SSO is not enabled")
    if not settings.OIDC_CLIENT_ID or not settings.OIDC_CLIENT_SECRET:
        raise HTTPException(status_code=400, detail="OIDC client credentials are missing")

    discovery = await _oidc_discovery_document()
    token_endpoint = discovery.get("token_endpoint")
    userinfo_endpoint = discovery.get("userinfo_endpoint")
    if not token_endpoint or not userinfo_endpoint:
        raise HTTPException(status_code=502, detail="OIDC endpoints are not available")

    redirect_uri = payload.redirect_uri or settings.OIDC_REDIRECT_URI
    form_data = {
        "grant_type": "authorization_code",
        "code": payload.code,
        "redirect_uri": redirect_uri,
        "client_id": settings.OIDC_CLIENT_ID,
        "client_secret": settings.OIDC_CLIENT_SECRET,
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        token_response = await client.post(token_endpoint, data=form_data)
        if token_response.status_code >= 400:
            raise HTTPException(status_code=401, detail="Failed to exchange OIDC authorization code")
        token_json = token_response.json()

        access_token = token_json.get("access_token")
        if not access_token:
            raise HTTPException(status_code=401, detail="OIDC token response missing access_token")

        userinfo_response = await client.get(
            userinfo_endpoint,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if userinfo_response.status_code >= 400:
            raise HTTPException(status_code=401, detail="Failed to fetch OIDC user profile")
        userinfo = userinfo_response.json()

    email = userinfo.get("email") or userinfo.get("preferred_username")
    if not email:
        raise HTTPException(status_code=400, detail="OIDC profile missing email/username")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        if not settings.OIDC_AUTO_PROVISION_USERS:
            raise HTTPException(status_code=403, detail="User is not provisioned in this system")
        full_name = userinfo.get("name") or email
        user = User(
            email=email,
            full_name=full_name,
            hashed_password=get_password_hash(token_urlsafe(32)),
            is_active=True,
            force_password_change=False,
            last_password_changed_at=None,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        viewer_role = db.query(Role).filter(Role.name == "viewer").first()
        if viewer_role:
            db.add(UserRole(user_id=user.id, role_id=viewer_role.id))
            db.commit()

    if not user.is_active:
        raise HTTPException(status_code=403, detail="User is inactive")

    return _issue_token(db, user, auth_method="oidc")


@router.get("/sso/saml/login-url")
def saml_login_url(return_to: Optional[str] = Query(default=None)):
    if not settings.SAML_ENABLED:
        raise HTTPException(status_code=400, detail="SAML SSO is not enabled")
    if not settings.SAML_IDP_LOGIN_URL:
        raise HTTPException(status_code=400, detail="SAML IdP login URL is not configured")

    params = {}
    if settings.SAML_ENTITY_ID:
        params["sp"] = settings.SAML_ENTITY_ID
    if settings.SAML_ACS_URL:
        params["acs"] = settings.SAML_ACS_URL

    login_url = settings.SAML_IDP_LOGIN_URL
    if params:
        sep = "&" if "?" in login_url else "?"
        login_url = f"{login_url}{sep}{urlencode(params)}"

    if return_to:
        sep = "&" if "?" in login_url else "?"
        login_url = f"{login_url}{sep}{urlencode({'RelayState': return_to})}"

    return {
        "login_url": login_url,
        "entity_id": settings.SAML_ENTITY_ID,
        "acs_url": settings.SAML_ACS_URL,
        "idp_entity_id": settings.SAML_IDP_ENTITY_ID,
        "note": "Configure your IdP to POST SAMLResponse to ACS URL.",
    }


def _parse_saml_time(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    normalized = value.replace("Z", "+00:00")
    dt = datetime.fromisoformat(normalized)
    if dt.tzinfo:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


def _find_saml_attribute(assertion: ET.Element, candidates: List[str]) -> Optional[str]:
    attr_nodes = assertion.findall(".//{urn:oasis:names:tc:SAML:2.0:assertion}Attribute")
    lower_candidates = {c.lower() for c in candidates}
    for attr in attr_nodes:
        name = (attr.attrib.get("Name") or "").lower()
        friendly = (attr.attrib.get("FriendlyName") or "").lower()
        if name not in lower_candidates and friendly not in lower_candidates:
            continue
        value_node = attr.find("{urn:oasis:names:tc:SAML:2.0:assertion}AttributeValue")
        if value_node is not None and value_node.text:
            return value_node.text.strip()
    return None


def _normalize_cert_pem(cert_value: str) -> str:
    stripped = cert_value.strip()
    if "BEGIN CERTIFICATE" in stripped:
        return stripped
    chunks = [stripped[i:i + 64] for i in range(0, len(stripped), 64)]
    body = "\n".join(chunks)
    return f"-----BEGIN CERTIFICATE-----\n{body}\n-----END CERTIFICATE-----"


def _verify_saml_signature(raw_xml: bytes) -> None:
    cert = settings.SAML_X509_CERT
    if not cert:
        raise HTTPException(status_code=400, detail="SAML_X509_CERT is required for strict SAML validation")

    try:
        from lxml import etree  # type: ignore
        from signxml import XMLVerifier  # type: ignore
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="SAML signature validation dependencies missing. Install signxml and lxml.",
        )

    pem = _normalize_cert_pem(cert)
    try:
        root = etree.fromstring(raw_xml)
        XMLVerifier().verify(root, x509_cert=pem)
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid SAML signature: {str(exc)}")


def _extract_saml_identity(raw_xml: bytes) -> dict:
    _verify_saml_signature(raw_xml)

    try:
        root = ET.fromstring(raw_xml)
    except ET.ParseError:
        raise HTTPException(status_code=400, detail="Malformed SAML response XML")

    status_code = root.find(".//{urn:oasis:names:tc:SAML:2.0:protocol}StatusCode")
    if status_code is None or status_code.attrib.get("Value") != "urn:oasis:names:tc:SAML:2.0:status:Success":
        raise HTTPException(status_code=401, detail="SAML authentication failed at IdP")

    response_issuer = root.find(".//{urn:oasis:names:tc:SAML:2.0:assertion}Issuer")
    if settings.SAML_IDP_ENTITY_ID and response_issuer is not None:
        if (response_issuer.text or "").strip() != settings.SAML_IDP_ENTITY_ID.strip():
            raise HTTPException(status_code=401, detail="SAML issuer mismatch")

    assertion = root.find(".//{urn:oasis:names:tc:SAML:2.0:assertion}Assertion")
    if assertion is None:
        raise HTTPException(status_code=401, detail="SAML assertion not found")

    conditions = assertion.find("{urn:oasis:names:tc:SAML:2.0:assertion}Conditions")
    now = datetime.utcnow()
    skew = timedelta(seconds=settings.SAML_ALLOWED_CLOCK_SKEW_SECONDS)
    if conditions is not None:
        not_before = _parse_saml_time(conditions.attrib.get("NotBefore"))
        not_on_or_after = _parse_saml_time(conditions.attrib.get("NotOnOrAfter"))
        if not_before and now + skew < not_before:
            raise HTTPException(status_code=401, detail="SAML assertion is not yet valid")
        if not_on_or_after and now - skew >= not_on_or_after:
            raise HTTPException(status_code=401, detail="SAML assertion has expired")

        if settings.SAML_ENTITY_ID:
            audiences = conditions.findall(".//{urn:oasis:names:tc:SAML:2.0:assertion}Audience")
            audience_values = {(a.text or "").strip() for a in audiences if a.text}
            if audience_values and settings.SAML_ENTITY_ID.strip() not in audience_values:
                raise HTTPException(status_code=401, detail="SAML audience restriction failed")

    if settings.SAML_ACS_URL:
        recipients = assertion.findall(".//{urn:oasis:names:tc:SAML:2.0:assertion}SubjectConfirmationData")
        recipient_values = {(r.attrib.get("Recipient") or "").strip() for r in recipients if r.attrib.get("Recipient")}
        if recipient_values and settings.SAML_ACS_URL.strip() not in recipient_values:
            raise HTTPException(status_code=401, detail="SAML recipient mismatch")

    name_id_node = assertion.find(".//{urn:oasis:names:tc:SAML:2.0:assertion}NameID")
    name_id = (name_id_node.text or "").strip() if name_id_node is not None and name_id_node.text else None

    email = _find_saml_attribute(
        assertion,
        [
            "email",
            "emailaddress",
            "mail",
            "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
            "urn:oid:0.9.2342.19200300.100.1.3",
        ],
    ) or name_id
    if not email:
        raise HTTPException(status_code=400, detail="SAML assertion does not contain a usable user identity")

    full_name = _find_saml_attribute(
        assertion,
        [
            "name",
            "displayname",
            "givenname",
            "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name",
        ],
    ) or email

    return {"email": email, "full_name": full_name}


@router.post("/sso/saml/acs", response_model=Token)
def saml_acs(
    SAMLResponse: str = Form(...),
    RelayState: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
):
    if not settings.SAML_ENABLED:
        raise HTTPException(status_code=400, detail="SAML SSO is not enabled")

    try:
        raw_xml = base64.b64decode(SAMLResponse)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 SAMLResponse")

    identity = _extract_saml_identity(raw_xml)
    email = identity["email"]
    full_name = identity["full_name"]

    user = db.query(User).filter(User.email == email).first()
    if not user:
        if not settings.SAML_AUTO_PROVISION_USERS:
            raise HTTPException(status_code=403, detail="User is not provisioned in this system")
        user = User(
            email=email,
            full_name=full_name,
            hashed_password=get_password_hash(token_urlsafe(32)),
            is_active=True,
            force_password_change=False,
            last_password_changed_at=None,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        viewer_role = db.query(Role).filter(Role.name == "viewer").first()
        if viewer_role:
            db.add(UserRole(user_id=user.id, role_id=viewer_role.id))
            db.commit()

    if not user.is_active:
        raise HTTPException(status_code=403, detail="User is inactive")

    token_payload = _issue_token(db, user, auth_method="saml")

    if RelayState and RelayState.startswith(("http://", "https://")):
        user_json = base64.urlsafe_b64encode(json.dumps(token_payload["user"]).encode("utf-8")).decode("utf-8")
        sep = "&" if "?" in RelayState else "?"
        redirect_url = f"{RelayState}{sep}{urlencode({'saml_token': token_payload['access_token'], 'saml_user': user_json})}"
        return RedirectResponse(url=redirect_url, status_code=302)

    return token_payload


@router.get("/permissions")
def list_permissions(
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    permissions = db.query(Permission).order_by(Permission.module, Permission.action).all()
    return [
        {
            "code": p.code,
            "module": p.module,
            "action": p.action,
            "description": p.description,
        }
        for p in permissions
    ]


@router.get("/users")
def list_users(
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    users = db.query(User).order_by(User.email).all()
    return _serialize_users(db, users)


@router.get("/users/query")
def query_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=10, le=200),
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    must_change_password: Optional[bool] = Query(default=None),
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    query = db.query(User)

    normalized_search = (search or "").strip()
    if normalized_search:
        like_term = f"%{normalized_search}%"
        query = query.filter(
            or_(
                User.email.ilike(like_term),
                User.full_name.ilike(like_term),
            )
        )

    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    if must_change_password is not None:
        query = query.filter(User.force_password_change == must_change_password)

    normalized_role = (role or "").strip().lower()
    if normalized_role:
        query = (
            query.join(UserRole, UserRole.user_id == User.id)
            .join(Role, Role.id == UserRole.role_id)
            .filter(Role.name == normalized_role)
            .distinct()
        )

    total = query.count()
    total_pages = max(1, (total + page_size - 1) // page_size)
    if page > total_pages:
        page = total_pages

    users = (
        query.order_by(User.email)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": _serialize_users(db, users),
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
    }


@router.post("/users")
def create_user_by_admin(
    payload: AdminUserCreateRequest,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    full_name = payload.full_name.strip()
    password = payload.password or ""

    if not full_name:
        raise HTTPException(status_code=400, detail="Full name is required")
    _validate_password_or_400(password, email=email)

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    role_names = _normalize_role_names(payload.role_names)
    if not role_names:
        role_names = ["viewer"]

    roles = _load_roles_or_400(db, role_names)

    new_user = User(
        email=email,
        hashed_password=get_password_hash(password),
        full_name=full_name,
        is_active=payload.is_active,
        force_password_change=True,
        last_password_changed_at=None,
    )
    db.add(new_user)
    db.flush()

    for role in roles:
        db.add(UserRole(user_id=new_user.id, role_id=role.id))

    db.commit()
    db.refresh(new_user)

    return {
        "message": "User created",
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "is_active": new_user.is_active,
            "must_change_password": bool(new_user.force_password_change),
            "roles": sorted(get_user_roles(db, new_user)),
            "permissions": sorted(get_user_permission_codes(db, new_user)),
        },
    }


@router.put("/users/{user_id}")
def update_user_by_admin(
    user_id: int,
    payload: AdminUserUpdateRequest,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.email is not None:
        next_email = payload.email.strip().lower()
        if next_email != target_user.email:
            existing = db.query(User).filter(User.email == next_email, User.id != user_id).first()
            if existing:
                raise HTTPException(status_code=400, detail="Email already registered")
            target_user.email = next_email

    if payload.full_name is not None:
        next_full_name = payload.full_name.strip()
        if not next_full_name:
            raise HTTPException(status_code=400, detail="Full name cannot be empty")
        target_user.full_name = next_full_name

    if payload.password is not None:
        _validate_password_or_400(payload.password, email=target_user.email)
        target_user.hashed_password = get_password_hash(payload.password)
        if target_user.id == current_user.id:
            target_user.force_password_change = False
            target_user.last_password_changed_at = datetime.utcnow()
        else:
            target_user.force_password_change = True
            target_user.last_password_changed_at = None

    if payload.role_names is not None:
        role_names = _normalize_role_names(payload.role_names)
        roles = _load_roles_or_400(db, role_names)

        db.query(UserRole).filter(UserRole.user_id == user_id).delete()
        for role in roles:
            db.add(UserRole(user_id=user_id, role_id=role.id))
        db.flush()

        # Ensure we don't remove the final admin actor from the system.
        if _active_admin_count(db) == 0:
            raise HTTPException(status_code=400, detail="At least one admin user must remain assigned.")

    if payload.is_active is not None:
        if payload.is_active is False and target_user.id == current_user.id:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
        if payload.is_active is False and _is_admin_actor(db, target_user):
            if _active_admin_count(db, exclude_user_id=target_user.id) == 0:
                raise HTTPException(status_code=400, detail="Cannot deactivate the last active admin user.")
        target_user.is_active = payload.is_active

    db.commit()
    db.refresh(target_user)

    return {
        "message": "User updated",
        "user": {
            "id": target_user.id,
            "email": target_user.email,
            "full_name": target_user.full_name,
            "is_active": target_user.is_active,
            "is_superuser": target_user.is_superuser,
            "must_change_password": bool(target_user.force_password_change),
            "roles": sorted(get_user_roles(db, target_user)),
            "permissions": sorted(get_user_permission_codes(db, target_user)),
        },
    }


@router.delete("/users/{user_id}")
def delete_user_by_admin(
    user_id: int,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account.")

    if _is_admin_actor(db, target_user) and _active_admin_count(db, exclude_user_id=target_user.id) == 0:
        raise HTTPException(status_code=400, detail="Cannot delete the last active admin user.")

    db.query(UserRole).filter(UserRole.user_id == user_id).delete()
    db.delete(target_user)
    db.commit()
    return {"message": "User deleted"}


@router.get("/roles")
def list_roles(
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    roles = db.query(Role).order_by(Role.name).all()
    results = []
    for role in roles:
        permission_codes = (
            db.query(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .filter(RolePermission.role_id == role.id)
            .all()
        )
        results.append(
            {
                "id": role.id,
                "name": role.name,
                "description": role.description,
                "is_system": role.is_system,
                "assigned_users_count": db.query(UserRole).filter(UserRole.role_id == role.id).count(),
                "permission_codes": sorted([p[0] for p in permission_codes]),
            }
        )
    return results


@router.post("/roles")
def create_role(
    payload: RoleCreateRequest,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    role_name = payload.name.strip().lower()
    existing = db.query(Role).filter(Role.name == role_name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Role already exists")
    role = Role(name=role_name, description=payload.description, is_system=False)
    db.add(role)
    db.flush()

    if payload.permission_codes:
        permissions = db.query(Permission).filter(Permission.code.in_(payload.permission_codes)).all()
        found_codes = {p.code for p in permissions}
        missing = sorted(set(payload.permission_codes) - found_codes)
        if missing:
            raise HTTPException(status_code=400, detail=f"Unknown permissions: {', '.join(missing)}")
        for perm in permissions:
            db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    db.commit()
    return {"message": "Role created", "role_id": role.id}


@router.put("/roles/{role_id}")
def update_role(
    role_id: int,
    payload: RoleUpdateRequest,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")

    if payload.name is not None:
        next_name = payload.name.strip().lower()
        if not next_name:
            raise HTTPException(status_code=400, detail="Role name cannot be empty")
        if role.is_system and next_name != role.name:
            raise HTTPException(status_code=400, detail="System roles cannot be renamed")
        existing = db.query(Role).filter(Role.name == next_name, Role.id != role.id).first()
        if existing:
            raise HTTPException(status_code=400, detail="Role name already exists")
        role.name = next_name

    if role.is_system and payload.permission_codes is not None and role.name == "admin":
        raise HTTPException(status_code=400, detail="System admin role permissions cannot be changed")

    if payload.description is not None:
        role.description = payload.description

    if payload.permission_codes is not None:
        permissions = db.query(Permission).filter(Permission.code.in_(payload.permission_codes)).all()
        found_codes = {p.code for p in permissions}
        missing = sorted(set(payload.permission_codes) - found_codes)
        if missing:
            raise HTTPException(status_code=400, detail=f"Unknown permissions: {', '.join(missing)}")

        db.query(RolePermission).filter(RolePermission.role_id == role.id).delete()
        for perm in permissions:
            db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    db.commit()
    return {"message": "Role updated"}


@router.delete("/roles/{role_id}")
def delete_role(
    role_id: int,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if role.is_system:
        raise HTTPException(status_code=400, detail="System roles cannot be deleted")

    assigned_count = db.query(UserRole).filter(UserRole.role_id == role_id).count()
    if assigned_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Delete blocked: this role is assigned to {assigned_count} user(s). "
                "Reassign those users before deleting."
            ),
        )

    db.query(RolePermission).filter(RolePermission.role_id == role_id).delete()
    db.delete(role)
    db.commit()
    return {"message": "Role deleted"}


@router.put("/users/{user_id}/roles")
def assign_user_roles(
    user_id: int,
    payload: AssignUserRolesRequest,
    current_user: User = Depends(_require_admin_or_users_manage),
    db: Session = Depends(get_db),
):
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    role_names = _normalize_role_names(payload.role_names)
    roles = _load_roles_or_400(db, role_names)

    db.query(UserRole).filter(UserRole.user_id == user_id).delete()
    for role in roles:
        db.add(UserRole(user_id=user_id, role_id=role.id))
    db.flush()
    if _active_admin_count(db) == 0:
        raise HTTPException(status_code=400, detail="At least one admin user must remain assigned.")
    db.commit()
    return {"message": "User roles updated"}


@router.post("/bootstrap-rbac")
def bootstrap_rbac(
    db: Session = Depends(get_db),
):
    admin_user = db.query(User).filter(User.email == "admin@test.com").first()
    seed_rbac_defaults(db, admin_user=admin_user)
    return {"message": "RBAC defaults seeded"}
