import unittest

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.db.model_registry  # noqa: F401
from app.db.base import Base
from app.models.custom_field import CustomFieldDefinition, CustomFieldValue
from app.models.configuration_version import ConfigurationVersion
from app.services.configuration_service import ConfigurationPackage, apply_configuration, export_configuration
from app.schemas.custom_field import CustomFieldDefinitionCreate, CustomFieldDefinitionUpdate
from app.api.v1.endpoints.custom_fields import create_custom_field_definition, update_custom_field_definition


class ConfigurationPackageTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine, autoflush=False)()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_merge_and_export(self):
        package = ConfigurationPackage.model_validate({
            "workspace": {"currency_code": "USD"},
            "fields": [{"entity_type": "lead", "field_key": "segment", "label": "Segment",
                        "data_type": "select", "options": ["A", "B"]}],
            "lists": [{"key": "channels", "name": "Channels", "values": ["Direct"]}],
        })
        apply_configuration(self.db, package, "Import")
        result = export_configuration(self.db)
        self.assertEqual(result["workspace"]["currency_code"], "USD")
        self.assertEqual(result["fields"][0]["field_key"], "segment")
        self.assertEqual(result["lists"][0]["values"], ["Direct"])
        self.assertEqual(self.db.query(ConfigurationVersion).count(), 2)
        apply_configuration(self.db, ConfigurationPackage(workspace=package.workspace), "Merge")
        self.assertEqual(self.db.query(CustomFieldDefinition).count(), 1)

    def test_reject_removing_used_choices(self):
        field = CustomFieldDefinition(entity_type="lead", field_key="segment", label="Segment",
                                      data_type="select", options=["A", "B"])
        self.db.add(field)
        self.db.flush()
        self.db.add(CustomFieldValue(field_id=field.id, entity_type="lead", record_id="1", value="B"))
        self.db.commit()
        payload = export_configuration(self.db)
        payload["fields"][0]["options"] = ["A"]
        with self.assertRaises(HTTPException):
            apply_configuration(self.db, ConfigurationPackage.model_validate(payload), "Import")
        self.assertEqual(field.options, ["A", "B"])

    def test_field_defaults_and_history(self):
        payload = CustomFieldDefinitionCreate(entity_type="lead", field_key="segment", label="Segment",
                                              data_type="select", options=["A", "B"], default_value="A",
                                              placeholder="Choose segment")
        field = create_custom_field_definition(payload, self.db)
        self.assertEqual(field.default_value, "A")
        with self.assertRaises(HTTPException):
            update_custom_field_definition(field.id, CustomFieldDefinitionUpdate(default_value="C"), self.db)
        update_custom_field_definition(field.id, CustomFieldDefinitionUpdate(default_value="B"), self.db)
        self.assertEqual(export_configuration(self.db)["fields"][0]["default_value"], "B")
        self.assertEqual(self.db.query(ConfigurationVersion).count(), 4)
