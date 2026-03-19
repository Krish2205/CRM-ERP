import requests
import json

# Login first
login = requests.post('http://localhost:8000/api/v1/auth/login', data={'username': 'admin@test.com', 'password': 'admin123'})
token = login.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}

# Get BOM details
response = requests.get('http://localhost:8000/api/v1/bom/10/tree', headers=headers)
if response.status_code == 200:
    tree = response.json()
    print('BOM Tree structure:')
    data_str = json.dumps(tree, indent=2, default=str)
    print(data_str[:2000])
    
    # Check for material_id
    if 'material_id' in tree:
        print(f'\n✓ Has material_id: {tree["material_id"]}')
    else:
        print('\n✗ No material_id in top level')
        print(f'Available keys: {list(tree.keys())}')
else:
    print(f'Error: {response.status_code}')
    print(response.text)
