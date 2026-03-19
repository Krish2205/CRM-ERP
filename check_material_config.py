import requests

login = requests.post('http://localhost:8000/api/v1/auth/login', data={'username': 'admin@test.com', 'password': 'admin123'})
token = login.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}

# Check TESTING material
response = requests.get('http://localhost:8000/api/v1/materials/9', headers=headers)
material = response.json()
print(f'Material: {material.get("name")}')
print(f'Is configurable: {material.get("is_configurable")}')

# Check Canvas Bag material
response2 = requests.get('http://localhost:8000/api/v1/materials/24', headers=headers)
material2 = response2.json()
print(f'\nMaterial: {material2.get("name")}')
print(f'Is configurable: {material2.get("is_configurable")}')
