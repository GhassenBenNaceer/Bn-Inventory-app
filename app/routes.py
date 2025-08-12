from flask import Blueprint, request, jsonify, current_app, session, redirect, url_for, send_from_directory, render_template
from app import db
from app.models import Product, Sale, SaleItem, StockMovement
from werkzeug.utils import secure_filename
import os
from datetime import datetime
import qrcode
from io import BytesIO
import base64

main = Blueprint('main', __name__)


def is_authenticated() -> bool:
    return session.get('is_authenticated') is True


def require_authentication():
    if not is_authenticated():
        return jsonify({'error': 'Authentication required'}), 401
    return None

# Helper functions
def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in current_app.config['ALLOWED_EXTENSIONS']

def update_stock(product_ref, quantity_change, reason="Manual adjustment"):
    """Update product stock and create stock movement record"""
    product = Product.query.get(product_ref)
    if not product:
        return False, "Product not found"
    
    # Check if we have enough stock for negative changes
    if quantity_change < 0 and product.quantity + quantity_change < 0:
        return False, "Insufficient stock"
    
    # Update product quantity
    product.quantity += quantity_change
    
    # Create stock movement record
    movement_type = 'IN' if quantity_change > 0 else 'OUT'
    stock_movement = StockMovement(
        product_ref=product_ref,
        movement_type=movement_type,
        quantity=quantity_change,
        reason=reason
    )
    
    db.session.add(stock_movement)
    return True, "Stock updated successfully"

# ============ PRODUCT ROUTES ============

@main.route('/')
def index():
    if is_authenticated():
        return redirect(url_for('main.front_index'))
    return redirect(url_for('main.login_page'))


@main.route('/login', methods=['GET'])
def login_page():
    response = render_template(
        'login.html',
        login_action=url_for('main.login'),
        error_text=session.get('login_error')
    )
    session.pop('login_error', None)
    return response


@main.route('/login', methods=['POST'])
def login():
    username = request.form.get('username') or (request.json or {}).get('username')
    password = request.form.get('password') or (request.json or {}).get('password')
    remember = bool(request.form.get('remember'))

    if username == current_app.config['ADMIN_USERNAME'] and password == current_app.config['ADMIN_PASSWORD']:
        session['is_authenticated'] = True
        session.permanent = remember
        return redirect(url_for('main.front_index')) if request.form else jsonify({'message': 'Logged in'})

    session['is_authenticated'] = False
    session['login_error'] = 'Invalid username or password'
    if request.form:
        return redirect(url_for('main.login_page'))
    return jsonify({'error': 'Invalid credentials'}), 401


@main.route('/logout', methods=['POST', 'GET'])
def logout():
    session.clear()
    if request.method == 'GET':
        return redirect(url_for('main.login_page'))
    return jsonify({'message': 'Logged out'})


@main.route('/app')
def front_index():
    if not is_authenticated():
        return redirect(url_for('main.login_page'))
    # Redirect to the real index path so relative assets work
    return redirect(url_for('main.front_static', filename='index.html'))

@main.route('/api/products', methods=['GET'])
def get_products():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    products = Product.query.all()
    return jsonify([product.to_dict() for product in products])

@main.route('/api/products/<ref>', methods=['GET'])
def get_product(ref):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    product = Product.query.get(ref)
    if not product:
        return jsonify({'error': 'Product not found'}), 404
    return jsonify(product.to_dict())

