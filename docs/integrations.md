# Integration API

The current public API is versioned under `/api/v1`. Existing routes stay available while integrations use this versioned prefix.

## API credentials

Use an administrator account with `integrations:manage` to create credentials. Select permission scopes that the account already has. The credential secret is returned only when created; the database stores its SHA-256 hash. Credentials can expire after 1 to 365 days and can be revoked with `DELETE /api/v1/integrations/credentials/{id}`.

Send the secret as a bearer token:

```http
Authorization: Bearer crm_live_...
```

Every request checks both the credential scopes and the account's current role permissions, so removing a role permission also removes that permission from existing credentials.

## Webhooks

Create a subscription with an HTTPS URL and one or more event types using `POST /api/v1/integrations/webhooks`. The signing secret is returned once and stored encrypted with the application `SECRET_KEY`. Current lead events are `leads.created`, `leads.updated`, and `leads.deleted`.

Webhook requests include `X-CRM-Event`, `X-CRM-Event-ID`, and `X-CRM-Signature`. Verify the signature as HMAC-SHA256 over the exact raw request body, using the signing secret. Delivery attempts and bounded response details are available from `GET /api/v1/integrations/deliveries?limit=100`. Failed deliveries can be retried with `POST /api/v1/integrations/deliveries/{id}/retry`. Reusing an event ID for the same subscription and event type does not enqueue another delivery.

`POST /api/v1/integrations/events/{event_type}/dispatch` allows an authorized integration to dispatch a configured event manually. Lead create, update, and delete routes also emit the lead events automatically.

Deliveries currently run as FastAPI background tasks in the serving process. Delivery records and outcomes persist in the database; a dedicated external worker queue can replace this execution layer as deployment scale requires.
