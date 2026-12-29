from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.workspace import WorkspaceSettings
from app.schemas.workspace import WorkspaceSettingsPayload, WorkspaceSettingsResponse
from app.services.configuration_service import record_version


router = APIRouter()


def _get_or_create_settings(db: Session) -> WorkspaceSettings:
    settings = db.query(WorkspaceSettings).filter(WorkspaceSettings.id == 1).first()
    if settings is None:
        settings = WorkspaceSettings(id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


@router.get("/settings", response_model=WorkspaceSettingsResponse)
def get_workspace_settings(db: Session = Depends(get_db)):
    return _get_or_create_settings(db)


@router.put("/settings", response_model=WorkspaceSettingsResponse)
def update_workspace_settings(
    payload: WorkspaceSettingsPayload,
    db: Session = Depends(get_db),
):
    settings = _get_or_create_settings(db)
    record_version(db, "Before workspace settings update")
    for field, value in payload.model_dump().items():
        setattr(settings, field, value)
    db.flush()
    record_version(db, "Workspace settings updated")
    db.commit()
    db.refresh(settings)
    return settings
