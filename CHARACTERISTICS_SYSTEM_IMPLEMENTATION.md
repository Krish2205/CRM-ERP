# Characteristics Management System - Implementation Guide

## Overview
This implementation adds a global characteristics and class management system to the CRM. It allows admins to:
1. Define characteristics with key-value pairs
2. Group characteristics into reusable classes
3. Link classes to finished goods
4. Show only relevant characteristics when users select a finished good

## System Architecture

### Database Models

#### 1. **Characteristic** (`characteristics_v2.py`)
Represents individual configurable properties (e.g., Color, Size, Material)

**Fields:**
- `id` (Primary Key)
- `name` - e.g., "Color"
- `code` - e.g., "COLOR" (unique code identifier)
- `description` - Optional description
- `data_type` - STRING, NUMBER, DATE, BOOLEAN
- `unit` - Optional unit (mm, kg, inches)
- `is_required` - Whether this characteristic must be specified
- `is_active` - Active/Inactive flag
- `sequence` - Display order
- `created_at`, `updated_at` - Audit fields

**Relationships:**
- `values` → CharacteristicValue (one-to-many)
- `class_items` → CharacteristicClassItem (one-to-many)

---

#### 2. **CharacteristicValue** (`characteristics_v2.py`)
Possible values for a characteristic (e.g., RED, BLUE, GREEN for Color)

**Fields:**
- `id` (Primary Key)
- `characteristic_id` - Foreign key to Characteristic
- `value` - The actual value (e.g., "RED")
- `description` - Optional (e.g., "Crimson Red")
- `sequence` - Display order
- `is_active` - Active/Inactive flag

---

#### 3. **CharacteristicClass** (`characteristics_v2.py`)
A grouping of related characteristics assigned to finished goods
Example: "Appearance Class" groups Color, Pattern, Finish

**Fields:**
- `id` (Primary Key)
- `name` - e.g., "Appearance Class"
- `code` - e.g., "APPEARANCE"
- `description` - Optional
- `is_active` - Active/Inactive flag
- `sequence` - Display order
- `created_by` - Audit field

**Relationships:**
- `class_items` → CharacteristicClassItem (one-to-many)
- `finished_goods` → Material (one-to-many)

---

#### 4. **CharacteristicClassItem** (`characteristics_v2.py`)
Maps characteristics to classes (many-to-many relationship)

**Fields:**
- `id` (Primary Key)
- `class_id` - Foreign key to CharacteristicClass
- `characteristic_id` - Foreign key to Characteristic
- `sequence` - Display order within class
- `is_required` - Whether this characteristic is required within this class
- `created_at` - Audit field

---

#### 5. **Material** (Updated in `material.py`)
Added characteristic class reference to finished goods

**New Fields:**
- `characteristic_class_id` - Foreign key to CharacteristicClass (nullable)
- `is_configurable` - Boolean flag (already existed)

**Relationships:**
- `characteristic_class` ← CharacteristicClass (many-to-one)

---

## API Endpoints

### Characteristics Management

#### GET /api/v1/config/characteristics
List all characteristics with optional filtering
**Parameters:**
- `skip` (0) - Pagination offset
- `limit` (100) - Pagination limit
- `is_active` (optional) - Filter by active status

**Response:** `List[CharacteristicResponse]`

#### POST /api/v1/config/characteristics
Create a new characteristic

**Request Body:**
```json
{
  "name": "Color",
  "code": "COLOR",
  "description": "Product color",
  "data_type": "STRING",
  "unit": null,
  "is_required": false,
  "is_active": true,
  "sequence": 0
}
```

#### GET /api/v1/config/characteristics/{characteristic_id}
Get a specific characteristic with all its values

#### PUT /api/v1/config/characteristics/{characteristic_id}
Update a characteristic

#### DELETE /api/v1/config/characteristics/{characteristic_id}
Delete a characteristic and all its values

---

### Characteristic Values

#### POST /api/v1/config/characteristics/{characteristic_id}/values
Add a value to a characteristic

**Request Body:**
```json
{
  "value": "Red",
  "description": "Crimson Red",
  "sequence": 0,
  "is_active": true
}
```

#### GET /api/v1/config/characteristics/{characteristic_id}/values
Get all values for a characteristic

#### PUT /api/v1/config/values/{value_id}
Update a characteristic value

#### DELETE /api/v1/config/values/{value_id}
Delete a characteristic value

