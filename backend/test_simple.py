#!/usr/bin/env python
"""Simple test withappropriate timeouts"""
import requests
import json

BASE_URL = "http://localhost:8000/api/v1"

print("Testing connection...")
try:
    # Test if server is running
    response = requests.get(f"{BASE_URL}/../..", timeout=5)
    print(f"Server status: {response.status_code}")
    print(f"Response: {response.json()}")
except requests.exceptions.Timeout:
    print("❌ Server timeout - server not responding")
    exit(1)
except requests.exceptions.ConnectionError as e:
    print(f"❌ Connection error: {e}")
    exit(1)
except Exception as e:
    print(f"❌ Error: {e}")
    exit(1)

print("\nLogging in...")
try:
    response = requests.post(
        f"{BASE_URL}/auth/login",
        data={"username": "admin@test.com", "password": "admin123"},
        timeout=10
    )
    print(f"Login status: {response.status_code}")
    if response.status_code == 200:
        token = response.json()["access_token"]
        print(f"Token: {token[:50]}...")
        
        # Get BOMs
        headers = {"Authorization": f"Bearer {token}"}
        print("\nFetching BOMs...")
        response = requests.get(f"{BASE_URL}/bom/", headers=headers, timeout=10)
        print(f"BOMs status: {response.status_code}")
        boms = response.json()
        print(f"Found {len(boms)} BOMs")
        
        if boms:
            bom_id = boms[0]["id"]
            print(f"\nDeleting BOM {bom_id}...")
            delete_response = requests.delete(f"{BASE_URL}/bom/{bom_id}", headers=headers, timeout=30)
            print(f"Delete status: {delete_response.status_code}")
            if delete_response.status_code == 500:
                print(f"Error: {delete_response.json()}")
            else:
                print("Success!")
    else:
        print(f"Login failed: {response.text}")
except requests.exceptions.Timeout:
    print("❌ Request timeout")
except Exception as e:
    print(f"❌ Error: {e}")
