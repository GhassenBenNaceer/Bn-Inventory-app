// Products module
let filteredProducts = [];

// Load products from API
async function loadProducts() {
    try {
        console.log('Loading products...');
        const products = await enhancedAPI.getProductsWithCache();
        AppState.products = products || [];
        filteredProducts = [...AppState.products];
        renderProducts();
        console.log(`Loaded ${AppState.products.length} products`);
    } catch (error) {
        console.error('Error loading products:', error);
        showToast(error.message || 'Failed to load products', 'error');
        
        // Show empty state if no cached data
        if (AppState.products.length === 0) {
            showProductsEmptyState();
        }
    }
}

// Render products list
function renderProducts() {
    const productsList = document.getElementById('products-list');
    const emptyState = document.getElementById('products-empty');
    
    if (!productsList) return;
    
    if (filteredProducts.length === 0) {
        productsList.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    productsList.style.display = 'block';
    emptyState.style.display = 'none';
    
    productsList.innerHTML = filteredProducts.map(product => createProductCard(product)).join('');
    
    // Add event listeners to product cards
    addProductCardListeners();
}

// Create product card HTML
function createProductCard(product) {
    const stockClass = getStockClass(product.quantity);
    const stockText = getStockText(product.quantity);
    
    return `
        <div class="product-card" data-ref="${product.ref}">
            <div class="product-header">
                <div>
                    <div class="product-ref">${product.ref}</div>
                    <div class="product-brand">${product.brand}</div>
                </div>
                <button class="nav-btn" onclick="showProductActions('${product.ref}')" title="More actions">
                    <i class="fas fa-ellipsis-v"></i>
                </button>
            </div>
            
            <div class="product-details">
                <span><i class="fas fa-palette"></i> ${product.color || 'N/A'}</span>
                <span><i class="fas fa-user"></i> ${product.category}</span>
            </div>
            
            <div class="product-pricing">
                <div class="price-info">
                    <span class="price-buy">Prix d'achat: ${formatCurrency(product.price_buy)}</span>
                    <span class="price-sale">Prix de vente: ${formatCurrency(product.price_sale)}</span>
                </div>
                <div class="stock-info ${stockClass}">
                    <i class="fas fa-box"></i>
                    <span>${stockText}</span>
                </div>
            </div>
        </div>
    `;
}

// Get stock CSS class based on quantity
function getStockClass(quantity) {
    if (quantity === 0) return 'stock-out';
    if (quantity <= 5) return 'stock-low';
    return 'stock-normal';
}

// Get stock text based on quantity
function getStockText(quantity) {
    if (quantity === 0) return 'Out of Stock';
    if (quantity <= 5) return `Low Stock (${quantity})`;
    return `${quantity} in stock`;
}

// Add event listeners to product cards
function addProductCardListeners() {
    const productCards = document.querySelectorAll('.product-card');
    
    productCards.forEach(card => {
        card.addEventListener('click', function(e) {
            // Ignore clicks on action buttons
            if (e.target.closest('button')) return;
            
            const ref = this.dataset.ref;
            showProductDetails(ref);
        });
    });
}

// Show product details
function showProductDetails(ref) {
    const product = AppState.products.find(p => p.ref === ref);
    if (!product) return;
    
    // Create product details modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Product Details</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div style="padding: 20px;">
                <div style="margin-bottom: 16px;">
                    <strong>Reference:</strong> ${product.ref}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Brand:</strong> ${product.brand}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Color:</strong> ${product.color || 'N/A'}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Category:</strong> ${product.category}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Buy Price:</strong> ${formatCurrency(product.price_buy)}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Sale Price:</strong> ${formatCurrency(product.price_sale)}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Stock:</strong> <span class="${getStockClass(product.quantity)}">${product.quantity}</span>
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Created:</strong> ${formatDateShort(product.created_at)}
                </div>
                <div style="display: flex; gap: 12px; margin-top: 24px;">
                    <button class="btn-secondary" onclick="editProduct('${product.ref}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn-secondary" onclick="generateQRCode('${product.ref}')">
                        <i class="fas fa-qrcode"></i> QR Code
                    </button>
                    <button class="btn-secondary" style="background: #dc3545; color: white; border-color: #dc3545;" onclick="deleteProduct('${product.ref}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// Show product actions menu
function showProductActions(ref) {
    // Simple actions for now - could be expanded to a proper action sheet
    const product = AppState.products.find(p => p.ref === ref);
    if (!product) return;
    
    showProductDetails(ref);
}

// Filter products based on search query
function filterProducts(query) {
    if (!query || query.trim() === '') {
        filteredProducts = [...AppState.products];
    } else {
        const searchTerm = query.toLowerCase().trim();
        filteredProducts = AppState.products.filter(product => 
            product.ref.toLowerCase().includes(searchTerm) ||
            product.brand.toLowerCase().includes(searchTerm) ||
            product.color?.toLowerCase().includes(searchTerm) ||
            product.category.toLowerCase().includes(searchTerm)
        );
    }
    renderProducts();
}

// Show products empty state
function showProductsEmptyState() {
    const productsList = document.getElementById('products-list');
    const emptyState = document.getElementById('products-empty');
    
    if (productsList) productsList.style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
}

// Handle add product form submission
async function handleAddProduct(e) {
    e.preventDefault();
    
    try {
        // Get form data
        const formData = {
            ref: validateRequired(document.getElementById('product-ref').value, 'Product Reference'),
            brand: validateRequired(document.getElementById('product-brand').value, 'Brand'),
            color: document.getElementById('product-color').value,
            category: document.getElementById('product-category').value,
            price_buy: validateNumber(document.getElementById('product-price-buy').value, 'Buy Price'),
            price_sale: validateNumber(document.getElementById('product-price-sale').value, 'Sale Price'),
            quantity: validateInteger(document.getElementById('product-quantity').value || '0', 'Quantity')
        };
        
        // Validate business rules
        if (formData.price_sale <= formData.price_buy) {
            throw new Error('Sale price must be higher than buy price');
        }
        
        showLoading('Creating product...');
        
        // Send to API
        await api.createProduct(formData);
        
        hideLoading();
        closeModal('add-product-modal');
        showToast('Product created successfully!', 'success');
        
        // Refresh products list
        await loadProducts();
        
    } catch (error) {
        hideLoading();
        console.error('Error creating product:', error);
        showToast(error.message || 'Failed to create product', 'error');
    }
}

// Edit product
async function editProduct(ref) {
    const product = AppState.products.find(p => p.ref === ref);
    if (!product) return;
    
    // Create edit form modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Edit Product</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <form id="edit-product-form" class="form">
                <div class="form-group">
                    <label>Product Reference</label>
                    <input type="text" id="edit-product-ref" value="${product.ref}" readonly style="background: #f5f5f5;">
                </div>
                
                <div class="form-group">
                    <label>Brand *</label>
                    <input type="text" id="edit-product-brand" value="${product.brand}" required>
                </div>
                
                <div class="form-group">
                    <label>Color</label>
                    <select id="edit-product-color">
                        <option value="">Select Color</option>
                        <option value="argent" ${product.color === 'argent' ? 'selected' : ''}>Argent</option>
                        <option value="rose" ${product.color === 'rose' ? 'selected' : ''}>Rose</option>
                        <option value="gold" ${product.color === 'gold' ? 'selected' : ''}>Gold</option>
                        <option value="noir" ${product.color === 'noir' ? 'selected' : ''}>Noir</option>
                        <option value="blanc" ${product.color === 'blanc' ? 'selected' : ''}>Blanc</option>
                        <option value="bleu" ${product.color === 'bleu' ? 'selected' : ''}>Bleu</option>
                        <option value="rouge" ${product.color === 'rouge' ? 'selected' : ''}>Rouge</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Category</label>
                    <select id="edit-product-category">
                        <option value="homme" ${product.category === 'homme' ? 'selected' : ''}>Homme</option>
                        <option value="femme" ${product.category === 'femme' ? 'selected' : ''}>Femme</option>
                    </select>
                </div>
                
                <div class="form-row">
                    <div class="form-group">
                        <label>Buy Price *</label>
                        <input type="number" id="edit-product-price-buy" value="${product.price_buy}" required step="0.01">
                    </div>
                    <div class="form-group">
                        <label>Sale Price *</label>
                        <input type="number" id="edit-product-price-sale" value="${product.price_sale}" required step="0.01">
                    </div>
                </div>
                
                <div class="form-group">
                    <label>Quantity</label>
                    <input type="number" id="edit-product-quantity" value="${product.quantity}" min="0">
                </div>
                
                <div class="form-actions">
                    <button type="button" class="btn-secondary" onclick="this.closest('.modal').remove()">
                        Cancel
                    </button>
                    <button type="submit" class="btn-primary">
                        <i class="fas fa-save"></i> Update Product
                    </button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Handle form submission
    const form = modal.querySelector('#edit-product-form');
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        try {
            const formData = {
                brand: validateRequired(document.getElementById('edit-product-brand').value, 'Brand'),
                color: document.getElementById('edit-product-color').value,
                category: document.getElementById('edit-product-category').value,
                price_buy: validateNumber(document.getElementById('edit-product-price-buy').value, 'Buy Price'),
                price_sale: validateNumber(document.getElementById('edit-product-price-sale').value, 'Sale Price'),
                quantity: validateInteger(document.getElementById('edit-product-quantity').value || '0', 'Quantity')
            };
            
            if (formData.price_sale <= formData.price_buy) {
                throw new Error('Sale price must be higher than buy price');
            }
            
            showLoading('Updating product...');
            
            await api.updateProduct(ref, formData);
            
            hideLoading();
            modal.remove();
            showToast('Product updated successfully!', 'success');
            
            // Refresh products list
            await loadProducts();
            
        } catch (error) {
            hideLoading();
            console.error('Error updating product:', error);
            showToast(error.message || 'Failed to update product', 'error');
        }
    });
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// Delete product
async function deleteProduct(ref) {
    const product = AppState.products.find(p => p.ref === ref);
    if (!product) return;
    
    // Confirmation dialog
    const confirmed = confirm(`Are you sure you want to delete product "${product.ref}"?\n\nThis action cannot be undone.`);
    if (!confirmed) return;
    
    try {
        showLoading('Deleting product...');
        
        await api.deleteProduct(ref);
        
        hideLoading();
        showToast('Product deleted successfully!', 'success');
        
        // Close any open modals
        document.querySelectorAll('.modal').forEach(modal => modal.remove());
        
        // Refresh products list
        await loadProducts();
        
    } catch (error) {
        hideLoading();
        console.error('Error deleting product:', error);
        showToast(error.message || 'Failed to delete product', 'error');
    }
}

// Generate QR Code
async function generateQRCode(ref) {
    try {
        showLoading('Generating QR code...');
        
        const response = await api.generateProductQR(ref);
        
        hideLoading();
        
        // Create QR code modal
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2>QR Code - ${ref}</h2>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div style="padding: 20px; text-align: center;">
                    <img src="${response.qr_code}" alt="QR Code" style="max-width: 100%; height: auto; margin-bottom: 16px;">
                    <p style="color: #666; margin-bottom: 16px;">Scan this QR code to view product details</p>
                    <button class="btn-primary" onclick="downloadQRCode('${response.qr_code}', '${ref}')">
                        <i class="fas fa-download"></i> Download QR Code
                    </button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Close modal when clicking outside
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.remove();
            }
        });
        
    } catch (error) {
        hideLoading();
        console.error('Error generating QR code:', error);
        showToast(error.message || 'Failed to generate QR code', 'error');
    }
}

// Download QR Code
function downloadQRCode(dataUrl, ref) {
    const link = document.createElement('a');
    link.download = `qr-code-${ref}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('QR code downloaded!', 'success');
}

// Export functions for global access
window.loadProducts = loadProducts;
window.handleAddProduct = handleAddProduct;
window.showProductActions = showProductActions;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.generateQRCode = generateQRCode;
window.downloadQRCode = downloadQRCode;
window.filterProducts = filterProducts;

console.log('📦 Products.js loaded successfully');