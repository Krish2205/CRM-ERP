# ✅ Complete Testing Guide - Configurable Manufacturing System

## 🧪 Testing Checklist

### Phase 1: Backend Endpoints Testing

#### 1.1 Characteristics CRUD
- [ ] **Create Characteristic**
  ```bash
  POST http://localhost:8000/api/v1/config/characteristics/
  {
    "char_code": "ENGINE_TYPE",
    "char_name": "Engine Type",
    "data_type": "String",
    "unit": null,
    "description": "Vehicle engine type",
    "is_mandatory": true
  }
  ```
  Expected: 200 OK with characteristic ID

- [ ] **List Characteristics**
  ```bash
  GET http://localhost:8000/api/v1/config/characteristics/
  ```
  Expected: 200 OK with list of characteristics

- [ ] **Get Single Characteristic**
  ```bash
  GET http://localhost:8000/api/v1/config/characteristics/{id}
  ```
  Expected: 200 OK with characteristic details

- [ ] **Update Characteristic**
  ```bash
  PUT http://localhost:8000/api/v1/config/characteristics/{id}
  {
    "char_name": "Updated Name"
  }
  ```
  Expected: 200 OK with updated data

#### 1.2 Characteristic Values
- [ ] **Add Value**
  ```bash
  POST http://localhost:8000/api/v1/config/characteristics/{char_id}/values/
  {
    "value_code": "PETROL",
    "value_description": "Petrol Engine",
    "numeric_value": null,
    "sort_order": 1
  }
  ```
  Expected: 200 OK with value ID

- [ ] **List Values**
  ```bash
  GET http://localhost:8000/api/v1/config/characteristics/{char_id}/values/
  ```
  Expected: 200 OK with sorted values

- [ ] **Add Multiple Values**
  Create: DIESEL, HYBRID for ENGINE_TYPE
  Expected: Each returns 200 OK

#### 1.3 Product Characteristics
- [ ] **Assign to Product**
  ```bash
  POST http://localhost:8000/api/v1/config/product-characteristics/
  {
    "product_id": {material_id},
    "char_id": {engine_char_id},
    "is_required": true,
    "sequence": 1
  }
  ```
  Expected: 200 OK

- [ ] **Get Product Characteristics**
  ```bash
  GET http://localhost:8000/api/v1/config/product-characteristics/product/{product_id}
  ```
  Expected: 200 OK with all assigned characteristics

#### 1.4 BOM Versions
- [ ] **Create New Version**
  ```bash
  POST http://localhost:8000/api/v1/bom/{bom_id}/create-version
  {
    "change_description": "Test version creation",
    "reason_for_change": "Testing purposes"
  }
  ```
  Expected: 200 OK with new BOM ID and revision letter

- [ ] **Modify Components**
  ```bash
  POST http://localhost:8000/api/v1/bom/{bom_id}/modify-components
  {
    "changes": [
      {
        "action": "add",
        "component_id": 10,
        "quantity": 2,
        "uom": "PC"
      }
    ],
    "change_description": "Added new component"
  }
  ```
  Expected: 200 OK with change summary

- [ ] **Get Revision History**
  ```bash
  GET http://localhost:8000/api/v1/bom/{bom_id}/revision-history
  ```
  Expected: 200 OK with timeline of all changes

- [ ] **Compare Revisions**
  ```bash
  POST http://localhost:8000/api/v1/bom/{bom_id}/compare-revisions
  {
    "revision_1": "A",
    "revision_2": "B"
  }
  ```
  Expected: 200 OK with detailed comparison

- [ ] **Rollback to Version**
  ```bash
  POST http://localhost:8000/api/v1/bom/{bom_id}/rollback-to-revision
  {
    "source_revision": "A",
    "reason": "Testing rollback"
  }
  ```
  Expected: 200 OK with new rollback version created

#### 1.5 Super BOM & Configurations
- [ ] **Create Super BOM**
  ```bash
  POST http://localhost:8000/api/v1/config/super-bom/
  {
    "product_id": {product_id},
    "super_bom_number": "SUPER-TEST-001",
    "version": "1.0",
    "components": [
      {
        "material_id": 10,
        "sequence": 10,
        "quantity": 1,
        "uom": "PC",
        "dependency_rule": "ENGINE_TYPE='PETROL'"
      }
    ]
  }
  ```
  Expected: 200 OK

