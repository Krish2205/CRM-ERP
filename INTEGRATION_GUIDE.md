# 🔌 Integration Guide - Adding Components to Your App

## Step 1: Update App Routes

**File:** `frontend/src/App.jsx` or your routing configuration

```jsx
import BOMVersionManager from './pages/bom/BOMVersionManager';
import CharacteristicsManager from './pages/bom/CharacteristicsManager';

// Add to your routes
const routes = [
  // ... existing routes ...
  {
    path: '/bom-versions',
    element: <BOMVersionManager />,
    title: 'BOM Versions'
  },
  {
    path: '/characteristics',
    element: <CharacteristicsManager />,
    title: 'Characteristics'
  }
];
```

## Step 2: Update Navigation

**Add to your navigation menu:**

```jsx
<nav>
  {/* Existing navigation items */}
  
  <div className="bom-menu">
    <h3>Manufacturing</h3>
    <a href="/materials">Material Master</a>
    <a href="/bom-management">BOM Management</a>
    <a href="/characteristics">⚙️ Characteristics</a>
    <a href="/bom-versions">📋 BOM Versions</a>
  </div>
</nav>
```

## Step 3: Verify Backend Endpoints

All endpoints are already implemented. Just ensure your API_URL in components matches:

**BOMVersionManager.jsx:**
```javascript
const API_URL = 'http://localhost:8000/api/v1';
```

**CharacteristicsManager.jsx:**
```javascript
const API_URL = 'http://localhost:8000/api/v1';
```

## Step 4: CSS Import (Optional)

If your app uses a global CSS import system:

```jsx
import './pages/bom/BOMVersionManager.css';
import './pages/bom/CharacteristicsManager.css';
```

## Step 5: Run the Application

### Backend
```bash
cd backend
python -m uvicorn app.main:app --reload
```

### Frontend
```bash
cd frontend
npm run dev
```

## Step 6: Test the Features

### 🧪 Test Characteristics System

1. Go to **Characteristics** page
2. Create a characteristic:
   - Code: `ENGINE_TYPE`
   - Name: `Engine Type`
   - Data Type: `String`
3. Add values: `PETROL`, `DIESEL`, `HYBRID`
4. Assign to a product

### 🧪 Test BOM Versioning

1. Go to **BOM Versions** page
2. Select a BOM
3. Create a new version
4. Modify components
5. View revision history
6. Compare versions
7. Test rollback feature

---

## 📦 Component Structure

```
frontend/src/pages/bom/
├── BOMVersionManager.jsx       ← Version control UI
├── BOMVersionManager.css
├── CharacteristicsManager.jsx  ← Configuration system UI
├── CharacteristicsManager.css
├── BOMManagement.jsx           ← Existing BOM management
├── MaterialMaster.jsx          ← Existing material master
└── ... other components
```

---

## 🔗 API Integration Points

### Materials API
```javascript
GET /api/v1/materials/          // Get all materials
POST /api/v1/materials/         // Create material
PUT /api/v1/materials/{id}      // Update material
```

### BOM API
```javascript
GET /api/v1/bom/                      // List BOMs
POST /api/v1/bom/                     // Create BOM
GET /api/v1/bom/{id}                  // Get BOM detail
POST /api/v1/bom/{id}/create-version  // NEW: Create version
POST /api/v1/bom/{id}/modify-components  // NEW: Modify components
GET /api/v1/bom/{id}/revision-history    // NEW: Get history
POST /api/v1/bom/{id}/compare-revisions  // NEW: Compare versions
POST /api/v1/bom/{id}/rollback-to-revision // NEW: Rollback
```

### Characteristics API
```javascript
GET /api/v1/config/characteristics/              // List
POST /api/v1/config/characteristics/             // Create
GET /api/v1/config/characteristics/{id}/values/  // Get values
POST /api/v1/config/characteristics/{id}/values/ // Add value
```

### Configuration API
```javascript
GET /api/v1/config/configurations/          // List
POST /api/v1/config/configurations/         // Create
GET /api/v1/config/super-bom/               // List Super BOMs
POST /api/v1/config/super-bom/              // Create Super BOM
POST /api/v1/config/configuration-bom/generate/ // Generate BOM
```

---

## 🎨 UI Components Overview

### BOMVersionManager

**Tabs:**
- **Versions**: View all BOM versions and create new ones
- **Modify**: Edit components in a draft BOM
- **History**: Complete revision history timeline
- **Compare**: Side-by-side version comparison

**Key Features:**
- Automatic version numbering (A → B → C)
- Change tracking and logging
- Component-level modifications
- Rollback to previous versions
- Version comparison

### CharacteristicsManager

