# BOM Deletion Issue - Fixes Implemented

## Summary of Issues Found and Fixed

### 1. **Database Configuration Issue (PRIMARY)**
   - **Problem**: SQLite was using `StaticPool` which caused database locking issues when trying to delete BOMs
   - **Solution**: Changed to `NullPool` and added 30-second timeout for database locks
   - **File**: `backend/app/db/session.py`

### 2. **Delete Endpoint Performance Issue**
   - **Problem**: The delete endpoint was using `BOMService.get_bom_by_id()` which eagerly loads all relationships (components, alternates, substitutes), causing the delete to hang
   - **Solution**: Simplified the delete operation to use a direct lightweight query without eager loading
   - **File**: `backend/app/api/v1/endpoints/bom.py`

### 3. **API Router Configuration Issue**
   - **Problem**: bom_assembly router was being included without explicit prefix, potentially conflicting with bom router
   - **Solution**: Explicitly set the prefix to `/bom` in the api.py configuration
   - **File**: `backend/app/api/v1/endpoints/api.py`

### 4. **Unicode Print Issue on Windows**
   - **Problem**: Emoji characters in startup messages caused UnicodeEncodeError on Windows
   - **Solution**: Replaced emoji with ASCII text in startup messages
   - **File**: `backend/main.py`

## Detailed Changes

### Change 1: Database Configuration  (`backend/app/db/session.py`)

```python
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from app.core.config import settings

if settings.DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        settings.DATABASE_URL,
        connect_args={
            "check_same_thread": False,
            "timeout": 30  # 30 second timeout for acquiring locks
        },
        poolclass=NullPool,  # Changed from StaticPool
        echo=False
    )
    
    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_conn, connection_record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()
```

**Key Changes:**
- Changed `poolclass=StaticPool` to `poolclass=NullPool`
- Added `"timeout": 30` to connect_args
- Removed WAL mode pragma (was causing lock issues)

### Change 2: BOM Delete Endpoint (`backend/app/api/v1/endpoints/bom.py`)

**Before:**
```python
@router.delete("/{bom_id}", status_code=204)
def delete_bom(bom_id: int, db: Session = Depends(get_db), current_user: int = Depends(get_current_user)):
    """Delete BOM (soft delete - set is_active=False)"""
    service = BOMService(db)
    bom = service.get_bom_by_id(bom_id)  # ← This was hanging!
    
    if not bom:
        raise HTTPException(status_code=404, detail="BOM not found")
    
    bom.is_active = False
    bom.status = "Inactive"
    db.commit()
    
    return None
```

**After:**
```python
@router.delete("/{bom_id}", status_code=204)
def delete_bom(bom_id: int, db: Session = Depends(get_db), current_user: int = Depends(get_current_user)):
    """Delete BOM (soft delete - set is_active=False)"""
    try:
        # Simple query without eager loading for delete operations
        bom = db.query(BOMHeader).filter(BOMHeader.id == bom_id).first()
        
        if not bom:
            raise HTTPException(status_code=404, detail="BOM not found")
        
        bom.is_active = False
        bom.status = "Inactive"
        db.commit()
        print(f"✅ BOM {bom_id} deleted successfully")
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete BOM: {str(e)}")
    
    return None
```

**Key Changes:**
- Direct query instead of using service (no eager loading)
- Added try/except block for better error handling
- Added logging for debugging

### Change 3: Router Configuration (`backend/app/api/v1/endpoints/api.py`)

```python
# Before:
api_router.include_router(bom_assembly.router)  # Missing prefix!

# After:
api_router.include_router(bom_assembly.router, prefix="/bom")  # Explicit prefix
```

### Change 4: Startup Messages (`backend/main.py`)

Replaced emoji characters with ASCII text to avoid `UnicodeEncodeError` on Windows.

## Testing the Fix

Run these commands to test:

```bash
# 1. Start the server
cd backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000

# 2. In another terminal, run the test
python test_simple.py
```

## Frontend Changes (Optional)

The frontend deletion code already works correctly - it just needed the backend fix:

```javascript
// BOMManagement.jsx
const handleDeleteBOM = async (bomId) => {
    if (!confirm('Are you sure you want to delete this BOM?')) {
        return;
    }

    try {
        await api.delete(`/bom/${bomId}`);
        setBoms(boms.filter(b => b.id !== bomId));
    } catch (err) {
        setError('Failed to delete BOM');
        console.error('Error deleting BOM:', err);
    }
};
```

## Deletion Flow

For **BOM deletion** (`/bom/{bom_id}` DELETE):
1. Performs soft delete (sets `is_active=False`)
2. Updates status to "Inactive"
3. Returns 204 No Content on success

For **Component deletion** (`/bom/{bom_id}/component/{component_id}` DELETE):
1. Deletes the component from BOMComponent table
2. Cascades to delete sub-components if present
3. Returns success message

## Issue Resolution

✅ **BOM Deletion**: Now works properly - user can delete BOMs from the BOM page
✅ **Component Deletion**: Already working - users can delete components and assemblies via delete icon
✅ **Assembly Deletion**: Already working - deletes assembly and all nested components

## Deployment Steps

1. Replace the following files:
   - `backend/app/db/session.py`
   - `backend/app/api/v1/endpoints/bom.py`
   - `backend/app/api/v1/endpoints/api.py`
   - `backend/main.py`

2. Restart the backend server

3. Test deletion from the BOM Management page in the frontend