@main.route('/api/products', methods=['POST'])
def create_product():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    data = request.get_json()
    
    # Validate required fields
    required_fields = ['ref', 'brand', 'color', 'category', 'price_buy', 'price_sale']
    for field in required_fields:
        if field not in data:
            return jsonify({'error': f'Missing required field: {field}'}), 400
    
    # Check if product with same ref already exists
    if Product.query.get(data['ref']):
        return jsonify({'error': 'Product with this reference already exists'}), 400
    
    try:
        product = Product(
            ref=data['ref'],
            brand=data['brand'],
            color=data['color'],
            category=data['category'],
            price_buy=float(data['price_buy']),
            price_sale=float(data['price_sale']),
            quantity=int(data.get('quantity', 0))
        )
        
        db.session.add(product)
        db.session.commit()
        
        # Create initial stock movement if quantity > 0
        if product.quantity > 0:
            update_stock(product.ref, 0, "Initial stock")  # This will create the movement record
            stock_movement = StockMovement(
                product_ref=product.ref,
                movement_type='IN',
                quantity=product.quantity,
                reason="Initial stock"
            )
            db.session.add(stock_movement)
            db.session.commit()
        
        return jsonify(product.to_dict()), 201
        
    except ValueError as e:
        return jsonify({'error': 'Invalid data type for numeric fields'}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@main.route('/api/products/<ref>', methods=['PUT'])
def update_product(ref):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    product = Product.query.get(ref)
    if not product:
        return jsonify({'error': 'Product not found'}), 404
    
    data = request.get_json()
    
    try:
        # Update fields if provided
        if 'brand' in data:
            product.brand = data['brand']
        if 'color' in data:
            product.color = data['color']
        if 'category' in data:
            product.category = data['category']
        if 'price_buy' in data:
            product.price_buy = float(data['price_buy'])
        if 'price_sale' in data:
            product.price_sale = float(data['price_sale'])
        
        # Handle quantity update separately to track stock movement
        if 'quantity' in data:
            new_quantity = int(data['quantity'])
            quantity_change = new_quantity - product.quantity
            if quantity_change != 0:
                success, message = update_stock(ref, quantity_change, "Manual update")
                if not success:
                    return jsonify({'error': message}), 400
        
        db.session.commit()
        return jsonify(product.to_dict())
        
    except ValueError as e:
        return jsonify({'error': 'Invalid data type for numeric fields'}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@main.route('/api/products/<ref>', methods=['DELETE'])
def delete_product(ref):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    product = Product.query.get(ref)
    if not product:
        return jsonify({'error': 'Product not found'}), 404
    
    try:
        # Collect impacted sales before deleting related items
        impacted_sale_ids = [row[0] for row in db.session.query(SaleItem.sale_id).filter_by(product_ref=ref).distinct().all()]

        # Delete related sale items and stock movements first to satisfy FK constraints
        SaleItem.query.filter_by(product_ref=ref).delete(synchronize_session=False)
        StockMovement.query.filter_by(product_ref=ref).delete(synchronize_session=False)

        # Delete the product
        db.session.delete(product)

        # Recalculate totals for impacted sales
        for sale_id in impacted_sale_ids:
            sale = Sale.query.get(sale_id)
            if sale:
                sale.calculate_totals()

        db.session.commit()
        return jsonify({'message': 'Product deleted successfully'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

# ============ SALES ROUTES ============

@main.route('/api/sales', methods=['GET'])
def get_sales():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    sales = Sale.query.order_by(Sale.sale_date.desc()).all()
    return jsonify([sale.to_dict() for sale in sales])

@main.route('/api/sales/<int:sale_id>', methods=['GET'])
def get_sale(sale_id):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    sale = Sale.query.get(sale_id)
    if not sale:
        return jsonify({'error': 'Sale not found'}), 404
    return jsonify(sale.to_dict())

@main.route('/api/sales', methods=['POST'])
def create_sale():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    data = request.get_json()
    
    # Validate required fields
    required_fields = ['buyer_name', 'items']
    for field in required_fields:
        if field not in data:
            return jsonify({'error': f'Missing required field: {field}'}), 400
    
    if not data['items']:
        return jsonify({'error': 'Sale must have at least one item'}), 400
    
    try:
        # Create sale
        sale = Sale(
            buyer_name=data['buyer_name'],
            paid_now=float(data.get('paid_now', 0))
        )
        db.session.add(sale)
        db.session.flush()  # Get the sale ID
        
        # Process sale items
        for item_data in data['items']:
            # Validate item data
            if 'product_ref' not in item_data or 'quantity' not in item_data:
                return jsonify({'error': 'Each item must have product_ref and quantity'}), 400
            
            product = Product.query.get(item_data['product_ref'])
            if not product:
                return jsonify({'error': f'Product {item_data["product_ref"]} not found'}), 404
            
            quantity = int(item_data['quantity'])
            if quantity <= 0:
                return jsonify({'error': 'Quantity must be positive'}), 400
            
            # Check stock availability
            if product.quantity < quantity:
                return jsonify({'error': f'Insufficient stock for product {product.ref}. Available: {product.quantity}'}), 400
            
            # Create sale item
            sale_item = SaleItem(
                sale_id=sale.id,
                product_ref=product.ref,
                quantity_sold=quantity,
                unit_price=product.price_sale
            )
            db.session.add(sale_item)
            
            # Update stock
            success, message = update_stock(product.ref, -quantity, f"Sale #{sale.id}")
            if not success:
                return jsonify({'error': message}), 400
        
        # Calculate sale totals
        sale.calculate_totals()
        
        db.session.commit()
        return jsonify(sale.to_dict()), 201
        
    except ValueError as e:
        db.session.rollback()
        return jsonify({'error': 'Invalid data type for numeric fields'}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@main.route('/api/sales/<int:sale_id>', methods=['PUT'])
def update_sale(sale_id: int):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp

    sale = Sale.query.get(sale_id)
    if not sale:
        return jsonify({'error': 'Sale not found'}), 404

    data = request.get_json() or {}

    try:
        # Optional updates
        if 'buyer_name' in data:
            sale.buyer_name = data['buyer_name']
        if 'paid_now' in data:
            sale.paid_now = float(data['paid_now'])

        # If items provided, replace all items and adjust stock accordingly
        if 'items' in data:
            new_items = data['items'] or []
            # First, revert stock for existing items
            for existing_item in list(sale.sale_items):
                update_stock(existing_item.product_ref, existing_item.quantity_sold, f"Sale update revert #{sale.id}")
            # Remove existing items
            SaleItem.query.filter_by(sale_id=sale.id).delete(synchronize_session=False)

            # Validate and create new items
            if not new_items:
                # If no items remain, clear totals
                sale.calculate_totals()
            else:
                for item_data in new_items:
                    if 'product_ref' not in item_data or 'quantity' not in item_data:
                        return jsonify({'error': 'Each item must have product_ref and quantity'}), 400

                    product = Product.query.get(item_data['product_ref'])
                    if not product:
                        return jsonify({'error': f"Product {item_data['product_ref']} not found"}), 404

                    quantity = int(item_data['quantity'])
                    if quantity <= 0:
                        return jsonify({'error': 'Quantity must be positive'}), 400

                    if product.quantity < quantity:
                        return jsonify({'error': f"Insufficient stock for product {product.ref}. Available: {product.quantity}"}), 400

                    sale_item = SaleItem(
                        sale_id=sale.id,
                        product_ref=product.ref,
                        quantity_sold=quantity,
                        unit_price=product.price_sale
                    )
                    db.session.add(sale_item)

                    success, message = update_stock(product.ref, -quantity, f"Sale update #{sale.id}")
                    if not success:
                        return jsonify({'error': message}), 400

        # Recalculate totals and commit
        sale.calculate_totals()
        db.session.commit()
        return jsonify(sale.to_dict())

    except ValueError:
        db.session.rollback()
        return jsonify({'error': 'Invalid data type provided'}), 400
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

@main.route('/api/sales/<int:sale_id>', methods=['DELETE'])
def delete_sale(sale_id: int):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp

    sale = Sale.query.get(sale_id)
    if not sale:
        return jsonify({'error': 'Sale not found'}), 404

    try:
        # Revert stock for each item
        for item in sale.sale_items:
            update_stock(item.product_ref, item.quantity_sold, f"Sale deletion #{sale.id}")

        # Delete sale items then sale
        SaleItem.query.filter_by(sale_id=sale.id).delete(synchronize_session=False)
        db.session.delete(sale)

        db.session.commit()
        return jsonify({'message': 'Sale deleted successfully'})
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

# ============ STOCK ROUTES ============

@main.route('/api/stock', methods=['GET'])
def get_stock():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    products = Product.query.all()
    stock_data = []
    
    for product in products:
        stock_data.append({
            'product_ref': product.ref,
            'brand': product.brand,
            'color': product.color,
            'category': product.category,
            'quantity': product.quantity,
            'price_sale': product.price_sale,
            'total_value': product.quantity * product.price_buy
        })
    
    return jsonify(stock_data)

@main.route('/api/stock/movements', methods=['GET'])
def get_stock_movements():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    movements = StockMovement.query.order_by(StockMovement.movement_date.desc()).limit(100).all()
    return jsonify([movement.to_dict() for movement in movements])

@main.route('/api/stock/low', methods=['GET'])
def get_low_stock():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    """Get products with low stock (quantity <= 5)"""
    threshold = request.args.get('threshold', 5, type=int)
    products = Product.query.filter(Product.quantity <= threshold).all()
    return jsonify([product.to_dict() for product in products])

# ============ BARCODE/QR CODE ROUTES ============

@main.route('/api/products/<ref>/qrcode', methods=['GET'])
def generate_qr_code(ref):
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    """Generate QR code for a product"""
    product = Product.query.get(ref)
    if not product:
        return jsonify({'error': 'Product not found'}), 404
    
    # Create QR code with product information
    qr_data = {
        'ref': product.ref,
        'brand': product.brand,
        'color': product.color,
        'price': product.price_sale
    }
    
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(str(qr_data))
    qr.make(fit=True)
    
    # Create QR code image
    img = qr.make_image(fill_color="black", back_color="white")
    
    # Convert to base64 for JSON response
    buffer = BytesIO()
    img.save(buffer, format='PNG')
    img_str = base64.b64encode(buffer.getvalue()).decode()
    
    return jsonify({
        'product_ref': ref,
        'qr_code': f'data:image/png;base64,{img_str}'
    })

# ============ REPORTING ROUTES ============

@main.route('/api/reports/sales-summary', methods=['GET'])
def sales_summary():
    auth_resp = require_authentication()
    if auth_resp:
        return auth_resp
    """Get sales summary with optional date filtering"""
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    
    query = Sale.query
    
    if start_date:
        start = datetime.strptime(start_date, '%Y-%m-%d')
        query = query.filter(Sale.sale_date >= start)
    
    if end_date:
        end = datetime.strptime(end_date, '%Y-%m-%d')
        query = query.filter(Sale.sale_date <= end)
    
    sales = query.all()
    
    total_sales = len(sales)
    total_revenue = sum(sale.total_cost for sale in sales)
    total_paid = sum(sale.paid_now for sale in sales)
    total_pending = sum(sale.rest_to_pay for sale in sales)
    
    return jsonify({
        'period': {
            'start_date': start_date,
            'end_date': end_date
        },
        'summary': {
            'total_sales': total_sales,
            'total_revenue': total_revenue,
            'total_paid': total_paid,
            'total_pending': total_pending
        },
        'sales': [sale.to_dict() for sale in sales]
    })


# Static files for PWA (only when authenticated)
@main.route('/front_pwa/<path:filename>')
def front_static(filename):
    if not is_authenticated():
        return redirect(url_for('main.login_page'))
    root = os.path.join(current_app.root_path, '..', 'front_pwa')
    return send_from_directory(os.path.abspath(root), filename)