from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.db.session import get_db
from app.models.configuration_version import ConfigurationVersion
from app.models.configuration_list import ConfigurationList
from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.models.characteristics_v2 import GlobalCharacteristic, CharacteristicClass, CharacteristicClassItem
from app.models.material import Material
from app.models.crm import CRMWorkflowPipeline
from app.services.configuration_service import ConfigurationPackage, PortableList, apply_configuration, export_configuration, record_version

router = APIRouter()


class VersionLabel(BaseModel):
    label: str = Field(min_length=1, max_length=180)


@router.get("/lists")
def list_choices(db: Session = Depends(get_db)):
    return [{"id": row.id, **{key: getattr(row, key) for key in PortableList.model_fields}}
            for row in db.query(ConfigurationList).order_by(ConfigurationList.name).all()]


@router.post("/lists", status_code=201)
def create_list(payload: PortableList, db: Session = Depends(get_db)):
    if db.query(ConfigurationList).filter_by(key=payload.key).first():
        raise HTTPException(409, detail="A list with this key already exists")
    record_version(db, "Before choice list creation")
    db.add(ConfigurationList(**payload.model_dump()))
    db.flush()
    record_version(db, "Choice list created")
    db.commit()
    return {"message": "List created"}


@router.put("/lists/{key}")
def update_list(key: str, payload: PortableList, db: Session = Depends(get_db)):
    row = db.query(ConfigurationList).filter_by(key=key).first()
    if row is None:
        raise HTTPException(404, detail="Choice list not found")
    if key != payload.key:
        raise HTTPException(400, detail="List key cannot be changed")
    record_version(db, "Before choice list update")
    row.name, row.values, row.is_active = payload.name, payload.values, payload.is_active
    db.flush()
    record_version(db, "Choice list updated")
    db.commit()
    return {"message": "List updated"}


@router.get("/catalog")
def catalog(db: Session = Depends(get_db)):
    field_usage = dict(db.query(CustomFieldValue.field_id, func.count()).group_by(CustomFieldValue.field_id).all())
    class_usage = dict(db.query(Material.characteristic_class_id, func.count()).group_by(Material.characteristic_class_id).all())
    characteristic_usage = dict(db.query(CharacteristicClassItem.characteristic_id, func.count())
                                .group_by(CharacteristicClassItem.characteristic_id).all())
    entries = []
    for item in db.query(ConfigurationList).all():
        entries.append({"section": "lists", "name": item.name, "key": item.key, "detail": "Choice list",
                        "active": item.is_active, "usage": f"{len(item.values)} choices"})
    for f in db.query(CustomFieldDefinition).all():
        entries.append({"section": "custom-fields", "name": f.label, "key": f.field_key,
                        "detail": f"{f.entity_type} · {f.data_type}", "active": f.is_active,
                        "usage": f"{field_usage.get(f.id, 0)} saved values", "entity_type": f.entity_type})
    for c in db.query(GlobalCharacteristic).all():
        entries.append({"id": c.id, "section": "characteristics", "name": c.name, "key": c.code,
                        "detail": c.data_type, "active": c.is_active,
                        "usage": f"{characteristic_usage.get(c.id, 0)} classes"})
    for c in db.query(CharacteristicClass).all():
        entries.append({"id": c.id, "section": "classes", "name": c.name, "key": c.code, "detail": "Product class",
                        "active": c.is_active, "usage": f"{class_usage.get(c.id, 0)} materials"})
    for p in db.query(CRMWorkflowPipeline).all():
        entries.append({"section": "crm", "name": p.name, "key": p.entity_type, "detail": "Workflow pipeline",
                        "active": p.is_active, "usage": "Default" if p.is_default else "Additional pipeline"})
    return entries


@router.get("/export")
def export(db: Session = Depends(get_db)):
    return export_configuration(db)


@router.post("/import")
def import_package(package: ConfigurationPackage, db: Session = Depends(get_db)):
    apply_configuration(db, package, "Imported configuration")
    return {"message": "Configuration merged"}


@router.get("/versions")
def versions(db: Session = Depends(get_db)):
    return [{"id": v.id, "label": v.label, "created_at": v.created_at}
            for v in db.query(ConfigurationVersion).order_by(ConfigurationVersion.id.desc()).all()]


@router.post("/versions", status_code=201)
def save_version(payload: VersionLabel, db: Session = Depends(get_db)):
    record_version(db, payload.label)
    db.commit()
    return {"message": "Version saved"}


@router.get("/versions/{version_id}")
def get_version(version_id: int, db: Session = Depends(get_db)):
    version = db.get(ConfigurationVersion, version_id)
    if version is None:
        raise HTTPException(404, detail="Configuration version not found")
    return version.payload


@router.post("/versions/{version_id}/restore")
def restore(version_id: int, db: Session = Depends(get_db)):
    package = ConfigurationPackage.model_validate(get_version(version_id, db))
    apply_configuration(db, package, f"Restored version {version_id}")
    return {"message": "Configuration merged from version"}
