from pydantic_settings import BaseSettings
from typing import List
from pydantic import ConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "BOPP ERP System"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    database_host: str
    database_port: int
    database_name: str
    database_user: str
    database_password: str

    DATABASE_URL: str
    
    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # CORS
    ALLOWED_ORIGINS: str

    model_config = ConfigDict(
        env_file=".env",
        extra="ignore"
    )

    @property
    def origins(self) -> List[str]:
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]


settings = Settings()