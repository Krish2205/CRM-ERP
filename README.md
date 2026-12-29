<div align="center">

# BOPP ERP

### Customer Relationship & Manufacturing Workspace

A practical guide to managing sales opportunities, product structures and inventory.

[Overview](#overview) · [Workspace guide](#workspace-guide) · [Sales walkthrough](#sales-walkthrough) · [BOM walkthrough](#bom-walkthrough) · [Demonstration guide](#demonstration-guide)

</div>

---

## Overview

BOPP ERP brings sales and manufacturing information into one workspace. Sales teams can follow enquiries from initial contact through quotation, order and invoice. Manufacturing teams can maintain bills of materials and review material availability.

![Illustration of the dashboard with workspace navigation, summary cards and recent quotations](docs/images/dashboard.svg)

*Illustrative dashboard with example data.*

### Who uses it?

| Team | Typical work |
| --- | --- |
| Sales | Track leads, prepare quotations and follow sales orders. |
| Marketing | Manage campaigns and review their activity. |
| Manufacturing | Maintain assemblies, components and material quantities. |
| Inventory | Review material records and stock levels. |
| Finance | Create and follow invoices from sales orders. |

Available areas and actions depend on the permissions assigned to each user.

## Workspace guide

1. Sign in with your workspace account.
2. Choose an area from the left navigation.
3. Use the list’s search and filters to find a record.
4. Select a record to review its details. Use the page actions to create or update information.
5. Save changes before leaving an edit form.

The theme control in the top bar offers Light, Dark and System preferences.

| Workspace area | Purpose |
| --- | --- |
| Dashboard | Review activity and recent work. |
| Campaigns | Organize marketing campaigns and budgets. |
| Leads | Track enquiries, owners and progress. |
| Quotations | Prepare and review proposed items and prices. |
| Sales Orders | Follow accepted quotations as orders. |
| Invoices | Create and track invoices. |
| Materials and Inventory | Review material records and stock quantities. |
| Procurement | Manage suppliers, purchase requests, orders and goods receipts. |
| Bill of Materials | Maintain assemblies and their component lists. |

## Sales walkthrough

The following example follows a customer enquiry through the sales process.

### 1. Record the enquiry

Open **Leads** and add the customer’s details. Record the source and owner so the team can identify the enquiry and its follow-up contact.

### 2. Prepare a quotation

Open **Quotations** and select **Create Quotation**. Enter the customer and item details, then review the quantities and prices before creating the quotation.

![Illustration of a quotation form with customer details and an item](docs/images/quotation.svg)

*Illustrative quotation form using example information.*

### 3. Create the order and invoice

When a quotation is accepted, open it and use **Convert** to create a sales order. Review the result in **Sales Orders**. Use **Create Invoice** when available, then review the resulting record in **Invoices**.

## BOM walkthrough

A bill of materials (BOM) describes the assemblies and components used to make a product. An assembly can contain additional assemblies or individual components.

![BOM structure view showing assemblies, components, quantities, requirements and actions](docs/images/bom-structure.png)

*Example of the BOM structure view.*

1. Open **Bill of Materials** and select the BOM to review.
2. Expand an assembly to see its components. Use **Expand all** or **Collapse all** to change the full view.
3. Search by name, material code or characteristic. Matching text is highlighted and matching branches open automatically.
4. Review quantities and the **Required** or **Optional** designation. Select the edit icon beside a quantity to change it, then save or cancel.
5. Open an item’s action menu to add a child, edit its details or delete it. Review the confirmation before deleting.

Assembly rows show their direct item count. Review notices identify quantities or characteristic values that may need attention. Units and costs appear when available.

## Materials and inventory

1. Open **Materials** to browse the material registry.
2. Search or filter by material type to narrow the list.
3. Select a material to review its details.
4. Open **Inventory** to review stock quantities and identify items needing attention.

## Dynamic Configuration Center

Open **Dynamic Config** from the sidebar. The overview links to workspace preferences, CRM lists and workflows, procurement terminology, product characteristics and classes, custom fields, and configuration packages.

Use the overview search to find a field, class, characteristic or pipeline by name or key. Product editors show where characteristics and classes are used. In **Custom fields**, set a field type, label, required status, order, placeholder and optional default, then review the form preview. **Choice lists** lets you maintain reusable options and copy them into choice fields.

Under **Templates & history**, preview starter fields, export a JSON package, or preview an imported package or saved version. Packages cover workspace preferences, custom fields and choice lists. Product definitions and CRM workflows remain managed in their own editors. Restoring merges matching definitions and preserves other fields.

## Procurement walkthrough

1. Open **Procurement → Suppliers** and create a supplier.
2. In **Requisitions**, create a request with materials, quantities and optional unit costs. Approve the draft when it is ready.
3. Select **Create order** on the approved request and choose the supplier. Alternatively, create an order directly under **Purchase orders**.
4. Select **Mark ordered** once the order has been placed with the supplier.
5. Select **Receive** and enter the quantities delivered. You can record partial deliveries. Each receipt adds stock to Inventory.
6. Open **Goods receipts** to review recorded deliveries.

## Demonstration guide

For a short presentation, prepare an example customer and a sample BOM in a demonstration workspace.

| Sequence | Show | Talking point |
| --- | --- | --- |
| 1 | Dashboard | Introduce the workspace and its main areas. |
| 2 | Lead details | Explain ownership and progress. |
| 3 | Quotation and sales order | Show how an accepted quotation becomes an order. |
| 4 | Invoice | Explain how the order can be followed into invoicing. |
| 5 | BOM structure | Expand an assembly, search for a component and demonstrate quantity editing. |
| 6 | Materials and Inventory | Connect the product structure to material and stock records. |

Use sample records for live edits so the presentation does not change production data.

## Common questions

**Why is an action unavailable?** Your workspace role may not include that action. Contact your workspace administrator for help.

**Why is a list empty?** Clear the search and filters. If the list remains empty, there may be no records to display.

**Why is the dashboard unavailable?** The application service may be unavailable. Ask the person managing the installation to check it, then retry.

## Starting the application

For an installed desktop copy, open the application from the desktop or Start menu.

<details>
<summary>Developer setup for a local checkout</summary>

Install Node.js and Python 3.10 or later. From the project root, install the JavaScript dependencies.

```powershell
npm install
npm install --prefix frontend
```

Create the backend environment and install its dependencies.

```powershell
python -m venv backend/venv
.\backend\venv\Scripts\python.exe -m pip install -r backend/requirements.txt
```

Review `backend/.env.example` and `frontend/.env.example` for the installation. Prepare the database using the project migrations. For an existing database, back it up and review [Operations](docs/operations.md) first.

```powershell
Set-Location backend
.\venv\Scripts\python.exe -m alembic upgrade head
Set-Location ..
npm start
```

The development frontend runs at `http://localhost:5173` and the backend at `http://127.0.0.1:8000`. On macOS or Linux, use `backend/venv/bin/python` in place of the Windows virtual environment executable.

Additional implementation details are in the [technical reference](docs/technical-reference.md).

</details>