**Tabs:**
- **Characteristics**: Create configuration attributes
- **Values**: Define dropdown options for each attribute
- **Products**: Assign characteristics to products
- **Configurations**: Create and manage product configurations

**Key Features:**
- Multiple data types support
- Mandatory/optional attributes
- Value sorting
- Numeric values support
- Configuration data JSON storage

---

## ⚡ Performance Optimization

### Lazy Loading Components
```jsx
const BOMVersionManager = lazy(() => import('./pages/bom/BOMVersionManager'));
const CharacteristicsManager = lazy(() => import('./pages/bom/CharacteristicsManager'));

// Use with Suspense
<Suspense fallback={<div>Loading...</div>}>
  <BOMVersionManager />
</Suspense>
```

### API Call Caching
```javascript
// Cache BOMs for 5 minutes
const fetchBOMsWithCache = useCallback(async () => {
  const cacheKey = 'boms_list';
  const cached = sessionStorage.getItem(cacheKey);
  
  if (cached && Date.now() - parseInt(localStorage.getItem(cacheKey + '_time')) < 300000) {
    return JSON.parse(cached);
  }
  
  const response = await axios.get(`${API_URL}/bom/`);
  sessionStorage.setItem(cacheKey, JSON.stringify(response.data));
  localStorage.setItem(cacheKey + '_time', Date.now());
  return response.data;
}, []);
```

---

## 🔐 Security Considerations

1. **Authentication**: Ensure user is authenticated before API calls
2. **Authorization**: Only allow modifications to own BOMs
3. **Audit Logging**: All changes are automatically logged
4. **Draft Lock**: Only Draft BOMs can be modified
5. **Approval Workflow**: Active BOMs require approval to modify

---

## 📊 Sample Workflow

### 1. Create a Product Configuration

```
Step 1: Create Characteristics
  ├─ ENGINE_TYPE (PETROL, DIESEL, HYBRID)
  ├─ COLOR (Red, Blue, Black)
  └─ TRANSMISSION (Manual, Automatic)

Step 2: Assign to Product
  └─ CAR_MODEL_X → Assign above characteristics

Step 3: Create Configuration
  └─ CAR-RED-PETROL-AUTO
     └─ Data: {ENGINE_TYPE: PETROL, COLOR: Red, TRANSMISSION: Auto}

Step 4: Generate BOM
  └─ Super BOM component rules evaluate
  └─ Only matching components included
  └─ Cost calculated automatically
```

### 2. Manage BOM Versions

```
Step 1: Create Initial BOM (Version A)
  └─ Add standard components

Step 2: Create Version B
  └─ Modify quantities
  └─ Add new suppliers
  └─ Update specifications

Step 3: Compare A vs B
  └─ See all differences
  └─ Identify cost impacts

Step 4: If Issues Found
  └─ Rollback to A
  └─ Create Version C from A
  └─ Make different modifications

Step 5: Audit Trail
  └─ View complete history
  └─ See who made changes when
  └─ Understand change reasons
```

---

## 🎯 Common Tasks

### Create a Characteristic with Values
```javascript
// 1. Create characteristic
POST /config/characteristics/
{
  "char_code": "SIZE",
  "char_name": "Product Size",
  "data_type": "String"
}
// Get char_id from response

// 2. Add values
POST /config/characteristics/{char_id}/values/
[
  { "value_code": "SMALL", "sort_order": 1 },
  { "value_code": "MEDIUM", "sort_order": 2 },
  { "value_code": "LARGE", "sort_order": 3 }
]
```

### Create a New BOM Version
```javascript
POST /bom/{bom_id}/create-version
{
  "change_description": "Updated for Q2 manufacturing",
  "reason_for_change": "Supplier capacity optimization"
}
```

### Test a Version Before Approval
```javascript
// 1. Create version (Draft)
// 2. Modify components as needed
// 3. Compare with previous version
// 4. If good → Approve (set to Active)
// 5. If issues → Rollback to previous version
```

---

## 🐛 Debugging Tips

**Check Console for Errors**
```javascript
// Browser DevTools → Console tab
// Look for 404, 400, or 500 errors
```

**Verify API Connection**
```javascript
// Test endpoint directly
curl http://localhost:8000/api/v1/config/characteristics/
```

**Check Database State**
```bash
# SSH into backend
# View BOM revisions
sqlite3 database.db "SELECT * FROM bom_revision_history;"
```

---

## 📈 Monitoring

**Track these metrics:**
- Number of active BOMs
- Version creation frequency
- Modification patterns
- Rollback frequency
- Configuration usage
- Cost variation across versions

---

**✅ System is now fully integrated and ready to use!**

Navigate to:
- 🏭 `/characteristics` - Manage product configurations
- 📋 `/bom-versions` - Manage BOM versions and revisions
