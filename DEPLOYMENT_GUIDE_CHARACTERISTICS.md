# Characteristics Management System - Deployment Guide

## Quick Start (15 minutes)

### Step 1: Database Migration (2 minutes)

```bash
cd backend

# Create auto-migration
alembic revision --autogenerate -m "Add global characteristics system"

# Apply migration
alembic upgrade head
```

### Step 2: Start Backend (1 minute)

```bash
# From backend directory
python main.py
```

The API will be available at `http://localhost:5000/api/v1/config/`

### Step 3: Access Admin Pages

Once frontend is running, navigate to:
- **Characteristics Manager**: `/admin/characteristics`
- **Class Manager**: `/admin/characteristic-classes`

---

## Workflow: End-to-End Example

### 1. Create Characteristics (5 min)

Go to **CharacteristicsManager** page:

**Create Characteristic 1:**
- Name: `Color`
- Code: `COLOR`
- Data Type: `STRING`
- Required: `false`
- Click "New Characteristic"

**Add Values:**
- Click expand arrow to see values section
- Add values: `Red`, `Blue`, `Green`, `Yellow`

**Create Characteristic 2:**
- Name: `Size`
- Code: `SIZE`
- Data Type: `STRING`
- Add values: `Small`, `Medium`, `Large`

### 2. Create Characteristic Class (5 min)

Go to **CharacteristicClassManager** page:

**Create Class:**
- Name: `Product Configuration`
- Code: `PROD_CONFIG`
- Description: `Basic product appearance and size options`
- Select Characteristics: Check both `Color` and `Size`
- Click "Create Class"

### 3. Create Configurable Finished Good (3 min)

Go to **Finished Goods** page:

1. Click "New Material"
2. Fill basic info:
   - Code: `FG-CONFIG-001`
   - Name: `Configurable Widget`
   - Type: `Finished Good`
   - Base UOM: `NOS`

3. In Characteristics section:
   - Check "Configurable Product"
   - Select Class: `Product Configuration`

4. Click "Create Material"

### 4. Verify Setup (2 min)

The system now has:
- ✅ 2 Characteristics with 7 total values
- ✅ 1 Characteristic Class with 2 characteristics linked
- ✅ 1 Configurable Finished Good with class assigned

---

## API Testing

### Using cURL

#### Test 1: Create Characteristic
```bash
curl -X POST http://localhost:5000/api/v1/config/characteristics \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Finish",
    "code": "FINISH",
    "data_type": "STRING",
    "is_required": false,
    "is_active": true
  }'
```

#### Test 2: Add Values
```bash
curl -X POST http://localhost:5000/api/v1/config/characteristics/1/values \
  -H "Content-Type: application/json" \
  -d '{
    "value": "Matte",
    "description": "Matte finish"
  }'
```

#### Test 3: Create Class
```bash
curl -X POST http://localhost:5000/api/v1/config/characteristic-classes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Appearance",
    "code": "APPEARANCE",
    "description": "Visual characteristics"
  }'
```

#### Test 4: Link Characteristic to Class
```bash
curl -X POST http://localhost:5000/api/v1/config/characteristic-classes/1/characteristics/1 \
  -H "Content-Type: application/json"
```

#### Test 5: Get Class with Characteristics
```bash
curl http://localhost:5000/api/v1/config/characteristic-classes/1
```

---

## File Locations Reference

### Backend
```
backend/
├── app/
│   ├── models/
│   │   ├── characteristics_v2.py          ← 4 models
│   │   └── material.py                    ← Updated
│   ├── schemas/
│   │   └── characteristics_v2.py          ← Pydantic schemas
│   └── api/
│       └── v1/
│           └── endpoints/
│               ├── characteristics_v2.py  ← 14 endpoints
│               └── api.py                 ← Updated router registration
```

### Frontend
```
frontend/
├── src/
│   └── pages/
│       ├── admin/
│       │   ├── CharacteristicsManager.jsx       ← New page
│       │   └── CharacteristicClassManager.jsx   ← New page
│       └── Finishedgoods.jsx                    ← Updated material form
```

---

## Troubleshooting

### Issue: "Module not found" error

