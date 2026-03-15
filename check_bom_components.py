#!/usr/bin/env python3
import requests

headers = {'Authorization': 'Bearer ' + requests.post('http://localhost:8000/api/v1/auth/login', data={'username':'admin@test.com', 'password':'admin123'}).json()['access_token']}

# Get BOM details
bom = requests.get('http://localhost:8000/api/v1/bom/3', headers=headers).json()
print('BOM Details:')
print(f'  BOM ID: {bom["id"]}')
print(f'  Material: {bom.get("material_code")}')
components = bom.get("components", [])
print(f'  Components: {len(components)} items')
for comp in components:
    print(f'    - {comp.get("component_code")}: {comp.get("quantity")} {comp.get("uom")}')
