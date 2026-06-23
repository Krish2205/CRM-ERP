from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.services.cost_engine import CostEngine
from pydantic import BaseModel
from typing import Dict

router = APIRouter()

class CostSimulationRequest(BaseModel):
    bomId: int
    simulationParams: Dict

@router.post("/simulate")
def simulate_cost(
    request: CostSimulationRequest,
    db: Session = Depends(get_db)
):
    try:
        cost_engine = CostEngine(db)
        result = cost_engine.simulate_cost(
            bom_id=request.bomId,
            simulation_params=request.simulationParams
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))