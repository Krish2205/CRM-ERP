# Canvas Bag Multi-BOM Implementation - Quick Start Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Run Database Migration

The new `BOMSelectionVariant` model needs to be created in the database. Run Alembic migration:

```bash
cd backend
alembic upgrade head
```

If you haven't created an Alembic migration yet:

```bash
# Create migration for BOMSelectionVariant
alembic revision --autogenerate -m "Add BOMSelectionVariant model for multi-characteristic BOMs"
alembic upgrade head
```

### Step 2: Seed Canvas Bag System

Run the seeding script to create Canvas Bag material with all characteristics:

```bash
cd backend
python seed_canvas_bag.py
```

**Output should show:**
```
✅ Canvas Bag created successfully (ID: 1)
✅ Created characteristic: COLOR - Color
✅ Created characteristic: SIZE - Bag Size
... (etc for other characteristics)
✅ SETUP COMPLETE!
```

### Step 3: Verify in Database

Check that everything was created:

```sql
-- Check Canvas Bag material
SELECT * FROM materials WHERE code = 'CANVAS-BAG';

-- Check characteristics
SELECT * FROM characteristics WHERE char_code IN ('COLOR', 'SIZE', 'PATTERN', 'LINING', 'WATERPROOF');

-- Check links
SELECT pc.* FROM product_characteristics pc
JOIN materials m ON pc.product_id = m.id
WHERE m.code = 'CANVAS-BAG';
```

---

## 📋 Testing the System

### Test 1: Get Characteristics via API

**Request:**
```bash
curl -X GET http://localhost:8000/api/bom-variants/1/characteristics \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response:**
```json
[
  {
    "id": 1,
    "char_code": "COLOR",
    "char_name": "Color",
    "is_required": true,
    "values": [
      {"id": 1, "value_code": "RED", "value_description": "Red Color"},
      {"id": 2, "value_code": "BLUE", "value_description": "Blue Color"}
    ]
  },
  {
    "id": 2,
    "char_code": "SIZE",
    "char_name": "Bag Size",
    "is_required": true,
    "values": [...]
  }
]
```

### Test 2: Create BOM Variant

**Request:**
```bash
curl -X POST http://localhost:8000/api/bom-variants/ \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "material_id": 1,
    "variant_name": "Red Large Canvas Bag",
    "variant_code": "CANVAS-BAG-RED-LARGE",
    "selections": {
      "COLOR": "RED",
      "SIZE": "LARGE",
      "PATTERN": "SOLID"
    },
    "description": "Red colored canvas bag in large size",
    "bom_components": []
  }'
```

**Expected Response:**
```json
{
  "id": 1,
  "bom_id": 100,
  "material_id": 1,
  "variant_code": "CANVAS-BAG-RED-LARGE",
  "variant_name": "Red Large Canvas Bag",
  "selections": {
    "COLOR": "RED",
    "SIZE": "LARGE",
    "PATTERN": "SOLID"
  },
  "material_code": "CANVAS-BAG",
  "material_name": "Canvas Bag",
  "bom_number": "BOM-1-20260317143052",
  "bom_revision": "A",
  "created_at": "2026-03-17T14:30:52Z"
}
```

### Test 3: Get All Variants for Canvas Bag

**Request:**
```bash
curl -X GET http://localhost:8000/api/bom-variants/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response:**
```json
{
  "material_id": 1,
  "material_code": "CANVAS-BAG",
  "material_name": "Canvas Bag",
  "is_configurable": true,
  "characteristics": [...],
  "variants": [
    {
      "id": 1,
      "variant_code": "CANVAS-BAG-RED-LARGE",
      "variant_name": "Red Large Canvas Bag",
      "selections": {"COLOR": "RED", "SIZE": "LARGE", "PATTERN": "SOLID"},
      "bom_number": "BOM-1-20260317143052"
    }
  ],
  "total_variants": 1
}
```

### Test 4: Create Multiple Variants (Same Product, Different Characteristics)

Create 3 different variants:

