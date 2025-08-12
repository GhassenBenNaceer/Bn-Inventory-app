from datetime import datetime
from app import db

class Product(db.Model):
    __tablename__ = 'products'

    ref = db.Column(db.String(50), primary_key=True)
    brand = db.Column(db.String(100), nullable=False)
    color = db.Column(db.String(50), nullable=False)
    category = db.Column(db.String(20), nullable=False)  # homme/femme  
    price_buy = db.Column(db.Float, nullable=False)
    price_sale = db.Column(db.Float, nullable=False)
    quantity = db.Column(db.Integer, default=0)
    picture = db.Column(db.String(200))  # filename/path to image
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    sale_items = db.relationship('SaleItem', backref='product', lazy=True, cascade='all, delete-orphan')
    stock_movements = db.relationship('StockMovement', backref='product', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'ref': self.ref,
            'brand': self.brand,
            'color': self.color,
            'category': self.category,
            'price_buy': self.price_buy,
            'price_sale': self.price_sale,
            'quantity': self.quantity,
            'picture': self.picture,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None
        }
    
    def __repr__(self):
        return f'<Product {self.ref}: {self.brand} - {self.color}>'


class Sale(db.Model):
    __tablename__ = 'sales'
    
    id = db.Column(db.Integer, primary_key=True)
    buyer_name = db.Column(db.String(100), nullable=False)
    sale_date = db.Column(db.DateTime, default=datetime.utcnow)
    total_cost = db.Column(db.Float, nullable=False, default=0.0)
    paid_now = db.Column(db.Float, nullable=False, default=0.0)
    rest_to_pay = db.Column(db.Float, nullable=False, default=0.0)
    
    # Status
    is_paid = db.Column(db.Boolean, default=False)
    
    # Relationships
    sale_items = db.relationship('SaleItem', backref='sale', lazy=True, cascade='all, delete-orphan')
    
    def calculate_totals(self):
        """Calculate total cost and remaining payment"""
        self.total_cost = sum(item.subtotal for item in self.sale_items)
        self.rest_to_pay = self.total_cost - self.paid_now
        self.is_paid = self.rest_to_pay <= 0
    
    def to_dict(self):
        return {
            'id': self.id,
            'buyer_name': self.buyer_name,
            'sale_date': self.sale_date.isoformat() if self.sale_date else None,
            'total_cost': self.total_cost,
            'paid_now': self.paid_now,
            'rest_to_pay': self.rest_to_pay,
            'is_paid': self.is_paid,
            'items': [item.to_dict() for item in self.sale_items]
        }
    
    def __repr__(self):
        return f'<Sale {self.id}: {self.buyer_name} - {self.total_cost}>'


class SaleItem(db.Model):
    __tablename__ = 'sale_items'
    
    id = db.Column(db.Integer, primary_key=True)
    sale_id = db.Column(db.Integer, db.ForeignKey('sales.id'), nullable=False)
    product_ref = db.Column(db.String(50), db.ForeignKey('products.ref'), nullable=False)
    quantity_sold = db.Column(db.Integer, nullable=False)
    unit_price = db.Column(db.Float, nullable=False)  # Price at time of sale
    subtotal = db.Column(db.Float, nullable=False)
    
    def __init__(self, **kwargs):
        super(SaleItem, self).__init__(**kwargs)
        if self.quantity_sold and self.unit_price:
            self.subtotal = self.quantity_sold * self.unit_price
    
    def to_dict(self):
        return {
            'id': self.id,
            'product_ref': self.product_ref,
            'quantity_sold': self.quantity_sold,
            'unit_price': self.unit_price,
            'subtotal': self.subtotal,
            'product': self.product.to_dict() if self.product else None
        }
    
    def __repr__(self):
        return f'<SaleItem {self.id}: {self.product_ref} x{self.quantity_sold}>'


class StockMovement(db.Model):
    __tablename__ = 'stock_movements'
    
    id = db.Column(db.Integer, primary_key=True)
    product_ref = db.Column(db.String(50), db.ForeignKey('products.ref'), nullable=False)
    movement_type = db.Column(db.String(20), nullable=False)  # 'IN', 'OUT', 'ADJUSTMENT'
    quantity = db.Column(db.Integer, nullable=False)  # Positive for IN, negative for OUT
    reason = db.Column(db.String(200))  # Why the stock changed
    movement_date = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'product_ref': self.product_ref,
            'movement_type': self.movement_type,
            'quantity': self.quantity,
            'reason': self.reason,
            'movement_date': self.movement_date.isoformat() if self.movement_date else None,
            'product': self.product.to_dict() if self.product else None
        }
    
    def __repr__(self):
        return f'<StockMovement {self.id}: {self.product_ref} {self.movement_type} {self.quantity}>'