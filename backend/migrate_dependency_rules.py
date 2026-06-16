import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent))

from sqlalchemy.orm import Session
from app.db.session import SessionLocal
from app.models.characteristics_v2 import (
    CharacteristicDependencyRule,
    DependencyRule,
    DependencyRuleCondition,
    DependencyRuleAction
)

def migrate_rules():
    db: Session = SessionLocal()
    try:
        old_rules = db.query(CharacteristicDependencyRule).all()
        print(f"Found {len(old_rules)} old dependency rules to migrate.")

        migrated_count = 0
        for old in old_rules:
            # 1. Create Rule Header
            new_rule = DependencyRule(
                class_id=old.class_id,
                name=old.name,
                sequence=old.sequence,
                is_active=True
            )
            db.add(new_rule)
            db.flush()  # to get new_rule.id

            # 2. Create Condition (from source_characteristic)
            cond_operator = "EQUALS"
            # If source_values has multiple values, we technically treat it as IN. 
            # In V2, EQUALS also works with lists if frontend is sending lists. 
            # We'll use IN if > 1 values, or EQUALS if 1 or 0 values.
            if old.source_values and len(old.source_values) > 1:
                cond_operator = "IN"

            condition = DependencyRuleCondition(
                rule_id=new_rule.id,
                source_characteristic_id=old.source_characteristic_id,
                operator=cond_operator,
                values=old.source_values or [],
                sequence=1
            )
            db.add(condition)

            # 3. Create Action
            action_type = "RESTRICT_VALUES"
            message = old.message
            if old.rule_type == "NUMERIC_CONSTRAINT":
                # For numeric constraints, map it to a RESTRICT_VALUES equivalent conceptually or we can map it to a custom type later. 
                # Let's map it as RESTRICT_VALUES with numeric context in message if needed, or create NUMERIC_CONSTRAINT as a generic rule type.
                # Actually, our architecture defined action_types: SHOW, HIDE, RESTRICT_VALUES, MAKE_MANDATORY, MAKE_OPTIONAL, SET_DEFAULT.
                # Numeric constraints are not fully supported in new architecture natively without a custom action.
                # Let's map it as RESTRICT_VALUES but we'll preserve the numeric operator and value in message or skip.
                action_type = "NUMERIC_CONSTRAINT" # Preserving for custom handling just in case, though the schema may not explicitly validate it yet.

            action = DependencyRuleAction(
                rule_id=new_rule.id,
                action_type=action_type if old.rule_type != "VALUE_FILTER" else "RESTRICT_VALUES",
                target_characteristic_id=old.target_characteristic_id,
                target_values=old.allowed_values or [],
                message=message,
                sequence=1
            )
            # If it's NUMERIC_CONSTRAINT we might want to store numeric_value and operator in target_values or something. 
            # But in the V2 logic we saw `rule.numeric_value` in the old UI which was removed. 
            # Let's just migrate what we have into target_values as JSON strings.
            if old.rule_type == "NUMERIC_CONSTRAINT":
                action.target_values = [str(old.numeric_operator), str(old.numeric_value)]

            db.add(action)
            migrated_count += 1

        db.commit()
        print(f"Successfully migrated {migrated_count} rules to V2 format.")

    except Exception as e:
        db.rollback()
        print(f"Error during migration: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    migrate_rules()