```bash
# Variant 1: Red Large
curl -X POST http://localhost:8000/api/bom-variants/ \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"material_id": 1, "variant_name": "Red Large", "selections": {"COLOR": "RED", "SIZE": "LARGE"}}'

# Variant 2: Blue Small
curl -X POST http://localhost:8000/api/bom-variants/ \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"material_id": 1, "variant_name": "Blue Small", "selections": {"COLOR": "BLUE", "SIZE": "SMALL"}}'

# Variant 3: Green Medium with Waterproof
curl -X POST http://localhost:8000/api/bom-variants/ \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"material_id": 1, "variant_name": "Green Medium Waterproof", "selections": {"COLOR": "GREEN", "SIZE": "MEDIUM", "WATERPROOF": "YES"}}'
```

Then fetch all variants:
```bash
curl -X GET http://localhost:8000/api/bom-variants/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

You should see 3 different variants all linked to Canvas Bag material!

---

## 💻 Frontend Integration

### Step 1: Import the Service

```javascript
import { 
  useCanvasBagCharacteristics,
  useCanvasBagVariants,
  useBOMVariantCreation,
  CreateBOMVariantForm,
  CanvasBagBOMDashboard
} from '@/services/CanvasBagBOMService';
```

### Step 2: Use the Dashboard Component

```jsx
// In your React component
<CanvasBagBOMDashboard />
```

### Step 3: Or Use Individual Hooks

```jsx
function MyBOMComponent() {
  // Get characteristics
  const { characteristics, loading } = useCanvasBagCharacteristics(1);
  
  // Get all variants
  const { summary, refetch } = useCanvasBagVariants(1);
  
  // Create variant
  const { createVariant, loading: creating } = useBOMVariantCreation();
  
  const handleCreate = async () => {
    const result = await createVariant({
      material_id: 1,
      selections: { COLOR: 'RED', SIZE: 'LARGE' },
      bom_components: []
    });
    console.log('Created:', result);
    refetch(); // Refresh list
  };
  
  return (
    <div>
      <button onClick={handleCreate} disabled={creating}>
        {creating ? 'Creating...' : 'Create Variant'}
      </button>
    </div>
  );
}
```

---

## 📊 Example Workflow: Customer Order Processing

### Scenario: Customer Customizes Canvas Bag Order

1. **Customer selects characteristics:**
   ```
   - Color: Red
   - Size: Large (40L)
   - Pattern: Striped
   - Lining: Cotton
   - Waterproof: Yes
   ```

2. **System creates BOM variant:**
   ```javascript
   const variant = await bomService.createBOMVariant({
     material_id: 1,
     variant_name: "Customer Order #12345 - Red Large Striped",
     selections: {
       COLOR: "RED",
       SIZE: "LARGE",
       PATTERN: "STRIPED",
       LINING: "COTTON",
       WATERPROOF: "YES"
     },
     description: "Order #12345 - Custom Canvas Bag"
   });
   
   // Response: BOM-1-20260317143052 created for this specific variant
   ```

3. **Manufacturing team uses the BOM:**
   - Fetches: `/api/bom-variants/variant/1`
   - Gets specific component quantities for RED+LARGE+COTTON combination
   - Produces bag according to that BOM

4. **Similar orders are reused:**
   - Next customer orders: Red Large with Cotton Lining
   - System checks: variant already exists
   - Could reuse same BOM or create new one (depending on your workflow)

---

## 🔄 Database Schema Visualization

```
┌─────────────────────────────────────────────────────────────┐
│ Materials (Finished Products)                                │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ id=1: Canvas Bag (is_configurable=TRUE)                 │ │
│ └─────────────────────────────────────────────────────────┘ │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ↓
          ┌────────────────────────────────────┐
          │  ProductCharacteristic             │
          │  (Links Material to Characteristics)
          │  ├─ CANVAS-BAG → COLOR             │
          │  ├─ CANVAS-BAG → SIZE              │
          │  ├─ CANVAS-BAG → PATTERN           │
          │  ├─ CANVAS-BAG → LINING            │
          │  ├─ CANVAS-BAG → WATERPROOF        │
          │  └─ CANVAS-BAG → STRAP_TYPE        │
          └────────────────────────────────────┘
                           │
          ┌────────────────┴────────────────┐
          ↓                                 ↓
   ┌──────────────────┐          ┌─────────────────────┐
   │ Characteristics  │          │ CharacteristicValue │
   ├──────────────────┤          ├─────────────────────┤
   │ COLOR            │          │ RED, BLUE, GREEN    │
   │ SIZE             │          │ SMALL, LARGE, etc.  │
   │ PATTERN          │          │                     │
   │ LINING           │          │                     │
   │ WATERPROOF       │          │                     │
   │ STRAP_TYPE       │          │                     │
   └──────────────────┘          └─────────────────────┘


