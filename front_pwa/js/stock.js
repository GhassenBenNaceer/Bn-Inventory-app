// Stock module
let currentStockFilter = 'all';

// Load stock from API
async function loadStock() {
    try {
        console.log('Loading stock...');
        const stock = await enhancedAPI.getStockWithCache();
        AppState.stock = stock || [];
        renderStock();
        console.log(`Loaded ${AppState.stock.length} stock items`);
    } catch (error) {
        console.error('Error loading stock:', error);
        showToast(error.message || 'Échec du chargement du stock', 'error');
        
        // Show empty state if no cached data
        if (AppState.stock.length === 0) {
            showStockEmptyState();
        }
    }
}

// Render stock list
function renderStock() {
    const stockList = document.getElementById('stock-list');
    
    if (!stockList) return;
    
    let filteredStock = filterStockByType(AppState.stock, currentStockFilter);
    
    if (filteredStock.length === 0) {
        stockList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-boxes"></i>
                <h3>Aucun article trouvé</h3>
                <p>Aucun article ne correspond au filtre actuel</p>
            </div>
        `;
        return;
    }
    
    stockList.innerHTML = filteredStock.map(item => createStockCard(item)).join('');
    
    // Add event listeners to stock cards
    addStockCardListeners();
}

// Filter stock by type
function filterStockByType(stock, filter) {
    switch (filter) {
        case 'low':
            return stock.filter(item => item.quantity > 0 && item.quantity <= 5);
        case 'out':
            return stock.filter(item => item.quantity === 0);
        default:
            return stock;
    }
}

// Create stock card HTML
function createStockCard(item) {
    const stockClass = getStockClass(item.quantity);
    const stockText = getStockText(item.quantity);
    const totalValue = item.total_value || (item.quantity * (item.price_sale || 0));
    
    return `
        <div class="product-card stock-card" data-ref="${item.product_ref}">
            <div class="product-header">
                <div>
                    <div class="product-ref">${item.product_ref}</div>
                    <div class="product-brand">${item.brand}</div>
                </div>
                <button class="nav-btn" onclick="showStockActions('${item.product_ref}')" title="Actions du stock">
                    <i class="fas fa-cog"></i>
                </button>
            </div>
            
            <div class="product-details">
                <span><i class="fas fa-palette"></i> ${item.color || 'N/A'}</span>
                <span><i class="fas fa-user"></i> ${item.category}</span>
            </div>
            
            <div class="stock-metrics">
                <div class="metric">
                    <span class="metric-label">Stock Actuel</span>
                    <span class="metric-value ${stockClass}">${item.quantity}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Valeur Unitaire</span>
                    <span class="metric-value">${formatCurrency(item.price_sale || 0)}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Valeur Totale</span>
                    <span class="metric-value">${formatCurrency(totalValue)}</span>
                </div>
            </div>
            
            <div class="stock-status">
                <div class="status-indicator ${stockClass}">
                    <i class="fas fa-circle"></i>
                    <span>${stockText}</span>
                </div>
            </div>
        </div>
    `;
}

// Add event listeners to stock cards
function addStockCardListeners() {
    const stockCards = document.querySelectorAll('.stock-card');
    
    stockCards.forEach(card => {
        card.addEventListener('click', function(e) {
            // Ignore clicks on action buttons
            if (e.target.closest('button')) return;
            
            const ref = this.dataset.ref;
            showStockDetails(ref);
        });
    });
}

// Show stock details
function showStockDetails(ref) {
    const stockItem = AppState.stock.find(item => item.product_ref === ref);
    if (!stockItem) return;
    
    // Create stock details modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Détails du Stock - ${ref}</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div style="padding: 20px;">
                <div class="stock-overview">
                    <div class="overview-item">
                        <span class="overview-label">Produit:</span>
                        <span class="overview-value">${stockItem.brand} - ${stockItem.color || 'N/A'}</span>
                    </div>
                    <div class="overview-item">
                        <span class="overview-label">Catégorie:</span>
                        <span class="overview-value">${stockItem.category}</span>
                    </div>
                    <div class="overview-item">
                        <span class="overview-label">Stock Actuel:</span>
                        <span class="overview-value ${getStockClass(stockItem.quantity)}">${stockItem.quantity}</span>
                    </div>
                    <div class="overview-item">
                        <span class="overview-label">Prix Unitaire:</span>
                        <span class="overview-value">${formatCurrency(stockItem.price_sale || 0)}</span>
                    </div>
                    <div class="overview-item">
                        <span class="overview-label">Valeur Totale:</span>
                        <span class="overview-value">${formatCurrency(stockItem.total_value || 0)}</span>
                    </div>
                </div>
                
                <div style="margin-top: 24px;">
                    <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                        <button class="btn-primary" onclick="adjustStock('${ref}', 'add')">
                            <i class="fas fa-plus"></i> Ajouter Stock
                        </button>
                        <button class="btn-secondary" onclick="adjustStock('${ref}', 'remove')">
                            <i class="fas fa-minus"></i> Retirer Stock
                        </button>
                        <button class="btn-secondary" onclick="viewStockHistory('${ref}')">
                            <i class="fas fa-history"></i> Voir l'Historique
                        </button>
                    </div>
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

// Show stock actions
function showStockActions(ref) {
    showStockDetails(ref);
}

// Filter stock
function filterStock(filter) {
    currentStockFilter = filter;
    renderStock();
}

// Show stock empty state
function showStockEmptyState() {
    const stockList = document.getElementById('stock-list');
    
    if (stockList) {
        stockList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-boxes"></i>
                <h3>Aucune Donnée de Stock</h3>
                <p>Les informations de stock apparaîtront ici une fois que vous aurez ajouté des produits</p>
            </div>
        `;
    }
}

