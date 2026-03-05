from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base import Base

class RoutingStep(Base):
    __tablename__ = "routing_steps"

    id = Column(Integer, primary_key=True, index=True)
    bom_id = Column(Integer, ForeignKey("bom_headers.id"), nullable=False)
    sequence = Column(Integer, nullable=False)
    operation = Column(String(100), nullable=False)
    work_center_id = Column(Integer, ForeignKey("work_centers.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"))
    cycle_time = Column(Float, default=0.0)
    output_rate = Column(Float, default=0.0)
    setup_time = Column(Float, default=0.0)
    labor_count = Column(Integer, default=1)
    is_active = Column(Boolean, default=True)

    # Relationships
    bom = relationship("BOMHeader", back_populates="routing_steps")
    work_center = relationship("WorkCenter")
    machine = relationship("Machine")


class WorkCenter(Base):
    __tablename__ = "work_centers"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False)
    name = Column(String(200), nullable=False)
    department = Column(String(100))
    capacity_per_shift = Column(Float, default=0.0)
    cost_per_hour = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)


class Machine(Base):
    __tablename__ = "machines"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False)
    name = Column(String(200), nullable=False)
    work_center_id = Column(Integer, ForeignKey("work_centers.id"))
    machine_type = Column(String(50))
    max_speed = Column(Float, default=0.0)
    max_width = Column(Float, default=0.0)
    hour_rate = Column(Float, default=0.0)
    is_active = Column(Boolean, default=True)

    # Relationships
    work_center = relationship("WorkCenter")