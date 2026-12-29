"""Import model modules to ensure SQLAlchemy metadata is fully registered."""

# Keep imports module-level for metadata side effects.
import app.models.approval  # noqa: F401
import app.models.access_control  # noqa: F401
import app.models.bom  # noqa: F401
import app.models.bom_characteristics  # noqa: F401
import app.models.bom_item  # noqa: F401
import app.models.characteristics  # noqa: F401
import app.models.characteristics_v2  # noqa: F401
import app.models.crm  # noqa: F401
import app.models.custom_field  # noqa: F401
import app.models.data_import  # noqa: F401
import app.models.integration  # noqa: F401
import app.models.inventory  # noqa: F401
import app.models.procurement  # noqa: F401
import app.models.material  # noqa: F401
import app.models.production  # noqa: F401
import app.models.routing  # noqa: F401
import app.models.user  # noqa: F401
import app.models.workspace  # noqa: F401
import app.models.configuration_version  # noqa: F401
import app.models.configuration_list  # noqa: F401
