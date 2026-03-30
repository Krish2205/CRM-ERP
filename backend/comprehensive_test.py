#!/usr/bin/env python
"""
Comprehensive BOM management test: Full CRUD workflow
"""
import requests
import json

BASE_URL = "http://localhost:8000/api/v1"
TIMEOUT = 10

class BOMTester:
    def __init__(self):
        self.token = None
        self.bom_id = None
        self.assembly_id = None
        self.component_id = None
        
    def test_login(self):
        print("\n" + "="*70)
        print("TEST 1: LOGIN")
        print("="*70)
        try:
            response = requests.post(
                f"{BASE_URL}/auth/login",
                data={"username": "admin@test.com", "password": "admin123"},
                timeout=TIMEOUT
            )
            if response.status_code != 200:
                print(f"❌ Login Failed: {response.text}")
                return False
            
            data = response.json()
            self.token = data.get("access_token")
            print(f"✅ Login successful")
            print(f"   User: {data.get('user', {}).get('email')}")
            print(f"   Token: {self.token[:30]}...")
            return True
            
        except Exception as e:
            print(f"❌ Error: {e}")
            return False
    
    def get_headers(self):
        return {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json"
        }
    
    def test_list_boms(self):
        print("\n" + "="*70)
        print("TEST 2: LIST BOMs")
        print("="*70)
        try:
            response = requests.get(
                f"{BASE_URL}/bom-items/",
                headers=self.get_headers(),
                timeout=TIMEOUT
            )
            
            if response.status_code != 200:
                print(f"❌ Failed: {response.text}")
                return False
            
            boms = response.json()
            print(f"✅ Successfully loaded {len(boms)} BOMs")
            for bom in boms[:3]:
                print(f"   - ID: {bom['id']}, Name: {bom['bom_name']}, FG: {bom['finished_good_id']}")
            
            if boms:
                self.bom_id = boms[0]["id"]
                return True
            return False
            
        except Exception as e:
            print(f"❌ Error: {e}")
            return False
    
    def test_get_bom_tree(self):
        print("\n" + "="*70)
        print("TEST 3: GET BOM TREE")
        print("="*70)
        
        if not self.bom_id:
            print("❌ No BOM ID available")
            return False
            
        try:
            response = requests.get(
                f"{BASE_URL}/bom-items/{self.bom_id}",
                headers=self.get_headers(),
                timeout=TIMEOUT
            )
            
            if response.status_code != 200:
                print(f"❌ Failed: {response.text}")
                return False
            
            tree = response.json()
            print(f"✅ Successfully loaded BOM tree")
            print(f"   BOM Name: {tree.get('bom_name')}")
            print(f"   Items: {len(tree.get('items', []))}")
            
            items = tree.get('items', [])
            for item in items[:5]:
                item_type = item.get('item_type')
                if item_type == 'ASSEMBLY':
                    print(f"   - [ASSEMBLY] {item.get('name')} (qty: {item.get('quantity')})")
                    self.assembly_id = item.get('id')
                elif item_type == 'COMPONENT':
                    print(f"   - [COMPONENT] {item.get('material_name')} (qty: {item.get('quantity')})")
                    self.component_id = item.get('id')
            
            return len(items) > 0
            
        except Exception as e:
            print(f"❌ Error: {e}")
            return False
    
    def test_load_finished_goods(self):
        print("\n" + "="*70)
        print("TEST 4: LOAD FINISHED GOODS")
        print("="*70)
        try:
            response = requests.get(
                f"{BASE_URL}/materials?material_type=FG",
                headers=self.get_headers(),
                timeout=TIMEOUT
            )
            
            if response.status_code != 200:
                print(f"❌ Failed: {response.text}")
                return False
            
            fgs = response.json()
            print(f"✅ Successfully loaded {len(fgs)} finished goods")
            for fg in fgs[:3]:
                print(f"   - ID: {fg['id']}: {fg['name']}")
            
            return len(fgs) > 0
            
        except Exception as e:
            print(f"❌ Error: {e}")
            return False
    
    def test_load_raw_materials(self):
        print("\n" + "="*70)
        print("TEST 5: LOAD RAW MATERIALS")
        print("="*70)
        try:
            response = requests.get(
                f"{BASE_URL}/materials?material_type=RM",
                headers=self.get_headers(),
                timeout=TIMEOUT
            )
            
            if response.status_code != 200:
                print(f"❌ Failed: {response.text}")
                return False
            
            rms = response.json()
            print(f"✅ Successfully loaded {len(rms)} raw materials")
            for rm in rms[:3]:
                print(f"   - ID: {rm['id']}: {rm['name']}")
            
            return len(rms) > 0
            
        except Exception as e:
            print(f"❌ Error: {e}")
            return False
    
    def run_all_tests(self):
        print("\n" + "█"*70)
        print("█" + " "*68 + "█")
        print("█" + "COMPREHENSIVE BOM WORKFLOW TEST".center(68) + "█")
        print("█" + " "*68 + "█")
        print("█"*70)
        
        tests = [
            ("Login", self.test_login),
            ("List BOMs", self.test_list_boms),
            ("Get BOM Tree", self.test_get_bom_tree),
            ("Load Finished Goods", self.test_load_finished_goods),
            ("Load Raw Materials", self.test_load_raw_materials),
        ]
        
        results = []
        for name, test_func in tests:
            try:
                result = test_func()
                results.append((name, result))
            except Exception as e:
                print(f"\n❌ {name} failed with error: {e}")
                results.append((name, False))
        
        print("\n" + "█"*70)
        print("█" + " "*68 + "█")
        print("█" + "TEST SUMMARY".center(68) + "█")
        print("█" + " "*68 + "█")
        
        for name, result in results:
            status = "✅ PASS" if result else "❌ FAIL"
            print(f"█  {name:<40} {status:<15} █")
        
        print("█" + " "*68 + "█")
        passed = sum(1 for _, r in results if r)
        total = len(results)
        print(f"█  {'TOTAL':<40} {passed}/{total} PASSED{'':<10} █")
        print("█"*70 + "\n")
        
        return all(r for _, r in results)

if __name__ == "__main__":
    tester = BOMTester()
    success = tester.run_all_tests()
    exit(0 if success else 1)
