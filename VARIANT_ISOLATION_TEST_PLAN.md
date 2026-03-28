# Variant-Isolated BOM System - Test Plan

## Implementation Status
✅ **Phase 1: Architecture & API Layer - COMPLETE**
- Added 5 new variant-specific API methods to bomService
- Refactored BOMDetails state to variantDataMap (variant-isolated caching)
- Separated bomHeader (FG-level) from variant-specific data

✅ **Phase 2: Component Integration - COMPLETE**
- Updated Level 3 editor to use currentVariantData
- BOMEditor updated to use updateBOMVariantComponents
- CharacteristicsSelector updated to use updateBOMVariantCharacteristics

🔄 **Phase 3: Testing - IN PROGRESS**

---

## Test Scenarios

### 1. **Basic Variant Loading** 
**Objective:** Verify that selecting a variant loads its specific data correctly

**Steps:**
1. Navigate to BOM Details page
2. See Level 1: Finished Good (shared across all variants)
3. See Level 2: Sidebar with list of variants/BOM types
4. Click on Variant A in Level 2
5. Verify Level 3 shows loading spinner
6. Verify Level 3 displays data specific to Variant A
7. Check console logs show `[BOMDetails] Variant X loaded`

**Expected Results:**
- ✅ Loading spinner appears while fetching
- ✅ Level 3 shows "Variant A Isolated Data" badge
- ✅ Component count shows correct number for Variant A
- ✅ No console errors

**Pass/Fail:** ___________

---

### 2. **Variant Data Isolation - View**
**Objective:** Verify each variant shows only its own components

**Steps:**
1. Load Variant A (e.g., has 5 components)
2. Note component list in BOMEditor for Variant A
3. Switch to Variant B (e.g., has 3 components)
4. Verify Level 3 shows different component list
5. Verify component count changed (5 → 3)
6. Check console shows `Found X matching components`

**Expected Results:**
- ✅ Variant A shows its 5 components
- ✅ Variant B shows its 3 components
- ✅ Lists are completely different
- ✅ No mixing of components between variants

**Pass/Fail:** ___________

---

### 3. **Variant Data Isolation - Edit Components**
**Objective:** Verify editing a component in one variant doesn't affect others

