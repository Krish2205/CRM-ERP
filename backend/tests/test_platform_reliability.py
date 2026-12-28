import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import httpx
from alembic.config import Config
from alembic.script import ScriptDirectory

from app.main import app


class PlatformReliabilityTests(unittest.TestCase):
    def request(self, path):
        async def run():
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
                return await client.get(path)

        return asyncio.run(run())

    def test_liveness_and_request_diagnostics(self):
        response = self.request("/health/live")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")
        self.assertTrue(response.headers["X-Request-ID"])
        self.assertIn("app;dur=", response.headers["Server-Timing"])

    def test_readiness_reports_database_failure(self):
        with patch("app.main.erp_engine.connect", side_effect=RuntimeError("unavailable")):
            response = self.request("/health/ready")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["database"], "unavailable")

    def test_missing_route_has_request_reference(self):
        response = self.request("/missing-resource")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["error"]["request_id"], response.headers["X-Request-ID"])

    def test_migration_chain_has_one_head(self):
        config = Config(str(BACKEND_DIR / "alembic.ini"))
        config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
        scripts = ScriptDirectory.from_config(config)
        self.assertEqual(len(scripts.get_heads()), 1)
        self.assertGreater(len(list(scripts.walk_revisions())), 1)


if __name__ == "__main__":
    unittest.main()
