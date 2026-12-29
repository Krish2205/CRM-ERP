from fastapi import APIRouter
from app.api.v1.endpoints import procurement
from app.api.v1.endpoints import configuration_packages
from app.api.v1.endpoints import auth, materials, bom, costing, characteristics, bom_versions, bom_variants, bom_assembly, bom_items, characteristics_v2, inventory, workspace, custom_fields, activities, workflows, search, data_imports, integrations

api_router = APIRouter()

# Authentication routes (no prefix, matches your frontend)
api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])

# Other routes
api_router.include_router(materials.router, prefix="/materials", tags=["materials"])
api_router.include_router(inventory.router, prefix="/inventory", tags=["inventory"])
api_router.include_router(procurement.router, prefix="/procurement", tags=["procurement"])
api_router.include_router(configuration_packages.router, prefix="/configuration-packages", tags=["configuration packages"])
api_router.include_router(bom.router, prefix="/bom", tags=["bom"])
api_router.include_router(bom_items.router)  # BOM Items with /bom-items prefix
api_router.include_router(bom_assembly.router, prefix="/bom")  # Assembly endpoints
api_router.include_router(bom_versions.router, prefix="/bom-versions", tags=["bom-versions"])
api_router.include_router(bom_variants.router)  # No prefix since router already has prefix="/bom-variants"
api_router.include_router(costing.router, prefix="/costing", tags=["costing"])
api_router.include_router(characteristics.router, prefix="/config", tags=["configuration"])
api_router.include_router(characteristics_v2.router)  # Already has /config prefix in router definition
api_router.include_router(workspace.router, prefix="/workspace", tags=["workspace"])
api_router.include_router(custom_fields.router, prefix="/custom-fields", tags=["custom-fields"])
api_router.include_router(activities.router, prefix="/activities", tags=["activities"])
api_router.include_router(workflows.router, prefix="/workflows", tags=["workflows"])
api_router.include_router(search.router, prefix="/search", tags=["search"])
api_router.include_router(data_imports.router, prefix="/data", tags=["data-imports"])
api_router.include_router(integrations.router, prefix="/integrations", tags=["integrations"])
