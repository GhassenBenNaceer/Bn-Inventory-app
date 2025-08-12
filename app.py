from app import create_app, db
from app.models import Product, Sale, SaleItem, StockMovement

# Create Flask application
app = create_app()

# Create application context for CLI commands
@app.shell_context_processor
def make_shell_context():
    return {
        'db': db,
        'Product': Product,
        'Sale': Sale, 
        'SaleItem': SaleItem,
        'StockMovement': StockMovement
    }

# Create database tables
@app.before_request
def create_tables():
    db.create_all()

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, host='0.0.0.0', port=5000)