- [ ] **Create Configuration**
  ```bash
  POST http://localhost:8000/api/v1/config/configurations/
  {
    "product_id": {product_id},
    "configuration_code": "CONFIG-TEST",
    "configuration_name": "Test Configuration",
    "configuration_data": {
      "ENGINE_TYPE": "PETROL",
      "COLOR": "Red"
    }
  }
  ```
  Expected: 200 OK

- [ ] **Generate Configuration BOM**
  ```bash
  POST http://localhost:8000/api/v1/config/configuration-bom/generate/
  {
    "super_bom_id": {super_bom_id},
    "configuration_id": {config_id}
  }
  ```
  Expected: 200 OK with generated BOM

---

### Phase 2: Frontend Components Testing

#### 2.1 Characteristics Manager Component
- [ ] Component loads successfully
- [ ] Navigation tabs work
- [ ] Create characteristic form validates
- [ ] Characteristics list displays
- [ ] Can add characteristic values
- [ ] Values dropdown shows in list
- [ ] Product assignment section works
- [ ] Configuration creation works
- [ ] Error messages display correctly
- [ ] Success messages display correctly

#### 2.2 BOM Version Manager Component
- [ ] Component loads successfully
- [ ] BOM list displays grouped by number
- [ ] Can select a BOM group
- [ ] Create version section accepts input
- [ ] Version cards display all revisions
- [ ] Modification tab shows form
- [ ] Can add multiple changes
- [ ] History timeline displays correctly
- [ ] Compare dropdown shows all revisions
- [ ] Comparison results display differences
- [ ] Rollback confirmation works
- [ ] Loading states display correctly

---

### Phase 3: Data Flow Testing

#### Test: Complete Workflow
1. **Create Material** (Configurable Product)
   - [ ] Material created with `is_configurable: true`

2. **Create Characteristics**
   - [ ] ENGINE_TYPE with values: PETROL, DIESEL
   - [ ] COLOR with values: RED, BLUE
   - [ ] TRANSMISSION with values: MANUAL, AUTO

3. **Assign to Product**
   - [ ] All 3 characteristics assigned to the material

4. **Create BOM Version A**
   - [ ] BOM created from the material
   - [ ] Initial components added
   - [ ] Status: Draft

5. **Modify to Version B**
   - [ ] Create new version
   - [ ] Modify quantities
   - [ ] Verify revision history updated

6. **Compare Versions**
   - [ ] A vs B shows differences
   - [ ] Verify count of added/modified/unchanged

7. **Rollback Test**
   - [ ] Rollback from B to A
   - [ ] New version C created from A
   - [ ] Verify history shows rollback entry

8. **Configuration Test**
   - [ ] Create Super BOM with dependency rules
   - [ ] Create configuration: PETROL + RED + MANUAL
   - [ ] Generate BOM from configuration
   - [ ] Verify only matching components included

---

### Phase 4: Edge Cases & Error Handling

#### Test: Error Scenarios
- [ ] **Duplicate Characteristic Code**
  ```bash
  POST /config/characteristics/ with existing code
  Expected: 400 Bad Request
  ```

- [ ] **Invalid Characteristic ID**
  ```bash
  GET /config/characteristics/99999
  Expected: 404 Not Found
  ```

- [ ] **Active BOM Modification**
  Attempt to modify BOM with status != Draft
  Expected: 400 Bad Request

- [ ] **Missing Required Fields**
  ```bash
  POST /config/characteristics/ without char_code
  Expected: 422 Unprocessable Entity
  ```

- [ ] **Rollback Non-existent Version**
  ```bash
  POST /rollback-to-revision with invalid revision
  Expected: 404 Not Found
  ```

- [ ] **Compare Same Version**
  ```bash
  POST /compare-revisions with rev1 = rev2
  Expected: Should handle gracefully (0 differences)
  ```

#### Test: Boundary Conditions
- [ ] Very long characteristic names
- [ ] Special characters in codes
- [ ] Null/empty description fields
- [ ] Zero quantities
- [ ] 100% scrap percentage
- [ ] Large revision numbers (10+)
- [ ] Concurrent modifications (stress test)

---

### Phase 5: Performance Testing

#### API Response Times
- [ ] GET /characteristics: < 500ms
- [ ] POST /bom/create-version: < 1000ms
- [ ] GET /revision-history: < 500ms
- [ ] POST /compare-revisions: < 800ms
- [ ] POST /configuration-bom/generate: < 2000ms

