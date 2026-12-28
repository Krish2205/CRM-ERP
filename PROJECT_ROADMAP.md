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

## Remaining steps

### Step 7 — Configure workspace options and starter templates

Move lead sources, activity types, and similar fixed option lists into workspace-managed settings. Offer optional starter configurations for common business patterns, such as professional services, manufacturing, distribution, and subscription sales. Templates seed editable workspace configuration and support a blank setup. Prevent removal of options still referenced by records, or provide an explicit migration path.

**Done when:** admins can manage options without code changes, existing records remain readable, and new workspaces can preview and edit a starter setup before applying it.

**Commit:** `feat(config): add workspace options and editable templates`

### Step 8 — Add configurable workflows and shared activities

Support multiple pipelines with configurable stages, order, required fields, and permitted transitions. Add lightweight automation rules triggered by record creation, field changes, or stage transitions, with loop protection and a clear activity log. Provide a shared timeline for notes, calls, meetings, emails, tasks, and status changes, including assignment, due dates, and reminders.

**Done when:** a workspace can configure a pipeline and basic rules, the API enforces them, and users can manage assigned activities from records in one consistent timeline.

**Commit:** `feat(workflows): add configurable pipelines and activities`

### Step 9 — Improve navigation, record views, and analytics

Add saved filters and views, configurable visible columns, bulk actions, better empty states, and cross-module search. Add a command menu for common navigation and actions. Let users configure dashboard widgets and build permission-aware reports with filters and CSV export. Keep the layout responsive and keyboard accessible.

**Done when:** users can save and reuse list views, perform supported bulk actions, find records across modules, and save dashboard or report configurations.

**Commit:** `feat(ux): add configurable views search and analytics`

### Step 10 — Build reliable data import and export

Add guided CSV import with field mapping, validation preview, duplicate handling, row-level errors, and a downloadable result. Expand exports to respect filters and permissions. Run large imports as tracked background jobs.

**Done when:** admins can preview and fix mappings before import, retry failed rows, and inspect job progress and results.

**Commit:** `feat(data): add mapped imports and tracked exports`

### Step 11 — Add integration foundations

Provide documented API versioning, scoped API credentials, webhook subscriptions, delivery logs, retries, and idempotency for supported integration events. Add connection settings for selected external services only when credentials and requirements are configured.

**Done when:** admins can manage scoped credentials and webhook endpoints, inspect delivery outcomes, and safely retry failed deliveries.

**Commit:** `feat(integrations): add scoped API access and webhooks`

### Step 12 — Strengthen security and platform reliability

Review permissions across modules and actions, expose role configuration clearly, and add audit entries for sensitive changes and administrative actions. Ensure custom fields and configurable workflows follow the same access rules as their parent records. Standardize API schemas and error responses, add request tracing and actionable health checks, review indexes and migration paths, and cover critical behavior with regression tests.

**Done when:** role access can be reviewed and managed, key changes record actor/time/action/record, critical flows have regression coverage, and operational failures and schema migrations are diagnosable.

**Commit:** `chore(platform): strengthen security and reliability`

## Working rules

- Implement one step at a time and provide its commit message with the result.
- Prefer shared components and API services over copied per-module logic.
- Keep industry-specific options in workspace configuration or editable templates.
- Preserve current behavior with defaults and migrations when adding configuration.
- Do not couple custom field values to quotation version snapshots unless version history explicitly requires that behavior.
