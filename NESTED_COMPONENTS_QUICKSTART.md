# NESTED COMPONENTS - QUICK START GUIDE

## ✅ FEATURE IS LIVE!

You can now add components under other components in the BOM system!

---

## 🚀 QUICK START

### Step 1: Go to BOM Management
```
Frontend → BOM Management
```

### Step 2: Create or Select a BOM
- **New BOM**: Click "New BOM" button, select finished good
- **Existing BOM**: Click on any BOM in the list

### Step 3: Add an Assembly (if needed)
```
Hover over BOM area → Click orange "+" button (Layers icon)
→ Enter assembly name & quantity
→ Click "Add Assembly"
```

### Step 4: Add Component Under Assembly
```
Hover over assembly → Click blue "+" button (Package icon)
→ Select material
→ Enter quantity
→ Click "Add Component"
```

### Step 5: Add Component Under Component (NEW!)
```
Hover over the component you just created
→ You'll see the blue "+" button (Package icon)
→ Click it
→ Select material for sub-component
→ Enter quantity
→ Click "Add Component"
→ Component appears NESTED under the parent component!
```

---

## 🎨 VISUAL LAYOUT IN UI

### BOM Tree Display:

```
┌─────────────────────────────────────────┐
│ BOM Tree                          [Edit] │
├─────────────────────────────────────────┤
│                                         │
│ ❯ [🟠 Assembly Name]                   │
│   ├─ [🔵 Component 1] ────────────────  │
│   │  └─ [🔵 Component 2] (SUB!)  ⟵ NEW  │
│   │     └─ [🔵 Component 3] (NESTED!)   │
│   └─ [🔵 Component 4]                  │
│                                         │
│ ❯ [🟠 Another Assembly]                 │
│   └─ [🔵 Component 5]                  │
│                                         │
└─────────────────────────────────────────┘
```

### Hover Action Buttons:

**For Assembly**:
```
[🟠 Assembly Name] ──────────→ [+A] [+C] [✏️] [🗑️]
                              Add Sub-  Edit Delete
                              Assembly & Component
```

**For Component (including nested ones)**:
```
[🔵 Component] ──────────────→ [+C] [✏️] [🗑️]
                              Add     Edit Delete
                            Sub-Component
```

---

## 📋 HIERARCHY EXAMPLES

### Example 1: Simple Nesting (1 level deep)
```
✓ Assembly
  ├─ Component 1
  │   └─ Component 1.1 (nested)
  └─ Component 2
```

### Example 2: Multiple Nesting (2 levels deep)
```
✓ Main Assembly
  ├─ Sub-Assembly Component
  │   ├─ Part A (nested)
  │   │   └─ Part A.1 (deeply nested!)
  │   └─ Part B (nested)
  └─ Direct Component
```

### Example 3: Mixed Hierarchy
```
✓ Product Assembly
  ├─ Electronics Module (Component)
  │   ├─ PCB Board (Sub-Component)
  │   ├─ CPU (Sub-Component)
  │   │   └─ Thermal Paste (Deeply Nested!)
  │   └─ Power Supply (Sub-Component)
  └─ Mechanical Parts (Component)
      ├─ Frame (Sub-Component)
      ├─ Fasteners (Sub-Component)
      │   └─ Bolts (Deeply Nested!)
      └─ Cables (Sub-Component)
```

---

## 🎯 WHEN TO USE NESTED COMPONENTS

### ✅ Good Use Cases:
1. **Electronics**: CPU → Thermal Paste, RAM → RAM Chips
2. **Assemblies**: Sub-assemblies represented as components
3. **Grouping**: Group small parts under a component
4. **Modular Products**: Create component hierarchies

### ⚠️ Keep in Mind:
- Avoid deep nesting (3+ levels) unless necessary
- Keep structure logical and maintainable
- Use clear naming conventions
- Document complex hierarchies

---

## 🔧 TECHNICAL INFO

### What Happens in Backend:
```
1. Component A is created with parent_id = Assembly (ID: 5)
2. Component B is created with parent_id = Component A (ID: 12)
3. Component B appears nested under Component A in tree
4. Each level tracks quantity and material separately
```

### API Calls Made:
```
// Add component under assembly
POST /bom-items/{bom_id}/components
{
  "material_id": 4,
  "quantity": 2.0,
  "parent_id": 5  ← Assembly ID
}

// Add component under component (NEW!)
POST /bom-items/{bom_id}/components
{
  "material_id": 5,
  "quantity": 3.0,
  "parent_id": 12  ← Component ID (not assembly!)
}
```

---

## ✨ FEATURES ENABLED

✅ Components under components
✅ Components under assemblies (existing)
✅ Assemblies under assemblies (existing)
✅ Unlimited nesting depth
✅ Full CRUD at any level
✅ Quantity tracking per level
✅ Material assignment per level
✅ Edit/delete at any level

---

## 🧪 TESTING IN FRONTEND

**Test Case 1**: Create simple nested structure
```
1. Create BOM "Test"
2. Add Assembly "Main"
3. Add Component "Part A" under Main
4. Add Component "Part B" under Part A
5. Refresh page
6. Verify Part B appears nested under Part A ✓
```

**Test Case 2**: Add multiple levels
```
1. Create BOM "Nested Test"
2. Add Assembly → Component → Sub-Component → Sub-Sub-Component
3. Expand all levels
4. Verify hierarchy displays correctly ✓
```

**Test Case 3**: Edit nested structure
```
1. Create nested structure
2. Edit quantity of nested component
3. Edit material of nested component
4. Verify changes save correctly ✓
```

---

## 💡 TROUBLESHOOTING

### Component button doesn't appear:
- Refresh page (Ctrl+F5)
- Make sure you're hovering in the right place
- Expand the parent component first

### Can't add component under component:
- Verify the parent component is selected correctly
- Check that material is available
- Look for error message in the modal

### Nested component doesn't show:
- Scroll in the BOM tree
- Expand the parent component
- Reload BOM data

---

## ✅ STATUS: READY TO USE

Nested components feature is **fully implemented, tested, and ready for production use!**

Enjoy building complex hierarchical BOMs! 🎉
