from app.models.material import Material, MaterialCharacteristicValue
from app.models.bom import (
    BOMHeader,
    BOMComponent,
    BOMRevisionHistory,
    BOMChangeOrder,
    BOMAlternate,
    BOMSubstitute,
    BOMWhereUsed
)
from app.models.bom_item import (
    BOMSimple,
    BOMItem,
    ItemType
)
from app.models.characteristics import (
    Characteristic,
    CharacteristicValue,
    ProductCharacteristic,
    SuperBOM,
    SuperBOMComponent,
    BOMConfiguration,
    ConfigurationBOM,
    ConfigurationBOMComponent
)
from app.models.characteristics_v2 import (
    GlobalCharacteristic,
    GlobalCharacteristicValue,
    CharacteristicClass,
    CharacteristicClassItem,
    CharacteristicDependencyRule,
    DependencyRule,
    DependencyRuleCondition,
    DependencyRuleAction
)
from app.models.bom_characteristics import (
    BOMCharacteristic,
    BOMCharacteristicValue,
    BOMVersion,
    BOMVersionRevision,
    BOMVersionComponent,
    BOMSelectionVariant
)
from app.models.user import User
from app.models.access_control import (
    Role,
    Permission,
    RolePermission,
    UserRole,
)
from app.models.approval import ApprovalLog
from app.models.crm import (
    CRMUser, CRMCampaign, CRMLead, CRMCompanyProfile, CRMQuotation, CRMQuotationItem, CRMQuotationVersion, CRMInvoice,
    CRMLeadFollowUp, CRMSalesOrder, CRMSalesOrderItem
)

__all__ = [
    "Material",
    "MaterialCharacteristicValue",
    "BOMHeader",
    "BOMComponent",
    "BOMRevisionHistory",
    "BOMChangeOrder",
    "BOMAlternate",
    "BOMSubstitute",
    "BOMWhereUsed",
    "BOMCharacteristic",
    "BOMCharacteristicValue",
    "BOMVersion",
    "BOMVersionRevision",
    "BOMVersionComponent",
    "BOMSelectionVariant",
    "Characteristic",
    "CharacteristicValue",
    "ProductCharacteristic",
    "SuperBOM",
    "SuperBOMComponent",
    "BOMConfiguration",
    "ConfigurationBOM",
    "ConfigurationBOMComponent",
    "GlobalCharacteristic",
    "GlobalCharacteristicValue",
    "CharacteristicClass",
    "CharacteristicClassItem",
    "CharacteristicDependencyRule",
    "DependencyRule",
    "DependencyRuleCondition",
    "DependencyRuleAction",
    "User",
    "Role",
    "Permission",
    "RolePermission",
    "UserRole",
    "BOMSimple",
    "BOMItem",
    "ItemType",
    "CRMUser",
    "CRMCampaign",
    "CRMLead",
    "CRMCompanyProfile",
    "CRMQuotation",
    "CRMQuotationItem",
    "CRMQuotationVersion",
    "CRMInvoice",
    "CRMLeadFollowUp",
    "CRMSalesOrder",
    "CRMSalesOrderItem"
]
