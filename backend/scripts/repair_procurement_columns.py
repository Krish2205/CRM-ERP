"""Add missing procurement columns to an existing SQLite database.

Use the normal Alembic migration for new installations. This repair supports
databases whose tables were created before the procurement migration ran.
"""
import argparse
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path


def repair(database: Path):
    database = database.resolve()
    if not database.is_file():
        raise ValueError("Database file does not exist")
    with closing(sqlite3.connect(database.as_uri() + "?mode=rw", uri=True)) as connection:
        tables = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if not {"purchase_orders", "suppliers", "purchase_requisitions"} <= tables:
            raise ValueError("Procurement tables are missing. Apply the Alembic migration first.")
        columns = {row[1] for row in connection.execute("PRAGMA table_info(purchase_orders)")}
        missing = {"supplier_id", "requisition_id"} - columns
        if not missing:
            return None
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        backup = database.with_name(database.name + "." + stamp + ".bak")
        with closing(sqlite3.connect(backup)) as destination:
            connection.backup(destination)
        try:
            connection.execute("BEGIN IMMEDIATE")
            if "supplier_id" in missing:
                connection.execute("ALTER TABLE purchase_orders ADD COLUMN supplier_id INTEGER REFERENCES suppliers(id)")
            if "requisition_id" in missing:
                connection.execute("ALTER TABLE purchase_orders ADD COLUMN requisition_id INTEGER REFERENCES purchase_requisitions(id)")
                connection.execute("CREATE UNIQUE INDEX uq_purchase_orders_requisition_id ON purchase_orders(requisition_id)")
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        return backup


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    args = parser.parse_args()
    result = repair(args.database)
    print(f"Columns repaired. Backup: {result}" if result else "Procurement columns already present.")
