# BOPP ERP · CRM & Manufacturing Workspace

**Manage customer opportunities, sales documents and manufacturing structures in one workspace.**

BOPP ERP brings customer relationship management and manufacturing planning together. Sales teams can track enquiries and prepare quotations. Operations teams can organize materials and bills of materials (BOMs). Finance teams can follow orders and invoices.

This guide introduces the workspace and walks through a typical day. The dashboard and quotation illustrations use example data.

![Illustration of the workspace dashboard with navigation, summary cards and recent quotations](docs/images/dashboard.svg)

## What you can do

| Area | What it helps you do |
| --- | --- |
| Dashboard | See a summary of activity and recent work. |
| Campaigns | Organize marketing activities and their budgets. |
| Leads | Track potential customers, ownership and progress. |
| Quotations | Prepare and review proposed prices and items. |
| Sales orders | Follow accepted quotations as sales orders. |
| Invoices | Create and track invoices from sales orders. |
| Materials & inventory | Browse material records and stock information. |
| Bill of Materials | Organize assemblies and the components they contain. |

## Getting around

1. Sign in with your workspace account.
2. Use the left navigation to open an area such as **Leads** or **Materials**.
3. Use the search and filters on a list to find a record. Select a record to see its details.
4. Use the actions on the page to create or update records. Save your changes when finished.
5. Use the theme control in the top bar to choose Light, Dark or System.

The areas and actions you see depend on your workspace permissions.

## Walkthrough 1 · Follow a sales opportunity

### 1. Record the enquiry

Open **Leads** and add the customer’s details. Record the source and owner so the team knows where the enquiry came from and who is following up.

### 2. Prepare a quotation

Open **Quotations** and choose **Create Quotation**. Enter the customer and item details, review the quantities and prices, then create the quotation.

![Illustrative quotation form showing customer details and an item](docs/images/quotation.svg)

### 3. Continue the sale

When a quotation has been accepted, open it and use **Convert** to create a sales order. Review the order in **Sales Orders**. Use **Create Invoice** when that action is available, then follow the invoice in **Invoices**.

## Walkthrough 2 · Review a manufacturing BOM

A bill of materials lists the assemblies and components needed for a product. A parent assembly can contain other assemblies or components.

![BOM structure showing assemblies, expanded components, quantities, requirements and action menus](docs/images/bom-structure.png)

*Example from the BOM structure view.*

1. Open **Bill of Materials** and select the BOM you want to review.
2. Expand an assembly using its arrow to see the items underneath it. Use **Expand all** or **Collapse all** to change the whole view.
3. Search by name or material code to find an item. Matches are highlighted and their branches open automatically.
4. Review the quantity and whether each item is required or optional. Select the edit icon beside a quantity to change it, then save or cancel.
5. Open an item’s actions menu to add a child, edit its details or delete the item. Review the confirmation before deleting.

Assembly rows show their direct item count. Review notices flag quantities or characteristic values that may need attention. Units and cost information appear when available.

## Walkthrough 3 · Check materials and stock

1. Open **Materials** to browse the material registry.
2. Use the material type filters or search to narrow the list.
3. Open a material to review its details.
4. Open **Inventory** to review stock quantities and identify items needing attention.

## Suggested presentation

For a short live demonstration, use an example customer and a sample BOM:

1. Start on the dashboard and introduce the main work areas.
2. Open a lead and explain ownership and status.
3. Show a quotation and its path to a sales order and invoice.
4. Open a BOM, expand an assembly, search for a component and show inline quantity editing.
5. Finish on Materials or Inventory to connect the product structure to stock.

Use a prepared demonstration workspace for edits so you do not change live records during the presentation.

## Common questions

**Why can’t I see an action?** Your role may not have access to that area or action. Ask your workspace administrator.

**Why is a list empty?** Clear the filters or search again. If no records exist yet, create one if your role allows it.

**Why is the dashboard unavailable?** The application service may not be running or may be unavailable. Ask the person managing the installation to check it, then retry.

## Starting the application

For an installed desktop copy, open the application from the desktop or Start menu. For a developer checkout, the project can start the backend, frontend and desktop window together after dependencies and the database are prepared.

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

Review the environment examples in `backend/.env.example` and `frontend/.env.example` for your installation. Prepare the database using the project’s migrations. For an existing database, back it up and review the migration instructions in [Operations](docs/operations.md) first.

```powershell
Set-Location backend
.\venv\Scripts\python.exe -m alembic upgrade head
Set-Location ..
npm start
```

The development frontend is available at `http://localhost:5173` and the backend at `http://127.0.0.1:8000`. On macOS or Linux, use `backend/venv/bin/python` in place of the Windows virtual environment executable.

</details>
