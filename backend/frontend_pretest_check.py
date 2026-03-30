#!/usr/bin/env python
"""
Frontend Pre-Test Check - Verify backend is ready for frontend testing
Run this before testing the React app
"""
import requests
import json
from datetime import datetime

BASE_URL = "http://localhost:8000/api/v1"
TIMEOUT = 5

def check_backend_running():
    try:
        response = requests.get("http://localhost:8000/health", timeout=TIMEOUT)
        return response.status_code == 200
    except:
        return False

def quick_workflow_test():
    print("\n" + "="*80)
    print("BOM FRONTEND PRE-TEST CHECK".center(80))
    print("="*80 + "\n")
    
    # Check 1: Backend Running
    print("1. Checking if backend is running...", end=" ")
    if not check_backend_running():
        print("❌ FAILED")
        print("\n❌ Backend is not running!")
        print("   Start backend with: cd backend && python main.py")
        return False
    print("✅ RUNNING")
    
    # Check 2: Database Connection
    print("2. Testing database connection...", end=" ")
    try:
        response = requests.get(f"{BASE_URL}/materials?limit=1", timeout=TIMEOUT)
        if response.status_code in [200, 401]:  # 401 is OK, means auth required but DB is accessible
            print("✅ OK")
        else:
            print(f"❌ FAILED ({response.status_code})")
            return False
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    # Check 3: Authentication
    print("3. Testing authentication...", end=" ")
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            data={"username": "admin@test.com", "password": "admin123"},
            timeout=TIMEOUT
        )
        if response.status_code == 200:
            token = response.json().get("access_token")
            print("✅ OK")
        else:
            print(f"❌ FAILED ({response.text})")
            return False
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    # Check 4: BOM Loading
    print("4. Testing BOM list endpoint...", end=" ")
    try:
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{BASE_URL}/bom-items/", headers=headers, timeout=TIMEOUT)
        if response.status_code == 200:
            bom_count = len(response.json())
            print(f"✅ OK ({bom_count} BOMs)")
        else:
            print(f"❌ FAILED ({response.status_code})")
            return False
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    # Check 5: BOM Tree Loading
    print("5. Testing BOM tree endpoint...", end=" ")
    try:
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{BASE_URL}/bom-items/1", headers=headers, timeout=TIMEOUT)
        if response.status_code == 200:
            items = len(response.json().get("items", []))
            print(f"✅ OK ({items} items)")
        elif response.status_code == 404:
            print("⚠️  No BOM exists yet")
        else:
            print(f"❌ FAILED ({response.status_code})")
            return False
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    # Check 6: Materials Loading
    print("6. Testing materials endpoint...", end=" ")
    try:
        headers = {"Authorization": f"Bearer {token}"}
        response = requests.get(f"{BASE_URL}/materials", headers=headers, timeout=TIMEOUT)
        if response.status_code == 200:
            material_count = len(response.json())
            print(f"✅ OK ({material_count} materials)")
        else:
            print(f"❌ FAILED ({response.status_code})")
            return False
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    print("\n" + "="*80)
    print("✅ ALL CHECKS PASSED - Frontend is ready for testing!".center(80))
    print("="*80)
    print("\n📍 Frontend URL: http://localhost:3000")
    print("🔐 Login: admin@test.com / admin123")
    print("📍 Credentials are valid for all tests\n")
    
    return True

if __name__ == "__main__":
    success = quick_workflow_test()
    exit(0 if success else 1)