**Steps:**
1. Load Variant A
2. Edit a component (change quantity from 10 → 20)
3. Click Save
4. Verify success message "Components updated for Variant A"
5. Switch to Variant B
6. Check the same component in Variant B (if it exists)
7. Verify quantity is still original value (or component doesn't exist in B)
8. Switch back to Variant A
9. Verify the edit was saved (quantity = 20)

**Expected Results:**
- ✅ Changes saved for Variant A only
- ✅ Variant B unaffected
- ✅ Switching back to A preserves the edit
- ✅ Cache prevents refetching

**Pass/Fail:** ___________

---

### 4. **Variant Data Isolation - Add Components**
**Objective:** Verify adding a component to one variant doesn't appear in others

**Steps:**
1. Load Variant A
2. Click "Add Component"
3. Select a component and add it
4. Verify success message
5. Note the new component appears in Variant A's list
6. Switch to Variant B
7. Verify the new component does NOT appear in Variant B
8. Switch back to Variant A
9. Verify the new component still appears

**Expected Results:**
- ✅ New component added to Variant A
- ✅ Variant B unaffected
- ✅ Component appears only in Variant A
- ✅ Action isolated to selected variant

**Pass/Fail:** ___________

---

### 5. **Variant Data Isolation - Delete Components**
**Objective:** Verify deleting a component in one variant doesn't affect others

**Steps:**
1. Load Variant A
2. Delete a component
3. Confirm deletion
4. Verify component removed from Variant A
5. Switch to Variant B
6. If the same component exists in B, verify it's still there
7. Switch back to Variant A
8. Verify component is still deleted

**Expected Results:**
- ✅ Component deleted from Variant A only
- ✅ Variant B unaffected
- ✅ Deletion persists through variant switching

**Pass/Fail:** ___________

---

### 6. **Characteristics Isolation**
**Objective:** Verify characteristics are isolated per variant

**Steps:**
1. Load Variant A
2. In "Component Editor" tab, modify a characteristic
3. Click Save
4. Verify "Characteristics updated for Variant A"
5. Switch to Variant B
6. Check the characteristic has different value or is unset
7. Switch back to Variant A
8. Verify characteristic change was saved

**Expected Results:**
- ✅ Characteristics saved per variant
- ✅ Variant B shows different values
- ✅ Changes isolated to selected variant

**Pass/Fail:** ___________

---

### 7. **Caching & Performance**
**Objective:** Verify variants are cached and switching is fast

**Steps:**
1. Load Variant A (first time - should fetch from API)
2. Switch to Variant B (should fetch from API)
3. Switch back to Variant A (should NOT fetch - use cache)
4. Open browser DevTools Network tab
5. Repeat steps 1-3 while watching Network tab
6. Verify no API calls on third load of Variant A

**Expected Results:**
- ✅ First load: API calls made
- ✅ Switch to B: New API calls
- ✅ Back to A: NO new API calls (cache hit)
- ✅ Console shows `already cached`

**Pass/Fail:** ___________

---

### 8. **Concurrent Variant Viewing (Simulate Quick Switching)**
**Objective:** Verify rapid variant switching doesn't cause data corruption

**Steps:**
1. Load Variant A
2. Immediately switch to Variant B (before A finishes loading)
3. Verify Level 3 shows loading spinner
4. Wait for B to load
5. Verify Level 3 shows only Variant B data
6. No error messages in console

**Expected Results:**
- ✅ No data mixing
- ✅ Final data matches selected variant
- ✅ No console errors

**Pass/Fail:** ___________

---

### 9. **BOM Tree View - Variant Specific**
**Objective:** Verify BOM tree shows only components for the variant

**Steps:**
1. Load Variant A
2. Click "BOM Tree" tab
3. Verify tree displays components specific to Variant A
4. Switch to Variant B
5. Verify tree displays components specific to Variant B
6. Tree structure should be different

**Expected Results:**
- ✅ Tree shows variant-specific components
- ✅ Different trees for different variants
- ✅ Backend-filtered data (no frontend filtering interference)

**Pass/Fail:** ___________

---

### 10. **Cost Analysis - Variant Specific**
**Objective:** Verify costs are calculated per variant

**Steps:**
1. Load Variant A
2. Click "Costing Analysis" tab
3. Note unit cost and extended cost
4. Switch to Variant B
5. Note unit cost and extended cost
6. Values should be different (different components = different cost)

**Expected Results:**
- ✅ Cost values differ between variants
- ✅ Reflects component differences
- ✅ Properly aggregates to variant level

**Pass/Fail:** ___________

---

### 11. **API Contract Verification**
**Objective:** Verify new API methods are being called correctly

**Steps:**
1. Open browser DevTools → Network tab
2. Load a Variant
3. Look for these API calls:
   - `/bom/{id}/tree?variant_id={variantId}` 
   - `/bom/{id}/components?variant_id={variantId}`
   - `/bom/{id}/characteristics?variant_id={variantId}`
4. Edit a component
5. Verify POST to `/bom/{id}/components/variant/{variantId}`
6. Save characteristics
7. Verify POST to `/bom/{id}/characteristics/variant/{variantId}`

**Expected Results:**
- ✅ All API calls include variant_id parameter
- ✅ Correct HTTP methods used
- ✅ Request payloads include variant_id
- ✅ Responses contain variant-specific data only

**Pass/Fail:** ___________

---

### 12. **State Management Verification**
**Objective:** Verify variantDataMap is properly maintained

**Steps:**
1. Open browser DevTools → Console
2. Add breakpoint in BOMDetails handleVariantSelected
3. Load Variant A → Step through code → Check variantDataMap state
4. Should show: `{ [variantA]: { bomTree, components, characteristics } }`
5. Load Variant B → Check variantDataMap
6. Should show: `{ [variantA]: {...}, [variantB]: {...} }`

**Expected Results:**
- ✅ variantDataMap is object with variantId keys
- ✅ Each variant has isolated data object
- ✅ No data mixing or overwrites
- ✅ Cache accumulates variants, doesn't replace

**Pass/Fail:** ___________

---

### 13. **Error Handling - Failed Variant Load**
**Objective:** Verify graceful error handling if variant data fetch fails

**Steps:**
1. Simulate network error (DevTools → Network throttling to offline)
2. Try to load a variant
3. Verify error alert appears
4. Verify no crashes
5. Restore network connection
6. Try again
7. Verify variant loads successfully

**Expected Results:**
- ✅ User-friendly error message
- ✅ No console errors that crash the app
- ✅ Retry works after fixing issue

**Pass/Fail:** ___________

---

### 14. **Data Integrity - Backend Verification**
**Objective:** Verify variant isolation at database level

**Steps (Database):**
1. Load Variant A and edit components
2. In database, query: `SELECT * FROM bom_component WHERE bom_id = ? AND variant_id = ?`
3. Verify only Variant A components are returned
4. Query for Variant B: `SELECT * FROM bom_component WHERE bom_id = ? AND variant_id = ?`
5. Verify only Variant B components are returned
6. Data should be completely separate

**Expected Results:**
- ✅ Database properly stores variant_id
- ✅ Components isolated by variant_id in storage
- ✅ No data leakage between variants

**Pass/Fail:** ___________

---

### 15. **Full Workflow - From BOM List to Variant Editing**
**Objective:** End-to-end test of complete variant isolation workflow

**Steps:**
1. Start from BOM list page
2. Click into a BOM (e.g., "Canvas Bag")
3. See Level 1: Canvas Bag finished good
4. See Level 2: Multiple BOM types (e.g., Blue, Red, Green variants)
5. Click "Blue" variant
6. Level 3 loads with Blue's components
7. Edit a component quantity
8. Click "Red" variant
9. See Red's components (different from Blue)
10. Verify Blue's edit was saved but doesn't affect Red
11. Click "Green" variant
12. See Green's components
13. Return to "Blue" variant
14. Verify the edit from step 7 is still there (from cache)

**Expected Results:**
- ✅ Smooth navigation between variants
- ✅ Each variant shows correct data
- ✅ Edits persist and isolate properly
- ✅ Data integrity maintained throughout

**Pass/Fail:** ___________

---

## Critical Validations

### Code Checklist
- [ ] BOMDetails.jsx uses variantDataMap (not bomDetails/bomTree)
- [ ] getCurrentVariantData() helper used in all variant-specific areas
- [ ] BOMEditor filters components by variantId
- [ ] CharacteristicsSelector passes variantId to API
- [ ] All saves include variant_id in payload
- [ ] bomService methods use variant_id query parameters
- [ ] Cache check prevents unnecessary API calls

### Console Output Checklist
- [ ] `[BOMDetails] Variant X selected` logs
- [ ] `[BOMDetails] already cached` when reloading variant
- [ ] `[BOMEditor] Variant X selected` logs
- [ ] `[BOMEditor] Saving X components for Variant Y` logs
- [ ] `[CharacteristicsSelector] Saving for Variant X` logs
- [ ] No error messages in console
- [ ] No undefined state values

### API Verification Checklist
- [ ] All variant-specific endpoints use `?variant_id=` query param
- [ ] POST bodies include `variant_id` field
- [ ] Response data is filtered to variant only
- [ ] HTTP status codes are appropriate (200, 201, 400, etc.)
- [ ] Error responses have meaningful messages

---

## Regression Testing

### Ensure No Regressions
- [ ] Non-variant BOMs still work (if applicable)
- [ ] BOM list page still shows all BOMs
- [ ] Revision history still tracked per variant
- [ ] Costing calculations still accurate per variant
- [ ] All tabs work (Editor, Tree, Revisions, Costing)
- [ ] Previous BOM functionality not broken

---

## Summary

**Total Test Cases:** 15
**Pass:** _____ / 15
**Fail:** _____ / 15

**Overall Status:** _____________ (PASS / FAIL)

**Issues Found:**
- 
- 
- 

**Date Tested:** _______________
**Tested By:** ________________
**Sign Off:** ________________

