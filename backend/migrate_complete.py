import sqlite3
import os

def migrate():
    crm_path = 'bopp_crm.db'
    erp_path = 'bopp_erp.db'
    
    if not os.path.exists(crm_path):
        print(f"Source {crm_path} not found.")
        return
    
    print(f"Connecting to {crm_path} (source) and {erp_path} (target)...")
    src = sqlite3.connect(crm_path)
    dst = sqlite3.connect(erp_path)
    
    src_cur = src.cursor()
    dst_cur = dst.cursor()
    
    def get_columns(cursor, table):
        cursor.execute(f"PRAGMA table_info({table})")
        return [row[1] for row in cursor.fetchall()]

    def migrate_table(src_table, dst_table, mapping=None):
        print(f"Migrating {src_table} -> {dst_table}...")
        try:
            src_cols = get_columns(src_cur, src_table)
            if not src_cols:
                print(f"  Source table {src_table} has no columns or doesn't exist.")
                return

            src_cur.execute(f"SELECT * FROM {src_table}")
            rows = src_cur.fetchall()
            
            if not rows:
                print(f"  No rows in {src_table}. Skipping.")
                return

            dst_cols = get_columns(dst_cur, dst_table)
            # Find common columns
            common_cols = [c for c in src_cols if c in dst_cols]
            
            if mapping:
                for src_c, dst_c in mapping.items():
                    if src_c in src_cols and dst_c in dst_cols:
                        if dst_c not in common_cols:
                            common_cols.append(dst_c)

            # Build query
            col_list = ",".join(common_cols)
            placeholders = ",".join(["?"] * len(common_cols))
            
            count = 0
            for row in rows:
                # Map row values to common columns
                row_dict = dict(zip(src_cols, row))
                values = []
                for col in common_cols:
                    # Handle mapping if specified
                    found = False
                    if mapping:
                        for s_c, d_c in mapping.items():
                            if d_c == col and s_c in row_dict:
                                values.append(row_dict[s_c])
                                found = True
                                break
                    if not found:
                        values.append(row_dict.get(col))
                
                try:
                    dst_cur.execute(f"INSERT OR IGNORE INTO {dst_table} ({col_list}) VALUES ({placeholders})", values)
                    count += 1
                except Exception as e:
                    print(f"  Error inserting row into {dst_table}: {e}")
            
            print(f"  Migrated {count} rows.")
        except Exception as e:
            print(f"  Failed to migrate {src_table}: {e}")

    # 1. Migrate CRM Users
    migrate_table("users", "crm_users")
    
    # 2. Migrate Campaigns
    migrate_table("campaigns", "campaigns")
    
    # 3. Migrate Leads
    migrate_table("leads", "leads")
    
    # 4. Migrate Quotations
    migrate_table("quotations", "quotations")
    
    # 5. Migrate Quotation Items
    migrate_table("quotation_items", "quotation_items")
    
    # 6. Migrate Invoices
    migrate_table("invoices", "invoices")

    dst.commit()
    src.close()
    dst.close()
    print("Full Migration complete!")

if __name__ == "__main__":
    migrate()