**Solution:** Ensure all imports are correct in `api.py`:
```python
from app.api.v1.endpoints import characteristics_v2
api_router.include_router(characteristics_v2.router)
```

### Issue: Database migration fails

**Solution:** Verify table doesn't exist:
```bash
# From backend directory
python
>>> from app.models import Base
>>> Base.metadata.tables.keys()
# Should NOT show 'characteristics' tables yet
```

If tables exist, drop them first:
```bash
# Delete bopp_erp.db and restart
rm bopp_erp.db
# Re-run migration
alembic upgrade head
```

### Issue: Class selector shows no options in material form

**Solution:** 
1. Verify classes are created in CharacteristicClassManager
2. Check browser console for API errors
3. Verify API endpoint: `GET /api/v1/config/characteristic-classes`

---

## Key Features Summary

### ✨ Characteristics Management
- Create unlimited characteristics
- Define data types (STRING, NUMBER, DATE, BOOLEAN)
- Add/manage possible values
- Mark as required or optional
- Set display sequence
- Soft delete via is_active flag

### 🎨 Characteristic Classes
- Group characteristics logically
- Reuse classes across materials
- Set required/optional per characteristic
- View all characteristics in class
- Add/remove characteristics dynamically
- Manage class visibility and sequence

### 📦 Material Integration
- Flag material as "Configurable"
- Select characteristic class for the material
- System enforces class constraints
- Ready for BOM characteristic selection

### 🔒 Security & Audit
- Created by/at timestamp fields
- Soft deletes preserved for audit
- RESTful API with proper HTTP codes
- Input validation on all endpoints
- Foreign key constraints enforced

---

## Next Steps for Full Integration

### Phase 2: BOM Selection Flow
When selecting characteristics during BOM creation:
1. Get material's characteristic_class_id
2. Fetch class characteristics via API
3. Show only class-relevant characteristics
4. Validate selections against class requirements

### Phase 3: Material Edit Feature
- Add class selector to material edit modal
- Allow changing characteristic class post-creation
- Handle existing BOM versioning

### Phase 4: Variant Presets
- Create preset configurations
- Link presets to specific size-color combinations
- Bulk BOM creation from presets

---

## Performance Considerations

### Caching Opportunities
- Cache characteristic classes on frontend (rarely change)
- Use GET endpoints with 24-hour cache headers
- Batch characteristic value fetching

### Database Indexes (Auto-created)
- `characteristics.code` - UNIQUE
- `characteristic_classes.code` - UNIQUE
- `characteristic_class_items.class_id` - For lookups
- `material.characteristic_class_id` - For joins

### Query Optimization
- Use `class_characteristics` endpoint instead of loading class + separate values
- Paginate large characteristic lists (limit 100)
- Eager-load values when fetching characteristic detail

---

## Rollback Plan

If you need to revert:

```bash
# Undo latest migration
alembic downgrade -1

# Or rollback to specific version
alembic downgrade <revision_id>

# Remove files
rm backend/app/models/characteristics_v2.py
rm backend/app/schemas/characteristics_v2.py
rm backend/app/api/v1/endpoints/characteristics_v2.py
rm frontend/src/pages/admin/CharacteristicsManager.jsx
rm frontend/src/pages/admin/CharacteristicClassManager.jsx

# Revert partial changes to existing files
git checkout backend/app/models/material.py
git checkout backend/app/models/__init__.py
git checkout backend/app/api/v1/endpoints/api.py
git checkout frontend/src/pages/Finishedgoods.jsx
```

---

## Support Commands

### Check if characteristics exist
```bash
python
>>> from app.models import Characteristic
>>> from app.db.session import SessionLocal
>>> db = SessionLocal()
>>> db.query(Characteristic).count()
# Should show number of characteristics
```

### List all classes with their characteristics
```bash
curl http://localhost:5000/api/v1/config/characteristic-classes | jq '.'
```

### Export all configurations as JSON
```bash
curl http://localhost:5000/api/v1/config/characteristics > characteristics.json
curl http://localhost:5000/api/v1/config/characteristic-classes > classes.json
```

---

**Ready to deploy!** 🚀

Questions? Check the implementation guide in `CHARACTERISTICS_SYSTEM_IMPLEMENTATION.md`