Each BOM Variant Selection:
┌────────────────────────────────────────────────────────────┐
│ BOMSelectionVariant                                        │
│ ┌────────────────────────────────────────────────────────┐ │
│ │ variant_code: "CANVAS-BAG-RED-LARGE-COTTON"           │ │
│ │ selections: {                                          │ │
│ │   "COLOR": "RED",         ───┐                        │ │
│ │   "SIZE": "LARGE",        ───┼─→ User Selections     │ │
│ │   "LINING": "COTTON"      ───┘                        │ │
│ │ }                                                      │ │
│ │ bom_id: 100 ────────────→ BOMHeader (actual BOM)     │ │
│ │ material_id: 1 ──────────→ Canvas Bag (finished prod) │ │
│ └────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────┘
```

---

## ✅ Verification Checklist

After setup, verify:

- [ ] Database schema includes `bom_selection_variants` table
- [ ] Canvas Bag material exists with `is_configurable=TRUE`
- [ ] All characteristics created (COLOR, SIZE, PATTERN, LINING, WATERPROOF, STRAP_TYPE, HANDLE_STYLE)
- [ ] All characteristic values exist
- [ ] ProductCharacteristic links all characteristics to Canvas Bag
- [ ] API endpoints accessible:
  - [ ] `GET /api/bom-variants/{material_id}/characteristics`
  - [ ] `POST /api/bom-variants/`
  - [ ] `GET /api/bom-variants/{material_id}`
  - [ ] `GET /api/bom-variants/variant/{variant_id}`
- [ ] Can create BOM variant with characteristic selections
- [ ] Can retrieve all variants for Canvas Bag
- [ ] Multiple variants created with different characteristics
- [ ] Frontend components import correctly

---

## 🐛 Troubleshooting

### Issue: Database migration fails

**Solution:**
```bash
# Check Alembic status
alembic current

# If tables don't exist, init database
python backend/init_database.py

# Then run migration
alembic upgrade head
```

### Issue: "Material is not configurable" error

**Solution:**
```sql
UPDATE materials SET is_configurable = TRUE WHERE code = 'CANVAS-BAG';
```

### Issue: Characteristic not found

**Solution:**
```bash
# Verify characteristics exist
python -c "
from app.db.session import SessionLocal
from app.models import Characteristic
db = SessionLocal()
chars = db.query(Characteristic).all()
for c in chars:
    print(f'{c.char_code}: {c.char_name}')
"
```

### Issue: API returns 404

**Ensure:**
- Backend server is running on `http://localhost:8000`
- Routes registered in `app/api/v1/endpoints/api.py`
- Material ID exists (use 1 for Canvas Bag)

---

## 📚 Next Steps

1. ✅ Run setup and tests above
2. ✅ Review `CANVAS_BAG_MULTI_BOM_GUIDE.md` for detailed documentation
3. ✅ Integrate frontend dashboard: Use `<CanvasBagBOMDashboard />` component
4. ✅ Add BOM components to your variants (Canvas fabric, lining, zippers, etc.)
5. ✅ Implement cost calculation for different variants
6. ✅ Create reports showing all variants and their costs

---

**Questions?** Check the documentation files in the workspace:
- `CANVAS_BAG_MULTI_BOM_GUIDE.md` - Comprehensive API & database guide
- `backend/seed_canvas_bag.py` - Seeding script
- `frontend/src/services/CanvasBagBOMService.js` - Frontend service & hooks