---

### Characteristic Classes

#### GET /api/v1/config/characteristic-classes
List all characteristic classes

#### POST /api/v1/config/characteristic-classes
Create a new characteristic class

**Request Body:**
```json
{
  "name": "Appearance Class",
  "code": "APPEARANCE",
  "description": "Visual characteristics",
  "is_active": true,
  "sequence": 0,
  "characteristics": []
}
```

#### GET /api/v1/config/characteristic-classes/{class_id}
Get a class with all its characteristics

#### PUT /api/v1/config/characteristic-classes/{class_id}
Update a characteristic class

#### DELETE /api/v1/config/characteristic-classes/{class_id}
Delete a characteristic class

---

### Class-Characteristic Associations

#### POST /api/v1/config/characteristic-classes/{class_id}/characteristics/{characteristic_id}
Add a characteristic to a class

**Parameters:**
- `is_required` (false) - Is this characteristic required?
- `sequence` (0) - Display order

#### DELETE /api/v1/config/characteristic-classes/{class_id}/characteristics/{characteristic_id}
Remove a characteristic from a class

#### GET /api/v1/config/characteristic-classes/{class_id}/characteristics
Get all characteristics in a class (ordered by sequence)

---

## Frontend Components

### 1. CharacteristicsManager (`CharacteristicsManager.jsx`)
Admin page for managing global characteristics

**Features:**
- Create characteristics with name, code, data type, unit
- Expand to view and manage possible values
- Add/edit/delete values for each characteristic
- Mark characteristics as required/active
- Set display sequence

**Located:** `frontend/src/pages/admin/CharacteristicsManager.jsx`

**Usage:**
```jsx
import CharacteristicsManager from '@/pages/admin/CharacteristicsManager';

<CharacteristicsManager />
```

---

### 2. CharacteristicClassManager (`CharacteristicClassManager.jsx`)
Admin page for managing characteristic classes

**Features:**
- Create classes grouping characteristics
- Add/remove characteristics from classes
- Mark characteristics as required within a class
- Set display sequence within class
- Manage class active status

**Located:** `frontend/src/pages/admin/CharacteristicClassManager.jsx`

**Usage:**
```jsx
import CharacteristicClassManager from '@/pages/admin/CharacteristicClassManager';

<CharacteristicClassManager />
```

---

### 3. Updated Material Creation Form
Enhanced `CreateMaterialModal` in `Finishedgoods.jsx`

**New Features:**
- "Configurable Product" checkbox
- "Characteristic Class" dropdown (shown when configurable)
- Conditional loading of classes from API

**Implementation Details:**
```javascript
// Added fields to form state
{
  is_configurable: false,
  characteristic_class_id: null
}

// Fetch classes on component mount
useEffect(() => {
  const fetchClasses = async () => {
    const res = await axios.get('/api/v1/config/characteristic-classes');
    setCharacteristicClasses(res.data);
  };
  fetchClasses();
}, []);
```

---

## Data Flow

### Creating a Configurable Product

1. **Admin defines characteristics** → CharacteristicsManager page
   - Creates "Color" characteristic with values: Red, Blue, Green
   - Creates "Size" characteristic with values: Small, Medium, Large

2. **Admin creates characteristic class** → CharacteristicClassManager page
   - Creates "Basic Configuration" class
   - Adds Color and Size characteristics to the class

3. **Material creator adds finished good** → Finishedgoods page
   - Checks "Configurable Product"
   - Selects "Basic Configuration" class
   - Material is created with `characteristic_class_id` set

### Using Characteristics in BOM Selection

When a user selects a finished good in BOM creation:
1. System retrieves the material's `characteristic_class_id`
2. Fetches all characteristics belonging to that class via:
   `GET /api/v1/config/characteristic-classes/{class_id}/characteristics`
3. Displays only those characteristics for user selection
4. Stores selected values in `BOMVersion` or selection variant

---

## Implementation Checklist

### Backend
- [x] Create `characteristics_v2.py` model file with 4 models
- [x] Update `material.py` with `characteristic_class_id` field
- [x] Create `characteristics_v2.py` schemas (Pydantic models)
- [x] Create `characteristics_v2.py` endpoint file with all CRUD operations
- [x] Register router in `app/api/v1/endpoints/api.py`
- [x] Create database migration (manual: run `alembic init` and create migration)