// Adjust stock levels
function adjustStock(ref, action) {
    const stockItem = AppState.stock.find(item => item.product_ref === ref);
    if (!stockItem) return;
    
    const actionText = action === 'add' ? 'Ajouter' : 'Retirer';
    const maxValue = action === 'remove' ? stockItem.quantity : 9999;
    
    // Create stock adjustment modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>${actionText} Stock - ${ref}</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <form id="adjust-stock-form" class="form">
                <div style="padding: 0 20px 20px;">
                    <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                            <span>Produit:</span>
                            <span><strong>${stockItem.brand}</strong></span>
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span>Stock Actuel:</span>
                            <span><strong>${stockItem.quantity}</strong></span>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label>Quantité à ${actionText} *</label>
                        <input type="number" 
                               id="adjust-quantity" 
                               min="1" 
                               max="${maxValue}" 
                               required 
                               placeholder="Entrer la quantité">
                    </div>
                    
                    <div class="form-group">
                        <label>Raison</label>
                        <input type="text" 
                               id="adjust-reason" 
                               placeholder="ex: Livraison reçue, Marchandises endommagées, etc.">
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn-secondary" onclick="this.closest('.modal').remove()">
                            Annuler
                        </button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-${action === 'add' ? 'plus' : 'minus'}"></i> ${actionText} Stock
                        </button>
                    </div>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Handle form submission
    const form = modal.querySelector('#adjust-stock-form');
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        try {
            const quantity = validateInteger(document.getElementById('adjust-quantity').value, 'Quantité', 1);
            const reason = document.getElementById('adjust-reason').value || `${actionText} stock manuellement`;
            
            if (action === 'remove' && quantity > stockItem.quantity) {
                throw new Error('Impossible de retirer plus de stock que disponible');
            }
            
            const adjustmentQuantity = action === 'add' ? quantity : -quantity;
            const newQuantity = stockItem.quantity + adjustmentQuantity;
            
            showLoading(`${actionText} du stock...`);
            
            // Update product via API
            await api.updateProduct(ref, { quantity: newQuantity });
            
            hideLoading();
            modal.remove();
            
            // Close any other open modals
            document.querySelectorAll('.modal').forEach(m => m.remove());
            
            showToast(`Stock ${action === 'add' ? 'ajouté' : 'retiré'} avec succès !`, 'success');
            
            // Refresh stock and products
            await Promise.all([
                loadStock(),
                loadProducts()
            ]);
            
        } catch (error) {
            hideLoading();
            console.error('Error adjusting stock:', error);
            showToast(error.message || 'Échec de l\'ajustement du stock', 'error');
        }
    });
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// View stock history
async function viewStockHistory(ref) {
    try {
        showLoading('Chargement de l\'historique du stock...');
        
        // Get stock movements from API
        const movements = await api.getStockMovements();
        const productMovements = movements.filter(movement => movement.product_ref === ref);
        
        hideLoading();
        
        // Create history modal
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Historique du Stock - ${ref}</h2>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div style="padding: 20px;">
                    ${productMovements.length === 0 ? `
                        <div class="empty-state">
                            <i class="fas fa-history"></i>
                            <h3>Aucun Historique</h3>
                            <p>Aucun mouvement de stock enregistré pour ce produit</p>
                        </div>
                    ` : `
                        <div class="stock-history">
                            ${productMovements.map(movement => `
                                <div class="history-item">
                                    <div class="history-header">
                                        <span class="movement-type ${movement.movement_type.toLowerCase()}">
                                            ${movement.movement_type}
                                        </span>
                                        <span class="movement-date">${formatDate(movement.movement_date)}</span>
                                    </div>
                                    <div class="movement-details">
                                        <span class="movement-quantity ${movement.quantity > 0 ? 'positive' : 'negative'}">
                                            ${movement.quantity > 0 ? '+' : ''}${movement.quantity}
                                        </span>
                                        <span class="movement-reason">${movement.reason || 'Aucune raison fournie'}</span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `}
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
        console.error('Error loading stock history:', error);
        showToast(error.message || 'Échec du chargement de l\'historique du stock', 'error');
    }
}

// Export functions for global access
window.loadStock = loadStock;
window.filterStock = filterStock;
window.showStockActions = showStockActions;
window.adjustStock = adjustStock;
window.viewStockHistory = viewStockHistory;

console.log('📦 Stock.js loaded successfully');