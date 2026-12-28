# Operations

- `GET /health/live` reports whether the application process is responding.
- `GET /health/ready` checks the database connection and returns HTTP 503 when it is unavailable.
- API responses include `X-Request-ID` for correlating a request with application logs and `Server-Timing` for elapsed application time in milliseconds.

Use the readiness endpoint when deciding whether to route traffic to an instance. Apply the project's Alembic migrations before starting a deployment against an existing database.