### Frontend
- [x] Create `CharacteristicsManager.jsx` component
- [x] Create `CharacteristicClassManager.jsx` component
- [x] Update `Finishedgoods.jsx` with class selector in material creation
- [ ] Add routes to admin navigation menu
- [ ] Update BOM selection flow to filter by class (future enhancement)

### Database Migration (Manual Steps)

```bash
# In backend directory
cd backend

# Create migration
alembic revision --autogenerate -m "Add global characteristics system"

# Apply migration
alembic upgrade head
```

---

## Usage Examples

### Creating a Characteristic

**Request:**
```javascript
POST /api/v1/config/characteristics
{
  "name": "Color",
  "code": "COLOR",
  "data_type": "STRING",
  "is_required": true,
  "is_active": true
}
```

**Response:**
```json
{
  "id": 1,
  "name": "Color",
  "code": "COLOR",
  "data_type": "STRING",
  "is_required": true,
  "is_active": true,
  "sequence": 0,
  "created_at": "2026-03-30T10:00:00",
  "values": []
}
```

### Adding Values to Characteristic

**Request:**
```javascript
POST /api/v1/config/characteristics/1/values
{
  "value": "Red",
  "description": "Crimson Red"
}
```

### Creating a Class

**Request:**
```javascript
POST /api/v1/config/characteristic-classes
{
  "name": "Basic Configuration",
  "code": "BASIC_CONFIG",
  "description": "Standard product characteristics"
}
```

### Adding Characteristics to Class

**Request:**
```javascript
POST /api/v1/config/characteristic-classes/1/characteristics/1
```

### Creating Configurable Finished Good

**Request:**
```javascript
POST /api/v1/materials
{
  "code": "FG-001",
  "name": "Configured Widget",
  "material_type": "FG",
  "base_uom": "NOS",
  "is_configurable": true,
  "characteristic_class_id": 1
}
```

---

## Future Enhancements

1. **BOM Selection Flow Integration**
   - Modify BOM characteristic selection to filter by class
   - Show only characteristics from selected finished good's class
   - Store selections in BOMVersion

2. **Material Edit Feature**
   - Add class selector to material edit modal
   - Allow changing characteristic class for existing materials

3. **Variant Management**
   - Link BOMSelectionVariant to characteristic values
   - Create preset configurations (size-color combinations)

4. **Reporting**
   - Show which materials use which classes
   - Report on characteristic coverage

5. **Import/Export**
   - Bulk import characteristics and values
   - Export class configurations

---

## File Structure

```
backend/
├── app/
│   ├── models/
│   │   ├── characteristics_v2.py          [NEW]
│   │   ├── material.py                    [UPDATED]
│   │   └── __init__.py                    [UPDATED]
│   ├── schemas/
│   │   └── characteristics_v2.py          [NEW]
│   └── api/
│       └── v1/
│           └── endpoints/
│               ├── characteristics_v2.py  [NEW]
│               └── api.py                 [UPDATED]

frontend/
├── src/
│   └── pages/
│       ├── admin/
│       │   ├── CharacteristicsManager.jsx       [NEW]
│       │   └── CharacteristicClassManager.jsx   [NEW]
│       └── Finishedgoods.jsx              [UPDATED]
```

---

## Testing

### Backend Testing

```bash
# Test characteristics CRUD
curl -X POST http://localhost:5000/api/v1/config/characteristics \
  -H "Content-Type: application/json" \
  -d '{"name":"Color","code":"COLOR"}'

# List all characteristics
curl http://localhost:5000/api/v1/config/characteristics

# List classes
curl http://localhost:5000/api/v1/config/characteristic-classes
```

### Frontend Testing

1. Navigate to CharacteristicsManager page
2. Create a characteristic "Color" with values Red, Blue, Green
3. Navigate to CharacteristicClassManager page
4. Create a class "Appearance" and add Color characteristic
5. Create a new material, check "Configurable Product"
6. Select "Appearance" class
7. Save and verify material is created with class link

---

## Notes

- The system separates **global characteristics** (shared across products) from **BOM characteristics** (specific to BOMs)
- Classes provide flexible grouping without forcing a strict hierarchy
- The `is_required` flag at both characteristic and class-item level allows different requirements per class
- All operations are fully RESTful with proper HTTP status codes
- Soft deletes via `is_active` flag instead of hard deletes for audit trail
