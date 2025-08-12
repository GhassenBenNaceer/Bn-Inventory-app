import requests
import json

# Base URLs
ROOT_URL = "http://localhost:5000"
API_URL = f"{ROOT_URL}/api"

def test_api():
    print("=== Testing Ben Naser Group Inventory API ===\n")
    session = requests.Session()

    # Login to create an authenticated session (required for protected /api/*)
    print("0. Logging in...")
    login_resp = session.post(f"{ROOT_URL}/login", data={
        "username": "admin",
        "password": "admin123"
    })
    print(f"Login Status: {login_resp.status_code}\n")
    
    # Test 1: Get all products (should be empty initially)
    print("1. Testing GET /api/products")
    response = session.get(f"{API_URL}/products")
    print(f"Status: {response.status_code}")
    print(f"Response: {response.json()}\n")
    
    # Test 2: Create a new product
    print("2. Testing POST /api/products")
    product_data = {
        "ref": "WATCH-001",
        "brand": "Rolex",
        "color": "gold",
        "category": "homme",
        "price_buy": 5000.0,
        "price_sale": 8000.0,
        "quantity": 10
    }
    response = session.post(f"{API_URL}/products", json=product_data)
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}\n")
    
    # Test 3: Get the created product
    print("3. Testing GET /api/products/WATCH-001")
    response = session.get(f"{API_URL}/products/WATCH-001")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}\n")
    
    # Test 4: Create a sale
    print("4. Testing POST /api/sales")
    sale_data = {
        "buyer_name": "Ahmed Ben Ali",
        "paid_now": 7000.0,
        "items": [
            {
                "product_ref": "WATCH-001",
                "quantity": 1
            }
        ]
    }
    response = session.post(f"{API_URL}/sales", json=sale_data)
    print(f"Status: {response.status_code}")
    if response.status_code == 201:
        print(f"Response: {json.dumps(response.json(), indent=2)}\n")
    else:
        print(f"Error: {response.json()}\n")

    created_sale = response.json() if response.status_code == 201 else None

    # Test 4b: Update the sale (if created)
    if created_sale:
        print("4b. Testing PUT /api/sales/{id}")
        sale_id = created_sale.get('id')
        update_data = {
            "paid_now": created_sale.get('total_cost', 0),
            "items": [
                {"product_ref": "WATCH-001", "quantity": 1}
            ]
        }
        resp_upd = session.put(f"{API_URL}/sales/{sale_id}", json=update_data)
        print(f"Status: {resp_upd.status_code}")
        try:
            print(f"Response: {json.dumps(resp_upd.json(), indent=2)}\n")
        except Exception:
            print(f"Raw Response: {resp_upd.text}\n")

    # Test 4c: Delete the sale (if created)
    if created_sale:
        print("4c. Testing DELETE /api/sales/{id}")
        sale_id = created_sale.get('id')
        resp_del = session.delete(f"{API_URL}/sales/{sale_id}")
        print(f"Status: {resp_del.status_code}")
        try:
            print(f"Response: {json.dumps(resp_del.json(), indent=2)}\n")
        except Exception:
            print(f"Raw Response: {resp_del.text}\n")
    
    # Test 5: Check stock levels
    print("5. Testing GET /api/stock")
    response = session.get(f"{API_URL}/stock")
    print(f"Status: {response.status_code}")
    print(f"Response: {json.dumps(response.json(), indent=2)}\n")
    
    # Test 6: Generate QR code for product
    print("6. Testing GET /api/products/WATCH-001/qrcode")
    response = session.get(f"{API_URL}/products/WATCH-001/qrcode")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        print("QR Code generated successfully!\n")
    else:
        print(f"Error: {response.json()}\n")

    # Test 7: Delete the created product
    print("7. Testing DELETE /api/products/WATCH-001")
    response = session.delete(f"{API_URL}/products/WATCH-001")
    print(f"Status: {response.status_code}")
    try:
        print(f"Response: {json.dumps(response.json(), indent=2)}\n")
    except Exception:
        print(f"Raw Response: {response.text}\n")

if __name__ == "__main__":
    try:
        test_api()
    except requests.exceptions.ConnectionError:
        print("Error: Could not connect to the API. Make sure your Flask app is running on localhost:5000")