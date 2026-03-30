#!/usr/bin/env python
"""Test the API endpoint directly"""
from app.db.session import engine
from sqlalchemy.orm import Session
from app.core.security import create_access_token
from datetime import timedelta
from app.core.config import settings
import requests
import json

# Create token
access_token = create_access_token(
    data={"sub": "1"},
    expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
)

headers = {
    "Authorization": f"Bearer {access_token}",
    "Content-Type": "application/json"
}

# Test data
payload = {
    "item_type": "ASSEMBLY",
    "name": "Test Assembly",
    "description": "Test assembly description",
    "quantity": 1.0,
    "parent_id": None
}

print("Testing API endpoint...")
print(f"URL: http://localhost:8000/api/v1/bom-items/1/assemblies")
print(f"Payload: {json.dumps(payload, indent=2)}")
print()

try:
    response = requests.post(
        "http://localhost:8000/api/v1/bom-items/1/assemblies",
        json=payload,
        headers=headers,
        timeout=10
    )
    
    print(f"Status: {response.status_code}")
    print(f"Response text: {response.text}")
    try:
        print(f"Response JSON: {json.dumps(response.json(), indent=2)}")
    except:
        pass
    
except Exception as e:
    print(f"Error: {str(e)}")
