from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, JSON, String

from app.db.base import Base


class ConfigurationVersion(Base):
    __tablename__ = "configuration_versions"
    id = Column(Integer, primary_key=True)
    label = Column(String(200), nullable=False)
    payload = Column(JSON, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
