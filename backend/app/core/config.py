from pydantic_settings import BaseSettings
from typing import Optional
from pydantic import model_validator
from pathlib import Path

import sys

if getattr(sys, "frozen", False):
    BACKEND_DIR = Path(sys.executable).resolve().parent
else:
    BACKEND_DIR = Path(__file__).resolve().parents[2]

class Settings(BaseSettings):
    """Application settings"""
    
    # Database
    DATABASE_URL: str = "sqlite:///./bopp_erp.db"
    
    # PostgreSQL specific (optional for SQLite)
    DATABASE_HOST: Optional[str] = None
    DATABASE_PORT: Optional[int] = None
    DATABASE_NAME: Optional[str] = None
    DATABASE_USER: Optional[str] = None
    DATABASE_PASSWORD: Optional[str] = None
    
    # Security
    SECRET_KEY: str = "your-secret-key-here-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 43200

    # AI assistant
    AI_API_KEY: Optional[str] = None
    AI_MODEL: str = "gemini-2.5-flash"

    # OIDC SSO
    OIDC_ENABLED: bool = False
    OIDC_ISSUER_URL: Optional[str] = None
    OIDC_CLIENT_ID: Optional[str] = None
    OIDC_CLIENT_SECRET: Optional[str] = None
    OIDC_REDIRECT_URI: Optional[str] = None
    OIDC_SCOPES: str = "openid profile email"
    OIDC_AUTO_PROVISION_USERS: bool = True

    # SAML SSO (broker mode / metadata hints)
    SAML_ENABLED: bool = False
    SAML_IDP_LOGIN_URL: Optional[str] = None
    SAML_ENTITY_ID: Optional[str] = None
    SAML_ACS_URL: Optional[str] = None
    SAML_IDP_ENTITY_ID: Optional[str] = None
    SAML_X509_CERT: Optional[str] = None
    SAML_AUTO_PROVISION_USERS: bool = True
    SAML_ALLOWED_CLOCK_SKEW_SECONDS: int = 120
    
    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    
    # Application
    APP_NAME: str = "BOPP ERP System"
    DEBUG: bool = True
    
    class Config:
        env_file = str(BACKEND_DIR / ".env")
        case_sensitive = False

    @model_validator(mode="after")
    def validate_security_settings(self):
        insecure_defaults = {"", "your-secret-key-here-change-in-production", "change-me"}
        if not self.DEBUG and self.SECRET_KEY in insecure_defaults:
            raise ValueError("SECRET_KEY must be set to a secure value when DEBUG is false.")

        # Resolve relative SQLite DB paths against backend directory so all
        # launch methods (root cwd, backend cwd, Electron) use the same file.
        for prefix in ("sqlite:///", "sqlite+pysqlite:///"):
            if self.DATABASE_URL.startswith(prefix):
                db_target = self.DATABASE_URL[len(prefix):]
                if db_target and db_target != ":memory:":
                    db_path = Path(db_target)
                    if not db_path.is_absolute():
                        resolved = (BACKEND_DIR / db_path).resolve()
                        self.DATABASE_URL = f"{prefix}{resolved.as_posix()}"
                break
        return self

# Create settings instance
settings = Settings()
