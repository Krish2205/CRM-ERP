import hashlib
from datetime import datetime, timedelta
from typing import Callable, Optional, Set

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User


def _api_credential(token: str, db: Session):
    if not token.startswith("crm_live_"):
        return None
    from app.models.integration import ApiCredential

    digest = hashlib.sha256(token.encode("utf-8")).hexdigest()
    credential = db.query(ApiCredential).filter(
        ApiCredential.token_hash == digest,
        ApiCredential.is_active.is_(True),
    ).first()
    if credential is None or (credential.expires_at and credential.expires_at <= datetime.utcnow()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="API credential is invalid or expired")
    return credential

try:
    import bcrypt as _bcrypt  # type: ignore

    if not hasattr(_bcrypt, "__about__"):
        class _BcryptAbout:
            __version__ = getattr(_bcrypt, "__version__", "")

        _bcrypt.__about__ = _BcryptAbout()
except Exception:
    _bcrypt = None


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")
FORCED_PASSWORD_CHANGE_EXEMPT_PATHS = {
    "/api/v1/auth/password/change-first-login",
    "/api/v1/auth/me",
}


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    from app.core.config import settings

    to_encode = data.copy()
    expire = datetime.utcnow() + (
        expires_delta if expires_delta else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token_payload(token: str) -> dict:
    from app.core.config import settings

    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token",
            )
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )


def decode_token(token: str) -> int:
    payload = decode_token_payload(token)
    return int(payload["sub"])


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> int:
    credential = _api_credential(token, db)
    return credential.user_id if credential is not None else decode_token(token)


def get_current_active_user(
    request: Request,
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credential = _api_credential(token, db)
    if credential is not None:
        user = db.query(User).filter(User.id == credential.user_id, User.is_active.is_(True)).first()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Inactive or missing user")
        request.state.api_credential_id = credential.id
        request.state.api_scopes = set(credential.scopes or [])
        return user
    payload = decode_token_payload(token)
    user_id = int(payload["sub"])
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Inactive or missing user",
        )
    request_path = request.url.path if request else ""
    if user.force_password_change and request_path not in FORCED_PASSWORD_CHANGE_EXEMPT_PATHS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="First login password change required.",
        )
    return user


def get_current_user_permissions(
    token: str = Depends(oauth2_scheme),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> Set[str]:
    credential = _api_credential(token, db)
    if credential is not None:
        from app.core.access_control import get_user_permission_codes

        return set(credential.scopes or []) & get_user_permission_codes(db, current_user)
    payload = decode_token_payload(token)
    claim_permissions = payload.get("permissions") or []
    if claim_permissions:
        return set(claim_permissions)

    from app.core.access_control import get_user_permission_codes

    return get_user_permission_codes(db, current_user)


def require_permissions(*required_permissions: str) -> Callable:
    def dependency(
        permissions: Set[str] = Depends(get_current_user_permissions),
    ) -> bool:
        if "*" in permissions:
            return True
        missing = [p for p in required_permissions if p not in permissions]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required permissions: {', '.join(missing)}",
            )
        return True

    return dependency
