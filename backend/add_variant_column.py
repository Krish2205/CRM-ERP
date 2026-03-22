#!/usr/bin/env python
"""Add variant_id column to bom_components table"""

from sqlalchemy import create_engine, text

engine = create_engine('sqlite:///./bopp_erp.db')

with engine.connect() as conn:
    try:
        # Add the variant_id column to bom_components table
        conn.execute(text("ALTER TABLE bom_components ADD COLUMN variant_id INTEGER"))
        conn.commit()
        print("✓ variant_id column added successfully to bom_components table")
    except Exception as e:
        error_str = str(e).lower()
        if "duplicate column name" in error_str:
            print("✓ Column already exists")
        else:
            print(f"Error: {e}")
