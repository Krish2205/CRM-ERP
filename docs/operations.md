# Operations

- `GET /health/live` reports whether the application process is responding.
- `GET /health/ready` checks the database connection and returns HTTP 503 when it is unavailable.
- API responses include `X-Request-ID` for correlating a request with application logs and `Server-Timing` for elapsed application time in milliseconds.

Use the readiness endpoint when deciding whether to route traffic to an instance. Apply the project's Alembic migrations before starting a deployment against an existing database.

Run the following from the `backend` directory to inspect and apply migrations.

```sh
alembic current
alembic heads
alembic upgrade head
```

Alembic reads `DATABASE_URL` from the same settings as the application. Relative SQLite paths resolve against the backend directory. Existing databases without an Alembic revision may require a reviewed baseline before upgrading. Back up the database before applying migrations.

Run the platform regression tests from `backend` with `python -m unittest discover -s tests`.
