import requests
import json

login = requests.post('http://localhost:8000/api/v1/auth/login', data={'username': 'admin@test.com', 'password': 'admin123'})
token = login.json()['access_token']
headers = {'Authorization': f'Bearer {token}'}

# Check TESTING material
response = requests.get('http://localhost:8000/api/v1/materials/9', headers=headers)
print("Material 9 response:")
print(json.dumps(response.json(), indent=2, default=str))