#### Frontend Performance
- [ ] Component load with 100+ BOMs: < 2s
- [ ] Version comparison render: instant
- [ ] History timeline scroll: smooth
- [ ] Characteristics dropdown: < 100ms

---

### Phase 6: Data Validation Testing

#### Business Rules
- [ ] Products must exist before assigning characteristics
- [ ] Characteristic values must have unique codes per characteristic
- [ ] BOM must be Draft to modify
- [ ] Revision history entries are immutable
- [ ] Rollback creates new version, not overwrite
- [ ] Configuration data matches product characteristics

#### Database Integrity
- [ ] No orphaned revision records
- [ ] Component links valid
- [ ] Foreign key constraints enforced
- [ ] Cascade deletes work correctly
- [ ] Unique constraints prevent duplicates

---

### Phase 7: User Acceptance Testing (UAT)

#### Scenario 1: Car Manufacturing
```
1. Create CAR_MODEL_X (is_configurable: true)
2. Create characteristics: ENGINE, TRANSMISSION, COLOR
3. Add values to each
4. Assign all to CAR_MODEL_X
5. Create Initial BOM (Version A)
6. Add 10 components
7. Create Version B, modify 3 components
8. Compare A vs B
9. Create Version C by rollback from A
10. Verify complete history
```

**Success Criteria:**
- [ ] All 3 versions created correctly
- [ ] History shows 3 entries
- [ ] Comparison accurate
- [ ] Data integrity maintained

#### Scenario 2: Cost Optimization
```
1. Create Version B from A
2. Update component costs
3. Note cost change
4. Create Version C for alternative suppliers
5. Compare costs between versions
6. Decide on best version
```

**Success Criteria:**
- [ ] Costs calculate automatically
- [ ] Comparison shows cost impact
- [ ] User can track cost evolution

#### Scenario 3: Configuration & BOM Generation
```
1. Create Super BOM with conditional components
2. Create 3 different configurations
3. Generate BOM for each configuration
4. Verify each has correct components
5. Verify costs differ based on config
```

**Success Criteria:**
- [ ] Configurations created successfully
- [ ] BOMs generated with correct rules
- [ ] All 3 BOMs have same structure but different costs

---

## 🧬 Test Data Setup

### Sample Materials
```sql
INSERT INTO materials (code, name, material_type, base_uom, is_configurable)
VALUES 
  ('CAR-MODEL-X', 'Car Model X', 'FG', 'PC', true),
  ('ENGINE-PETROL', 'Petrol Engine', 'RM', 'PC', false),
  ('ENGINE-DIESEL', 'Diesel Engine', 'RM', 'PC', false),
  ('RED-PAINT', 'Red Paint', 'RM', 'KG', false),
  ('TRANSMISSION-MANUAL', 'Manual Transmission', 'SM', 'PC', false);
```

### Sample Characteristics
```sql
INSERT INTO characteristics (char_code, char_name, data_type)
VALUES
  ('ENGINE_TYPE', 'Engine Type', 'String'),
  ('COLOR', 'Color', 'String'),
  ('TRANSMISSION', 'Transmission', 'String');
```

### Sample Characteristic Values
```sql
INSERT INTO characteristic_values (char_id, value_code, value_description)
VALUES
  (1, 'PETROL', 'Petrol Engine'),
  (1, 'DIESEL', 'Diesel Engine'),
  (2, 'RED', 'Red'),
  (2, 'BLUE', 'Blue'),
  (3, 'MANUAL', 'Manual'),
  (3, 'AUTOMATIC', 'Automatic');
```

---

## 📋 Test Report Template

```
Test Run Date: _______
Tested By: _______
Build: _______

SUMMARY
=======
Total Tests: ___
Passed: ___
Failed: ___
Skipped: ___
Pass Rate: ___%

FAILURES
========
[List any failures with details]

NOTES
=====
[Observations and recommendations]

SIGN-OFF
========
QA Approved: [ ] Yes [ ] No
Date: _______
```

---

## 🚀 Continuous Testing

### Pre-deployment Checklist
- [ ] All unit tests passed
- [ ] Integration tests passed
- [ ] UAT scenarios completed
- [ ] Performance benchmarks met
- [ ] Security review completed
- [ ] Data integrity verified
- [ ] Rollback tested
- [ ] Backup/recovery tested

### Post-deployment Monitoring
- [ ] Monitor error logs
- [ ] Track API response times
- [ ] Monitor database growth
- [ ] Check user feedback
- [ ] Verify data accuracy

---

**✅ Ready to start testing!**
