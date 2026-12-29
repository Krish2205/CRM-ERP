from sqlalchemy import Boolean, Column, Integer, JSON, String

from app.db.base import Base


class ConfigurationList(Base):
    __tablename__ = "configuration_lists"
    id = Column(Integer, primary_key=True)
    key = Column(String(80), nullable=False, unique=True)
    name = Column(String(120), nullable=False)
    values = Column(JSON, nullable=False, default=list)
    is_active = Column(Boolean, nullable=False, default=True)
