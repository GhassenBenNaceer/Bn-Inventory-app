// Sales module
let saleItems = [];

// Load sales from API
async function loadSales() {
    try {
        console.log('Loading sales...');
        const sales = await enhancedAPI.getSalesWithCache();
        AppState.sales = sales || [];
        renderSales();
        console.log(`Loaded ${AppState.sales.length} sales`);
    } catch (error) {
        console.error('Error loading sales:', error);
        showToast(error.message || 'Échec du chargement des ventes', 'error');
        
        // Show empty state if no cached data
        if (AppState.sales.length === 0) {
            showSalesEmptyState();
        }
    }
}

// Render sales list
function renderSales() {
    const salesList = document.getElementById('sales-list');
    const emptyState = document.getElementById('sales-empty');
    
    if (!salesList) return;
    
    if (AppState.sales.length === 0) {
        salesList.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    salesList.style.display = 'block';
    emptyState.style.display = 'none';
    
    salesList.innerHTML = AppState.sales.map(sale => createSaleCard(sale)).join('');
    
    // Add event listeners to sale cards
    addSaleCardListeners();
}

// Create sale card HTML
function createSaleCard(sale) {
    const statusClass = sale.is_paid ? 'status-paid' : 'status-pending';
    const statusText = sale.is_paid ? 'Payé' : 'En attente';
    
    return `
        <div class="sale-card" data-id="${sale.id}">
            <div class="sale-header">
                <div class="sale-id">Vente #${sale.id}</div>
                <div style="display:flex; align-items:center; gap:8px;">
                    <button class="nav-btn" title="Modifier" onclick="event.stopPropagation(); openEditSale(${sale.id});"><i class="fas fa-edit"></i></button>
                    <button class="nav-btn" title="Supprimer" onclick="event.stopPropagation(); confirmDeleteSale(${sale.id});"><i class="fas fa-trash"></i></button>
                    <span class="payment-status ${statusClass}">${statusText}</span>
                </div>
            </div>
            
            <div class="buyer-name">${sale.buyer_name}</div>
            <div class="sale-date">${formatDate(sale.sale_date)}</div>
            
            <div class="sale-items">
                ${sale.items?.map(item => `
                    <div class="sale-item">
                        • ${item.product?.brand || 'Inconnu'} (${item.product_ref}) x${item.quantity_sold}
                    </div>
                `).join('') || ''}
            </div>
            
            <div class="sale-total">
                <div>
                    <div>Total: ${formatCurrency(sale.total_cost)}</div>
                    <div style="font-size: 14px; color: #666;">
                        Payé: ${formatCurrency(sale.paid_now)}
                        ${sale.rest_to_pay > 0 ? ` | Restant: ${formatCurrency(sale.rest_to_pay)}` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Add event listeners to sale cards
function addSaleCardListeners() {
    const saleCards = document.querySelectorAll('.sale-card');
    
    saleCards.forEach(card => {
        card.addEventListener('click', function() {
            const id = parseInt(this.dataset.id);
            showSaleDetails(id);
        });
    });
}

// Show sale details
function showSaleDetails(id) {
    const sale = AppState.sales.find(s => s.id === id);
    if (!sale) return;
    
    // Create sale details modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Détails de la Vente #${sale.id}</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div style="padding: 20px;">
                <div style="margin-bottom: 16px;">
                    <strong>Acheteur:</strong> ${sale.buyer_name}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Date:</strong> ${formatDate(sale.sale_date)}
                </div>
                <div style="margin-bottom: 16px;">
                    <strong>Statut:</strong> 
                    <span class="payment-status ${sale.is_paid ? 'status-paid' : 'status-pending'}">
                        ${sale.is_paid ? 'Payé' : 'En attente'}
                    </span>
                </div>
                
                <div style="margin-bottom: 16px;">
                    <strong>Articles:</strong>
                    <div style="margin-top: 8px;">
                        ${sale.items?.map(item => `
                            <div style="padding: 8px; background: #f8f9fa; border-radius: 6px; margin-bottom: 8px;">
                                <div><strong>${item.product?.brand || 'Produit Inconnu'}</strong></div>
                                <div style="font-size: 14px; color: #666;">
                                    Réf: ${item.product_ref} | Qté: ${item.quantity_sold} | 
                                    Prix unitaire: ${formatCurrency(item.unit_price)} | 
                                    Sous-total: ${formatCurrency(item.subtotal)}
                                </div>
                            </div>
                        `).join('') || '<div style="color: #666;">Aucun article trouvé</div>'}
                    </div>
                </div>
                
                <div style="border-top: 1px solid #eee; padding-top: 16px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span><strong>Montant total:</strong></span>
                        <span><strong>${formatCurrency(sale.total_cost)}</strong></span>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                        <span>Montant payé:</span>
                        <span>${formatCurrency(sale.paid_now)}</span>
                    </div>
                    ${sale.rest_to_pay > 0 ? `
                        <div style="display: flex; justify-content: space-between; color: #dc3545;">
                            <span><strong>Restant:</strong></span>
                            <span><strong>${formatCurrency(sale.rest_to_pay)}</strong></span>
                        </div>
                    ` : ''}
                </div>
                
                <div style="margin-top: 20px; display:flex; gap:8px; flex-wrap:wrap;">
                    ${sale.rest_to_pay > 0 ? `
                        <button class="btn-primary" onclick="processPayment(${sale.id})">
                            <i class=\"fas fa-credit-card\"></i> Traiter le Paiement
                        </button>
                    ` : ''}
                    <button class="btn-secondary" onclick="openEditSale(${sale.id})">
                        <i class="fas fa-edit"></i> Modifier la Vente
                    </button>
                    <button class="btn-secondary" style="background:#dc3545;color:#fff;border-color:#dc3545;" onclick="confirmDeleteSale(${sale.id})">
                        <i class="fas fa-trash"></i> Supprimer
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

// Open edit sale dialog (simple: edit paid_now and items quantities)
async function openEditSale(saleId) {
    const sale = AppState.sales.find(s => s.id === saleId);
    if (!sale) return;

    // Build editable items (quantities)
    const itemsHtml = sale.items.map(item => `
        <div class="sale-item-row">
            <div style="flex:2; opacity:.8;">${item.product?.brand || item.product_ref} (${item.product_ref})</div>
            <div style="flex:1;">
                <input type="number" min="1" value="${item.quantity_sold}" id="edit-qty-${item.id}" />
            </div>
        </div>
    `).join('');

    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h2>Modifier la Vente #${sale.id}</h2>
          <button class="close-btn" onclick="this.closest('.modal').remove()"><i class="fas fa-times"></i></button>
        </div>
        <form id="edit-sale-form" class="form">
          <div style="padding: 0 20px 20px;">
            <div class="form-group">
              <label>Nom de l'acheteur</label>
              <input type="text" id="edit-buyer-name" value="${sale.buyer_name}" />
            </div>
            <div class="form-group">
              <label>Payé maintenant</label>
              <input type="number" step="0.01" id="edit-paid-now" value="${sale.paid_now}" />
            </div>
            <div class="form-group">
              <label>Articles (quantités)</label>
              ${itemsHtml || '<div style="color:#666">Aucun article</div>'}
            </div>
            <div class="form-actions">
              <button type="button" class="btn-secondary" onclick="this.closest('.modal').remove()">Annuler</button>
              <button type="submit" class="btn-primary"><i class="fas fa-save"></i> Enregistrer les modifications</button>
            </div>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(modal);

    const form = modal.querySelector('#edit-sale-form');
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        try {
            const buyerName = document.getElementById('edit-buyer-name').value;
            const paidNow = parseFloat(document.getElementById('edit-paid-now').value || '0');
            const items = sale.items.map(item => ({
                product_ref: item.product_ref,
                quantity: parseInt(document.getElementById(`edit-qty-${item.id}`).value || '1')
            }));

            showLoading('Mise à jour de la vente...');
            await api.updateSale(sale.id, {
                buyer_name: buyerName,
                paid_now: paidNow,
                items
            });
            hideLoading();
            modal.remove();
            showToast('Vente mise à jour avec succès', 'success');
            await Promise.all([loadSales(), loadProducts()]);
        } catch (error) {
            hideLoading();
            showToast(error.message || 'Échec de la mise à jour de la vente', 'error');
        }
    });

    modal.addEventListener('click', function(e) { if (e.target === modal) modal.remove(); });
}

// Confirm and delete sale
async function confirmDeleteSale(saleId) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette vente ? Cela restaurera les quantités en stock.')) return;
    try {
        showLoading('Suppression de la vente...');
        await api.deleteSale(saleId);
        hideLoading();
        showToast('Vente supprimée', 'success');
        document.querySelectorAll('.modal').forEach(m => m.remove());
        await Promise.all([loadSales(), loadProducts()]);
    } catch (error) {
        hideLoading();
        showToast(error.message || 'Échec de la suppression de la vente', 'error');
    }
}

// Show sales empty state
function showSalesEmptyState() {
    const salesList = document.getElementById('sales-list');
    const emptyState = document.getElementById('sales-empty');
    
    if (salesList) salesList.style.display = 'none';
    if (emptyState) emptyState.style.display = 'block';
}

// Initialize sale creation form
function initializeSaleForm() {
    saleItems = [];
    updateSaleTotal();
    renderSaleItems();
}

// Add sale item to form
function addSaleItem() {
    if (AppState.products.length === 0) {
        showToast('Veuillez d\'abord ajouter des produits', 'warning');
        return;
    }
    
    const newItem = {
        id: Date.now(),
        product_ref: '',
        quantity: 1,
        product: null
    };
    
    saleItems.push(newItem);
    renderSaleItems();
}

// Remove sale item
function removeSaleItem(itemId) {
    saleItems = saleItems.filter(item => item.id !== itemId);
    renderSaleItems();
    updateSaleTotal();
}

// Render sale items in form
function renderSaleItems() {
    const container = document.getElementById('sale-items');
    if (!container) return;
    
    if (saleItems.length === 0) {
        container.innerHTML = '<p style="color: #666; text-align: center; padding: 20px;">Aucun article ajouté pour le moment</p>';
        return;
    }
    
    container.innerHTML = saleItems.map(item => `
        <div class="sale-item-row">
            <div style="flex: 2;">
                <select onchange="updateSaleItem(${item.id}, 'product_ref', this.value)" required>
                    <option value="">Sélectionner un produit</option>
                    ${AppState.products.map(product => `
                        <option value="${product.ref}" ${item.product_ref === product.ref ? 'selected' : ''}>
                            ${product.brand} - ${product.ref} (Stock: ${product.quantity})
                        </option>
                    `).join('')}
                </select>
            </div>
            <div style="flex: 1;">
                <input type="number" 
                       min="1" 
                       max="${item.product ? item.product.quantity : 999}" 
                       value="${item.quantity}" 
                       onchange="updateSaleItem(${item.id}, 'quantity', parseInt(this.value))"
                       placeholder="Qté" 
                       required>
            </div>
            <button type="button" onclick="removeSaleItem(${item.id})">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');
}

// Update sale item
function updateSaleItem(itemId, field, value) {
    const item = saleItems.find(i => i.id === itemId);
    if (!item) return;
    
    item[field] = value;
    
    // Update product reference
    if (field === 'product_ref') {
        item.product = AppState.products.find(p => p.ref === value);
        // Reset quantity if product changed
        item.quantity = 1;
        renderSaleItems();
    }
    
    updateSaleTotal();
}

// Update sale total
function updateSaleTotal() {
    let total = 0;
    
    saleItems.forEach(item => {
        if (item.product && item.quantity > 0) {
            total += item.product.price_sale * item.quantity;
        }
    });
    
    const totalElement = document.getElementById('sale-total');
    if (totalElement) {
        totalElement.textContent = formatCurrency(total);
    }
}

// Handle create sale form submission
async function handleCreateSale(e) {
    e.preventDefault();
    
    try {
        // Validate form data
        const buyerName = validateRequired(document.getElementById('buyer-name').value, 'Nom de l\'acheteur');
        const paidNow = parseFloat(document.getElementById('paid-now').value) || 0;
        
        if (saleItems.length === 0) {
            throw new Error('Veuillez ajouter au moins un article à la vente');
        }
        
        // Validate all items have products and quantities
        const validItems = [];
        for (const item of saleItems) {
            if (!item.product_ref) {
                throw new Error('Veuillez sélectionner un produit pour tous les articles');
            }
            
            if (!item.quantity || item.quantity <= 0) {
                throw new Error('Veuillez entrer une quantité valide pour tous les articles');
            }
            
            const product = AppState.products.find(p => p.ref === item.product_ref);
            if (!product) {
                throw new Error(`Produit ${item.product_ref} non trouvé`);
            }
            
            if (item.quantity > product.quantity) {
                throw new Error(`Stock insuffisant pour ${product.brand} (${product.ref}). Disponible: ${product.quantity}`);
            }
            
            validItems.push({
                product_ref: item.product_ref,
                quantity: item.quantity
            });
        }
        
        const saleData = {
            buyer_name: buyerName,
            paid_now: paidNow,
            items: validItems
        };
        
        showLoading('Création de la vente...');
        
        // Send to API
        await api.createSale(saleData);
        
        hideLoading();
        closeModal('create-sale-modal');
        showToast('Vente créée avec succès !', 'success');
        
        // Reset form
        initializeSaleForm();
        
        // Refresh sales list and products (for stock updates)
        await Promise.all([
            loadSales(),
            loadProducts()
        ]);
        
    } catch (error) {
        hideLoading();
        console.error('Error creating sale:', error);
        showToast(error.message || 'Échec de la création de la vente', 'error');
    }
}

// Process payment for existing sale
async function processPayment(saleId) {
    const sale = AppState.sales.find(s => s.id === saleId);
    if (!sale || sale.is_paid) return;
    
    const remainingAmount = sale.rest_to_pay;
    
    // Create payment modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.display = 'flex';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2>Traiter le Paiement</h2>
                <button class="close-btn" onclick="this.closest('.modal').remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <form id="payment-form" class="form">
                <div style="padding: 0 20px 20px;">
                    <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                            <span>Vente #${sale.id}</span>
                            <span>Acheteur: ${sale.buyer_name}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                            <span>Montant total:</span>
                            <span><strong>${formatCurrency(sale.total_cost)}</strong></span>
                        </div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                            <span>Déjà payé:</span>
                            <span>${formatCurrency(sale.paid_now)}</span>
                        </div>
                        <div style="display: flex; justify-content: space-between; color: #dc3545;">
                            <span><strong>Restant:</strong></span>
                            <span><strong>${formatCurrency(remainingAmount)}</strong></span>
                        </div>
                    </div>
                    
                    <div class="form-group">
                        <label>Montant à payer *</label>
                        <input type="number" 
                               id="payment-amount" 
                               value="${remainingAmount}" 
                               max="${remainingAmount}" 
                               min="0.01" 
                               step="0.01" 
                               required>
                    </div>
                    
                    <div class="form-actions">
                        <button type="button" class="btn-secondary" onclick="this.closest('.modal').remove()">
                            Annuler
                        </button>
                        <button type="submit" class="btn-primary">
                            <i class="fas fa-credit-card"></i> Traiter le Paiement
                        </button>
                    </div>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // Handle payment form submission
    const form = modal.querySelector('#payment-form');
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        try {
            const paymentAmount = validateNumber(document.getElementById('payment-amount').value, 'Montant du paiement', 0.01);
            
            if (paymentAmount > remainingAmount) {
                throw new Error('Le montant du paiement ne peut pas dépasser le solde restant');
            }
            
            showLoading('Traitement du paiement...');

            // Update sale paid amount via API (adds to existing paid_now)
            const newPaidNow = (sale.paid_now || 0) + paymentAmount;
            await api.updateSale(sale.id, { paid_now: newPaidNow });

            hideLoading();
            modal.remove();
            showToast('Paiement traité avec succès !', 'success');
            
            // Close any other open modals
            document.querySelectorAll('.modal').forEach(m => m.remove());
            
            // Refresh sales (and products not necessary here)
            await loadSales();
            
        } catch (error) {
            hideLoading();
            console.error('Error processing payment:', error);
            showToast(error.message || 'Échec du traitement du paiement', 'error');
        }
    });
    
    // Close modal when clicking outside
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// Override the global function to initialize form when modal opens
window.showCreateSaleForm = function() {
    initializeSaleForm();
    showModal('create-sale-modal');
};

// Export functions for global access
window.loadSales = loadSales;
window.handleCreateSale = handleCreateSale;
window.addSaleItem = addSaleItem;
window.removeSaleItem = removeSaleItem;
window.updateSaleItem = updateSaleItem;
window.updateSaleTotal = updateSaleTotal;
window.processPayment = processPayment;
window.openEditSale = openEditSale;
window.confirmDeleteSale = confirmDeleteSale;

console.log('🛒 Sales.js loaded successfully');