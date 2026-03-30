# Database Reset Guide - Persistent Lock Issue

## 🔴 The Problem

The SQLite database file (`bopp_erp.db`) is locked by a process that won't release it, preventing deletion or modification even after all visible processes are stopped.

## ✅ Solutions (in order of preference)

### Solution 1: Restart Your Computer (Easiest)
Simply restart Windows. This will forcefully release all file locks.

**After restart:**
```bash
cd c:\Users\krish\Desktop\CRM\backend
python nuclear_reset.py
```

Then start the backend server - it will recreate a fresh database with only the admin user.

---

### Solution 2: Use Task Manager (If Restart Not Possible)
1. Open **Task Manager** (Ctrl + Shift + Esc)
2. Look for:
   - `python.exe` processes → End all
   - `node.exe` processes → End all  
   - `uvicorn` processes → End all
3. Check for **VS Code explorer process** or other file system access
4. Close all VS Code windows
5. Run: `python nuclear_reset.py`

---

### Solution 3: Manual Database Path Change

If the lock won't release, temporarily use a different database file:

**Step 1: Edit the config** (`backend/app/core/config.py`):
```python
# Change this line:
DATABASE_URL: str = "sqlite:///./bopp_erp.db"

# To this:
DATABASE_URL: str = "sqlite:///./bopp_erp_fresh.db"
```

**Step 2: Start the backend**
```bash
python -m uvicorn main:app --reload
```

This creates a fresh database with only admin user.

**Step 3: Later, change it back:**
```python
DATABASE_URL: str = "sqlite:///./bopp_erp.db"
```

---

### Solution 4: Manual File Operations (Windows Explorer)

1. Open **File Explorer**
2. Navigate to: `C:\Users\krish\Desktop\CRM\backend\`
3. Look for these files:
   - `bopp_erp.db`
   - `bopp_erp.db-journal`
4. Right-click and **Delete**
   - If fails, the file is still locked
5. Check in `backups/` folder for backups of your data

---

## 📋 If You Want to Keep the Old Data

The database has been backed up to:
```
C:\Users\krish\Desktop\CRM\backend\backups/bopp_erp_20260330_111642.db
```

You can restore it later if needed.

---

## 🔄 Automatic Fresh Database Creation

Once the database file is deleted or renamed, starting the backend will automatically:

1. ✅ Detect missing database
2. ✅ Create fresh tables
3. ✅ Create admin user (`admin@test.com` / `admin123`)
4. ✅ Ready for new data entry

---

## 💡 Current Backend Ready

The backend server can now be started fresh. When it starts, it will automatically:
- Detect the database issue
- Create a fresh, clean database
- Initialize all tables
- Create admin user

**To start fresh:**
```bash
cd c:\Users\krish\Desktop\CRM\backend
python -m uvicorn main:app --reload
```

---

## ⚠️ WARNING

**Do NOT:**
- Force-delete files while the backend is running
- Delete the database while the application is using it
- Run multiple backend instances

**Do:**
- Stop all servers before database operations  
- Ensure no background processes access the database
- Restart if unsure about lock status

---

## 📊 What Will Happen

Once you successfully clear the database:

| Item | Before | After |
|------|--------|-------|
| Materials | 5 (seeded) | 0 |
| BOMs | 7 (seeded) | 0 |
| BOM Items | 34 (seeded) | 0 |
| Users | 1 (admin) | 1 (admin only) |

---

## 🎯 Next Steps Recommended

1. **Restart Your Computer** ← Easiest solution
2. Run: `python nuclear_reset.py`
3. Start your backend server
4. Fresh database ready!

---

## ❓ Questions?

If you get errors about database locks after restart, try:
- Manually delete `bopp_erp.db` and `bopp_erp.db-journal` files in File Explorer
- Or change the database path in config as shown in Solution 3

The application will work normally once the database is cleared!
