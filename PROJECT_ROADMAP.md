# Product Upgrade Roadmap

## Product goal

Make the CRM and ERP useful across industries by letting each workspace configure its terminology, record data, workflows, and views. Shared platform behavior should come from settings and configuration, not industry-specific constants embedded in the UI or API.

Each numbered step is intended to be implemented and committed independently. Keep existing data and workflows compatible while migrating each area.

## Completed

| Step | Upgrade | Commit message |
| --- | --- | --- |
| 1 | Workspace settings model and settings API | `feat(settings): add configurable workspace preferences` |
| 2 | Apply workspace currency, locale, timezone, and terminology preferences | `feat(settings): apply workspace preferences across the app` |
| 3 | Custom field definitions, validation, and configuration UI | `feat(custom-fields): add configurable field definitions` |
| 4 | Custom fields in lead create and edit workflows | `feat(leads): integrate custom fields into create and edit workflows` |
| 5 | Custom fields in quotation create and edit workflows | `feat(quotations): integrate custom fields into create and edit workflows` |
| 6 | Custom fields in campaigns, sales orders, and invoices | `feat(crm): add custom fields to remaining core records` |
| 7 | Configurable CRM options and editable starter configurations | `feat(config): add workspace options and editable templates` |
| 8 | Lead pipelines, guarded transitions, stage-triggered activities, and shared timelines | `feat(workflows): add configurable pipelines and activities` |
| 9 | Cross-module search, saved CRM views, and dashboard widget preferences | `feat(ux): add configurable views search and analytics` |
| 10 | Guided CSV imports for leads and campaigns, tracked row results with retries, duplicate checks, templates, and filtered CSV exports across core CRM records | `feat(data): add mapped imports and tracked exports` |
| 11 | Versioned integration APIs, permission-scoped revocable credentials, signed owner-scoped webhook subscriptions, lead event delivery logs, idempotent event IDs, and manual retry | `feat(integrations): add scoped API access and webhooks` |
| 12 (operations) | Health endpoints, request timing and references, consistent error serialization, shared migration database settings, and regression coverage | `feat(ops): improve platform diagnostics and migration reliability` |

## Remaining steps

### Step 12 — Remaining access and audit work

Review permissions across modules and actions, expose role configuration clearly, and add audit entries for sensitive changes and administrative actions. Ensure custom fields and configurable workflows follow the same access rules as their parent records. Operational health, request diagnostics, error serialization, and migration configuration are recorded above.

**Done when:** role access can be reviewed and managed, key changes record actor/time/action/record, critical flows have regression coverage, and operational failures and schema migrations are diagnosable.

**Commit:** `chore(platform): strengthen security and reliability`

## Working rules

- Implement one step at a time and provide its commit message with the result.
- Prefer shared components and API services over copied per-module logic.
- Keep industry-specific options in workspace configuration or editable templates.
- Preserve current behavior with defaults and migrations when adding configuration.
- Do not couple custom field values to quotation version snapshots unless version history explicitly requires that behavior.
