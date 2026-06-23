import asyncio
import sys
import unittest
from pathlib import Path

import httpx


ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
  sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402


class ErrorHandlingTests(unittest.TestCase):
  @classmethod
  def setUpClass(cls):
    cls.transport = httpx.ASGITransport(app=app)
    cls.base_url = "http://testserver"

  def request(self, method, url, **kwargs):
    async def run_request():
      async with httpx.AsyncClient(
        transport=self.transport,
        base_url=self.base_url,
      ) as client:
        response = await client.request(method, url, **kwargs)
        await response.aread()
        return response

    return asyncio.run(run_request())

  def test_unknown_route_returns_standard_404(self):
    response = self.request("GET", "/api/v1/this-route-does-not-exist")
    self.assertEqual(response.status_code, 404)
    payload = response.json()
    self.assertIn("detail", payload)

  def test_protected_me_endpoint_requires_auth(self):
    response = self.request("GET", "/api/v1/auth/me")
    self.assertIn(response.status_code, (401, 403))
    payload = response.json()
    self.assertIn("detail", payload)

  def test_register_validation_errors_are_structured(self):
    response = self.request("POST", "/api/v1/auth/register", json={})
    self.assertEqual(response.status_code, 422)
    payload = response.json()
    self.assertIn("detail", payload)
    self.assertIsInstance(payload["detail"], list)
    self.assertGreater(len(payload["detail"]), 0)

  def test_crm_quotes_endpoint_requires_authentication(self):
    response = self.request(
      "POST",
      "/api/quotations",
      json={
        "items": [{"name": "Test Item", "quantity": 1, "price": 10}],
        "tax": 0,
        "discount": 0,
      },
    )
    self.assertEqual(response.status_code, 401)
    payload = response.json()
    self.assertIn("error", payload)
    self.assertEqual(payload["error"].get("code"), "unauthorized")
    self.assertIn("detail", payload)
    self.assertIn("Missing bearer token", str(payload["detail"]))

  def test_crm_delete_version_endpoint_requires_authentication(self):
    response = self.request(
      "DELETE",
      "/api/quotations/1/versions/1",
    )
    self.assertEqual(response.status_code, 401)
    payload = response.json()
    self.assertIn("error", payload)
    self.assertEqual(payload["error"].get("code"), "unauthorized")
    self.assertIn("detail", payload)
    self.assertIn("Missing bearer token", str(payload["detail"]))


if __name__ == "__main__":
  unittest.main(verbosity=2)
