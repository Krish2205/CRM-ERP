from typing import Dict
from sqlalchemy.orm import Session
from app.models.routing import RoutingStep

class CostEngine:
    def __init__(self, db: Session):
        self.db = db

    def calculate_bom_cost(self, bom_tree: Dict, material_rates: Dict[str, float] = None) -> float:
        def calc_node_cost(node: Dict) -> float:
            if not node.get("components"):
                if material_rates and node["code"] in material_rates:
                    return material_rates[node["code"]]
                return node.get("standardCost", 0)

            total_cost = 0
            for comp in node["components"]:
                comp_cost = calc_node_cost(comp)
                scrap_multiplier = 1 + (comp.get("scrapPercent", 0) / 100)
                extended_cost = comp_cost * comp["quantity"] * scrap_multiplier
                total_cost += extended_cost

            return total_cost

        material_cost = calc_node_cost(bom_tree)

        # Add process cost
        process_cost = 0
        if "bomId" in bom_tree:
            routing_steps = self.db.query(RoutingStep).filter(
                RoutingStep.bom_id == bom_tree["bomId"],
                RoutingStep.is_active == True
            ).all()

            for step in routing_steps:
                if step.machine and step.machine.hour_rate:
                    cycle_hours = step.cycle_time / 60
                    cycle_cost = cycle_hours * step.machine.hour_rate
                    setup_cost = step.setup_time * step.machine.hour_rate
                    process_cost += cycle_cost + setup_cost

        return material_cost + process_cost

    def simulate_cost(self, bom_id: int, simulation_params: Dict) -> Dict:
        from app.services.bom_service import BOMService
        bom_service = BOMService(self.db)
        
        from app.models.bom import BOMHeader
        bom = self.db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        if not bom:
            raise ValueError(f"BOM {bom_id} not found")

        tree = bom_service.get_bom_tree(bom.material_id)
        material_rates = simulation_params.get("material_rates", {})
        
        simulated_cost = self.calculate_bom_cost(tree, material_rates)
        output_qty = simulation_params.get("output_qty") or tree.get("outputQty", 1.0)
        cost_per_kg = simulated_cost / output_qty

        baseline_cost = tree.get("totalCost", 0)
        margin_impact = ((simulated_cost - baseline_cost) / baseline_cost * 100) if baseline_cost > 0 else 0

        machine_hours = self._calculate_machine_hours(bom_id, output_qty)

        return {
            "totalCost": simulated_cost,
            "costPerKG": cost_per_kg,
            "costPerRoll": simulated_cost,
            "machineHours": machine_hours,
            "marginImpact": margin_impact,
            "simulationParams": simulation_params
        }

    def _calculate_machine_hours(self, bom_id: int, output_qty: float) -> float:
        routing_steps = self.db.query(RoutingStep).filter(
            RoutingStep.bom_id == bom_id,
            RoutingStep.is_active == True
        ).all()

        total_hours = 0
        for step in routing_steps:
            if step.output_rate > 0:
                production_hours = output_qty / step.output_rate
                total_hours += production_hours + step.setup_time

        return total_hours