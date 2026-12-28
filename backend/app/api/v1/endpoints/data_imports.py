import json
from datetime import datetime
from typing import Any, Dict, List, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.db.session import SessionLocal, get_db
from app.models.crm import CRMLead, CRMCampaign
from app.models.data_import import DataImportJob
from app.services.custom_field_service import replace_custom_field_values
from app.api.v1.endpoints.workflows import enforce_lead_stage_transition, get_pipeline_by_id


router = APIRouter()


class ImportRequest(BaseModel):
    entity_type: Literal["lead", "campaign"]
    rows: List[Dict[str, Any]] = Field(min_length=1, max_length=1000)


def _create_import_record(db: Session, entity_type: str, row: dict):
    if entity_type == "lead":
        name = str(row.get("name") or "").strip()
        email = str(row.get("email") or "").strip()
        company = str(row.get("company") or "").strip()
        if not name or not email or not company:
            raise ValueError("Name, email, and company are required")
        if "@" not in email:
            raise ValueError("Email address is invalid")
        if db.query(CRMLead.id).filter(func.lower(CRMLead.email) == email.lower()).first():
            raise ValueError("A lead with this email already exists")
        pipeline_id = row.get("pipelineId")
        pipeline_id = int(pipeline_id) if pipeline_id not in (None, "") else None
        pipeline = get_pipeline_by_id(db, pipeline_id, "lead")
        pipeline_stages = json.loads(pipeline.stages or "[]") if pipeline else []
        initial_stage = pipeline_stages[0]["name"] if pipeline_stages else "New"
        campaign_id = row.get("campaignId")
        campaign_id = int(campaign_id) if campaign_id not in (None, "") else None
        lead = CRMLead(
            name=name,
            email=email,
            company=company,
            phone=str(row.get("phone") or "").strip() or None,
            job_title=str(row.get("jobTitle") or "").strip() or None,
            company_address=str(row.get("companyAddress") or "").strip() or None,
            pincode=str(row.get("pincode") or "").strip() or None,
            lead_source=str(row.get("leadSource") or "").strip() or None,
            lead_status=str(row.get("leadStatus") or "").strip() or initial_stage,
            assigned_to=str(row.get("assignedTo") or "").strip() or None,
            campaign_id=campaign_id,
            workflow_pipeline_id=pipeline.id if pipeline else None,
            description=str(row.get("description") or "").strip() or None,
        )
        db.add(lead)
        db.flush()
        enforce_lead_stage_transition(db, lead, None)
        replace_custom_field_values(db, "lead", str(lead.id), row.get("customFields") or {})
        return lead.id

    name = str(row.get("name") or "").strip()
    owner = str(row.get("campaignOwner") or "").strip()
    campaign_type = str(row.get("type") or "").strip()
    if not name or not owner or not campaign_type:
        raise ValueError("Campaign name, owner, and type are required")
    if db.query(CRMCampaign.id).filter(func.lower(CRMCampaign.name) == name.lower()).first():
        raise ValueError("A campaign with this name already exists")
    campaign = CRMCampaign(
        name=name,
        campaign_owner=owner,
        type=campaign_type,
        status=str(row.get("status") or "Planned").strip(),
        start_date=str(row.get("startDate") or "").strip(),
        end_date=str(row.get("endDate") or "").strip(),
        description=str(row.get("description") or "").strip() or None,
        budgeted_cost=float(row.get("budgetedCost") or 0),
        actual_cost=float(row.get("actualCost") or 0),
        expected_revenue=float(row.get("expectedRevenue") or 0),
    )
    db.add(campaign)
    db.flush()
    replace_custom_field_values(db, "campaign", str(campaign.id), row.get("customFields") or {})
    return campaign.id


def _run_import_job(job_id: int):
    db = SessionLocal()
    try:
        job = db.query(DataImportJob).filter(DataImportJob.id == job_id).first()
        if job is None:
            return
        job.status = "running"
        db.commit()
        rows = list(job.source_rows or [])
        results = []
        successes = 0
        failures = 0
        for index, row in enumerate(rows, start=1):
            try:
                record_id = _create_import_record(db, job.entity_type, row)
                db.commit()
                successes += 1
                results.append({"row": index + 1, "status": "success", "record_id": record_id, "message": "Imported"})
            except Exception as error:
                db.rollback()
                failures += 1
                results.append({"row": index + 1, "status": "error", "message": str(error)[:500], "source_row": row})
            job = db.query(DataImportJob).filter(DataImportJob.id == job_id).first()
            if job is None:
                return
            job.processed_rows = index
            job.success_rows = successes
            job.failed_rows = failures
            job.results = results
            db.commit()
        job = db.query(DataImportJob).filter(DataImportJob.id == job_id).first()
        if job:
            job.status = "completed"
            job.completed_at = datetime.utcnow()
            job.source_rows = []
            db.commit()
    except Exception:
        db.rollback()
        job = db.query(DataImportJob).filter(DataImportJob.id == job_id).first()
        if job:
            job.status = "failed"
            job.completed_at = datetime.utcnow()
            db.commit()
    finally:
        db.close()


def _job_response(job: DataImportJob):
    return {
        "id": job.id,
        "entity_type": job.entity_type,
        "status": job.status,
        "total_rows": job.total_rows,
        "processed_rows": job.processed_rows,
        "success_rows": job.success_rows,
        "failed_rows": job.failed_rows,
        "results": job.results or [],
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
    }


@router.post("/imports", status_code=status.HTTP_202_ACCEPTED)
def create_import_job(
    payload: ImportRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user_id: int = Depends(get_current_user),
):
    job = DataImportJob(
        entity_type=payload.entity_type,
        status="queued",
        total_rows=len(payload.rows),
        source_rows=payload.rows,
        results=[],
        created_by=user_id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    background_tasks.add_task(_run_import_job, job.id)
    return _job_response(job)


@router.get("/imports/{job_id}")
def get_import_job(job_id: int, db: Session = Depends(get_db), user_id: int = Depends(get_current_user)):
    job = db.query(DataImportJob).filter(DataImportJob.id == job_id, DataImportJob.created_by == user_id).first()
    if job is None:
        raise HTTPException(status_code=404, detail="Import job not found")
    return _job_response(job)
