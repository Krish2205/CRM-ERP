import json
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.db.session import get_db
from app.models.crm import CRMLead, CRMLeadFollowUp, CRMWorkflowPipeline, CRMWorkflowRule
from app.models.characteristics_v2 import GlobalCharacteristic, GlobalCharacteristicValue
from app.api.v1.endpoints.characteristics_v2 import CRM_PICKLISTS


router = APIRouter()


class PipelinePayload(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    entity_type: str = Field(default="lead", min_length=2, max_length=50)
    stages: List[Dict[str, Any]] = Field(min_length=1)
    is_default: bool = False
    is_active: bool = True


class WorkflowRulePayload(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    from_stage: Optional[str] = None
    to_stage: str = Field(min_length=1, max_length=120)
    action_type: str = "create_activity"
    action_config: Dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True


def _pipeline_response(pipeline: CRMWorkflowPipeline):
    try:
        stages = json.loads(pipeline.stages or "[]")
    except (TypeError, ValueError):
        stages = []
    return {
        "id": pipeline.id,
        "name": pipeline.name,
        "entity_type": pipeline.entity_type,
        "stages": stages,
        "is_default": pipeline.is_default,
        "is_active": pipeline.is_active,
    }


def _rule_response(rule: CRMWorkflowRule):
    try:
        config = json.loads(rule.action_config or "{}")
    except (TypeError, ValueError):
        config = {}
    return {
        "id": rule.id,
        "pipeline_id": rule.pipeline_id,
        "name": rule.name,
        "from_stage": rule.from_stage,
        "to_stage": rule.to_stage,
        "action_type": rule.action_type,
        "action_config": config,
        "is_active": rule.is_active,
    }


def _default_stages(db: Session):
    config = CRM_PICKLISTS["lead-stage"]
    characteristic = db.query(GlobalCharacteristic).filter(GlobalCharacteristic.code == config["code"]).first()
    if characteristic:
        values = db.query(GlobalCharacteristicValue).filter(
            GlobalCharacteristicValue.characteristic_id == characteristic.id,
            GlobalCharacteristicValue.is_active.is_(True),
        ).order_by(GlobalCharacteristicValue.sequence, GlobalCharacteristicValue.id).all()
        names = [row.value for row in values]
    else:
        names = list(config["default_values"])
    return [{"name": name, "required_fields": [], "allowed_next_stages": names} for name in names]


def _get_default_pipeline(db: Session, entity_type: str = "lead"):
    pipeline = db.query(CRMWorkflowPipeline).filter(
        CRMWorkflowPipeline.entity_type == entity_type,
        CRMWorkflowPipeline.is_default.is_(True),
        CRMWorkflowPipeline.is_active.is_(True),
    ).first()
    if pipeline is None and entity_type == "lead":
        pipeline = CRMWorkflowPipeline(name="Default Lead Pipeline", entity_type="lead", stages=json.dumps(_default_stages(db)), is_default=True, is_active=True)
        db.add(pipeline)
        db.commit()
        db.refresh(pipeline)
    return pipeline


def get_pipeline_by_id(db: Session, pipeline_id: Optional[int], entity_type: str = "lead"):
    if pipeline_id is not None:
        pipeline = db.query(CRMWorkflowPipeline).filter(
            CRMWorkflowPipeline.id == pipeline_id,
            CRMWorkflowPipeline.entity_type == entity_type,
            CRMWorkflowPipeline.is_active.is_(True),
        ).first()
        if pipeline is None:
            raise HTTPException(status_code=422, detail="Selected pipeline is unavailable")
        return pipeline
    return _get_default_pipeline(db, entity_type)


@router.get("/pipelines")
def list_pipelines(entity_type: Optional[str] = None, db: Session = Depends(get_db)):
    if entity_type:
        _get_default_pipeline(db, entity_type.strip().lower())
    else:
        _get_default_pipeline(db, "lead")
    query = db.query(CRMWorkflowPipeline)
    if entity_type:
        query = query.filter(CRMWorkflowPipeline.entity_type == entity_type.strip().lower())
    return [_pipeline_response(pipeline) for pipeline in query.order_by(CRMWorkflowPipeline.entity_type, CRMWorkflowPipeline.name).all()]


@router.post("/pipelines", status_code=status.HTTP_201_CREATED)
def create_pipeline(payload: PipelinePayload, db: Session = Depends(get_db)):
    entity_type = payload.entity_type.strip().lower()
    if not entity_type.replace("_", "").isalnum():
        raise HTTPException(status_code=422, detail="Invalid pipeline record type")
    stages = _normalize_stages(payload.stages)
    if payload.is_default:
        db.query(CRMWorkflowPipeline).filter(CRMWorkflowPipeline.entity_type == entity_type).update({CRMWorkflowPipeline.is_default: False})
    pipeline = CRMWorkflowPipeline(name=payload.name.strip(), entity_type=entity_type, stages=json.dumps(stages), is_default=payload.is_default, is_active=payload.is_active)
    db.add(pipeline)
    db.commit()
    db.refresh(pipeline)
    return _pipeline_response(pipeline)


def _normalize_stages(raw_stages):
    names = []
    stages = []
    for raw in raw_stages:
        name = str(raw.get("name") or "").strip()
        if not name or name.lower() in {item.lower() for item in names}:
            raise HTTPException(status_code=422, detail="Pipeline stage names must be non-empty and unique")
        names.append(name)
        required = raw.get("required_fields") or []
        transitions = raw.get("allowed_next_stages") or []
        if not isinstance(required, list) or not all(isinstance(item, str) for item in required):
            raise HTTPException(status_code=422, detail=f"Required fields for {name} must be a list of field names")
        if not isinstance(transitions, list) or not all(isinstance(item, str) for item in transitions):
            raise HTTPException(status_code=422, detail=f"Allowed transitions for {name} must be a list of stage names")
        stages.append({"name": name, "required_fields": required, "allowed_next_stages": transitions})
    for stage in stages:
        unknown = set(stage["allowed_next_stages"]) - set(names)
        if unknown:
            raise HTTPException(status_code=422, detail=f"Unknown next stage(s) for {stage['name']}: {', '.join(sorted(unknown))}")
    return stages


@router.put("/pipelines/{pipeline_id}")
def update_pipeline(pipeline_id: int, payload: PipelinePayload, db: Session = Depends(get_db)):
    pipeline = db.query(CRMWorkflowPipeline).filter(CRMWorkflowPipeline.id == pipeline_id).first()
    if pipeline is None:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    stages = _normalize_stages(payload.stages)
    stage_names = {stage["name"] for stage in stages}
    previous_stages = {stage["name"] for stage in json.loads(pipeline.stages or "[]")}
    removed_stages = previous_stages - stage_names
    if pipeline.entity_type == "lead" and removed_stages:
        used = db.query(CRMLead.id).filter(
            or_(CRMLead.workflow_pipeline_id == pipeline.id, (CRMLead.workflow_pipeline_id.is_(None) if pipeline.is_default else False)),
            CRMLead.lead_status.in_(removed_stages),
        ).first()
        if used:
            raise HTTPException(status_code=409, detail="A stage is used by existing leads. Move those leads before removing the stage.")
    existing_rules = db.query(CRMWorkflowRule).filter(CRMWorkflowRule.pipeline_id == pipeline.id).all()
    if any(rule.to_stage not in stage_names or (rule.from_stage and rule.from_stage not in stage_names) for rule in existing_rules):
        raise HTTPException(status_code=409, detail="A workflow rule uses a stage being removed. Delete or update that rule first.")
    pipeline.name = payload.name.strip()
    pipeline.entity_type = payload.entity_type.strip().lower()
    pipeline.stages = json.dumps(stages)
    pipeline.is_active = payload.is_active
    pipeline.is_default = payload.is_default
    if payload.is_default:
        db.query(CRMWorkflowPipeline).filter(
            CRMWorkflowPipeline.entity_type == pipeline.entity_type,
            CRMWorkflowPipeline.id != pipeline.id,
        ).update({CRMWorkflowPipeline.is_default: False})
    db.commit()
    db.refresh(pipeline)
    return _pipeline_response(pipeline)


@router.delete("/pipelines/{pipeline_id}", status_code=204)
def delete_pipeline(pipeline_id: int, db: Session = Depends(get_db)):
    pipeline = db.query(CRMWorkflowPipeline).filter(CRMWorkflowPipeline.id == pipeline_id).first()
    if pipeline is None:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    if pipeline.is_default:
        raise HTTPException(status_code=409, detail="Choose another default pipeline before deleting this pipeline")
    if db.query(CRMLead.id).filter(CRMLead.workflow_pipeline_id == pipeline.id).first():
        raise HTTPException(status_code=409, detail="This pipeline is assigned to leads. Reassign those leads before deleting it.")
    db.delete(pipeline)
    db.commit()


@router.get("/rules")
def list_rules(pipeline_id: int, db: Session = Depends(get_db)):
    return [_rule_response(rule) for rule in db.query(CRMWorkflowRule).filter(CRMWorkflowRule.pipeline_id == pipeline_id).order_by(CRMWorkflowRule.id).all()]


@router.post("/pipelines/{pipeline_id}/rules", status_code=status.HTTP_201_CREATED)
def create_rule(pipeline_id: int, payload: WorkflowRulePayload, db: Session = Depends(get_db)):
    pipeline = db.query(CRMWorkflowPipeline).filter(CRMWorkflowPipeline.id == pipeline_id).first()
    if pipeline is None:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    if payload.action_type != "create_activity":
        raise HTTPException(status_code=422, detail="Unsupported workflow action")
    stages = {stage["name"] for stage in json.loads(pipeline.stages or "[]")}
    if payload.to_stage not in stages or (payload.from_stage and payload.from_stage not in stages):
        raise HTTPException(status_code=422, detail="Workflow rule references a stage outside this pipeline")
    try:
        if "due_in_days" in payload.action_config and int(payload.action_config["due_in_days"]) < 0:
            raise ValueError("due_in_days must be zero or greater")
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail="Reminder delay must be a non-negative number of days") from error
    rule = CRMWorkflowRule(
        pipeline_id=pipeline_id,
        name=payload.name.strip(),
        from_stage=payload.from_stage,
        to_stage=payload.to_stage,
        action_type=payload.action_type,
        action_config=json.dumps(payload.action_config),
        is_active=payload.is_active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return _rule_response(rule)


@router.delete("/rules/{rule_id}", status_code=204)
def delete_rule(rule_id: int, db: Session = Depends(get_db)):
    rule = db.query(CRMWorkflowRule).filter(CRMWorkflowRule.id == rule_id).first()
    if rule is None:
        raise HTTPException(status_code=404, detail="Workflow rule not found")
    db.delete(rule)
    db.commit()


def enforce_lead_stage_transition(db: Session, lead, previous_stage: Optional[str]):
    if previous_stage == lead.lead_status:
        return
    pipeline = get_pipeline_by_id(db, lead.workflow_pipeline_id, "lead")
    if pipeline is None:
        return
    stages = json.loads(pipeline.stages or "[]")
    target = next((stage for stage in stages if stage["name"] == lead.lead_status), None)
    if target is None:
        raise HTTPException(status_code=422, detail="Select an active stage from the default lead pipeline")
    source = next((stage for stage in stages if stage["name"] == previous_stage), None)
    if source and source.get("allowed_next_stages") and lead.lead_status not in source["allowed_next_stages"]:
        raise HTTPException(status_code=409, detail=f"Transition from {previous_stage} to {lead.lead_status} is not allowed")
    missing = []
    for field_name in target.get("required_fields", []):
        attr = {"assignedTo": "assigned_to", "leadSource": "lead_source", "leadStatus": "lead_status", "companyAddress": "company_address", "jobTitle": "job_title"}.get(field_name, field_name)
        value = getattr(lead, attr, None)
        if value is None or (isinstance(value, str) and not value.strip()):
            missing.append(field_name)
    if missing:
        raise HTTPException(status_code=422, detail=f"Complete required fields before entering {lead.lead_status}: {', '.join(missing)}")

    rules = db.query(CRMWorkflowRule).filter(
        CRMWorkflowRule.pipeline_id == pipeline.id,
        CRMWorkflowRule.to_stage == lead.lead_status,
        CRMWorkflowRule.is_active.is_(True),
    ).all()
    for rule in rules:
        if rule.from_stage and rule.from_stage != previous_stage:
            continue
        config = json.loads(rule.action_config or "{}")
        due_days = config.get("due_in_days")
        due_date = datetime.utcnow() + timedelta(days=max(0, int(due_days))) if due_days is not None else None
        db.add(CRMLeadFollowUp(
            lead_id=lead.id,
            entity_type="lead",
            record_id=str(lead.id),
            activity_type=str(config.get("activity_type") or "Task"),
            notes=str(config.get("notes") or rule.name),
            assigned_to=config.get("assigned_to"),
            next_follow_up_date=due_date,
            is_completed=False,
        ))
