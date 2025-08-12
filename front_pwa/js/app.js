// Application State
const AppState = {
    currentScreen: 'products',
    products: [],
    sales: [],
    stock: [],
    isLoading: false,
    isOnline: navigator.onLine
};

// DOM Elements
const elements = {
    app: null,
    screens: {},
    navItems: [],
    pageTitle: null,
    addBtn: null,
    scanBtn: null
};

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Ben Naser Inventaire - Démarrage...');
    
    initializeElements();
    initializeNavigation();
    initializeEventListeners();
    initializeNetworkStatus();
    loadInitialData();
    
    // Start connection monitoring
    connectionChecker.startMonitoring();
    
    console.log('✅ Application initialisée avec succès');
});

// Initialize DOM elements
function initializeElements() {
    elements.app = document.getElementById('app');
    elements.pageTitle = document.getElementById('page-title');
    elements.addBtn = document.getElementById('add-btn');
    elements.scanBtn = document.getElementById('scan-btn');
    
    // Get all screens
    elements.screens = {
        products: document.getElementById('products-screen'),
        sales: document.getElementById('sales-screen'),
        stock: document.getElementById('stock-screen'),
        reports: document.getElementById('reports-screen')
    };
    
    // Get navigation items
    elements.navItems = document.querySelectorAll('.nav-item');
}

// Initialize navigation
function initializeNavigation() {
    elements.navItems.forEach(item => {
        item.addEventListener('click', function() {
            const screen = this.dataset.screen;
            switchScreen(screen);
        });
    });
}

// Initialize event listeners
function initializeEventListeners() {
    // Add product button
    elements.addBtn.addEventListener('click', function() {
        if (AppState.currentScreen === 'products') {
            showAddProductForm();
        } else if (AppState.currentScreen === 'sales') {
            showCreateSaleForm();
        }
    });
    
    // Scan button
    elements.scanBtn.addEventListener('click', function() {
        showToast('Le scan de code arrive bientôt !', 'info');
    });
    
    // Search functionality
    const searchInput = document.getElementById('product-search');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(function(e) {
            filterProducts(e.target.value);
        }, 300));
    }
    
    // Modal event listeners
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('modal')) {
            closeAllModals();
        }
    });
    
    // Form submissions
    const addProductForm = document.getElementById('add-product-form');
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAddProduct);
    }
    
    const createSaleForm = document.getElementById('create-sale-form');
    if (createSaleForm) {
        createSaleForm.addEventListener('submit', handleCreateSale);
    }
    
    // Stock filters
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Remove active class from all buttons
            filterButtons.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            this.classList.add('active');
            
            const filter = this.dataset.filter;
            filterStock(filter);
        });
    });
}

// Initialize network status monitoring
function initializeNetworkStatus() {
    window.addEventListener('online', function() {
        AppState.isOnline = true;
        showToast('De retour en ligne', 'success');
        refreshCurrentScreen();
    });
    
    window.addEventListener('offline', function() {
        AppState.isOnline = false;
        showToast('Vous êtes hors ligne', 'warning');
    });
}

// Screen switching
function switchScreen(screenName) {
    console.log(`Switching to ${screenName} screen`);
    
    // Update current screen
    AppState.currentScreen = screenName;
    
    // Hide all screens
    Object.values(elements.screens).forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Show selected screen
    elements.screens[screenName].classList.add('active');
    
    // Update navigation
    elements.navItems.forEach(item => {
        item.classList.remove('active');
        if (item.dataset.screen === screenName) {
            item.classList.add('active');
        }
    });
    
    // Update page title and actions
    updatePageTitle(screenName);
    updateNavActions(screenName);
    
    // Load screen data
    loadScreenData(screenName);
}

// Update page title
function updatePageTitle(screenName) {
    const titles = {
        products: 'Produits',
        sales: 'Ventes',
        stock: 'Stock',
        reports: 'Rapports'
    };
    
    elements.pageTitle.textContent = titles[screenName] || 'Ben Naser Inventory';
}

// Update navigation actions
function updateNavActions(screenName) {
    if (screenName === 'products') {
        elements.addBtn.style.display = 'flex';
        elements.scanBtn.style.display = 'flex';
        elements.addBtn.title = 'Ajouter un produit';
    } else if (screenName === 'sales') {
        elements.addBtn.style.display = 'flex';
        elements.scanBtn.style.display = 'none';
        elements.addBtn.title = 'Nouvelle vente';
    } else {
        elements.addBtn.style.display = 'none';
        elements.scanBtn.style.display = 'none';
    }
}

// Load screen data
async function loadScreenData(screenName) {
    try {
        switch (screenName) {
            case 'products':
                await loadProducts();
                break;
            case 'sales':
                await loadSales();
                break;
            case 'stock':
                await loadStock();
                break;
            case 'reports':
                await loadReports();
                break;
        }
    } catch (error) {
        console.error(`Error loading ${screenName} data:`, error);
        showToast(`Échec du chargement de ${screenName}`, 'error');
    }
}

// Load initial data
async function loadInitialData() {
    try {
        showLoading();
        await loadProducts();
        hideLoading();
    } catch (error) {
        hideLoading();
        console.error('Error loading initial data:', error);
        showToast('Échec du chargement initial', 'error');
    }
}

// Refresh current screen
function refreshCurrentScreen() {
    loadScreenData(AppState.currentScreen);
}

// Modal management
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        modal.style.display = 'flex';
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
        
        // Restore body scroll
        document.body.style.overflow = '';
        
        // Clear form data
        const form = modal.querySelector('form');
        if (form) {
            form.reset();
        }
    }
}

function closeAllModals() {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.classList.remove('active');
        modal.style.display = 'none';
    });
    
    document.body.style.overflow = '';
}

// Loading management
function showLoading(message = 'Chargement...') {
    const overlay = document.getElementById('loading-overlay');
    const text = overlay.querySelector('p');
    if (text) text.textContent = message;
    overlay.style.display = 'flex';
    AppState.isLoading = true;
}

function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.style.display = 'none';
    AppState.isLoading = false;
}

// Toast notifications
function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    // Auto remove
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, duration);
    
    // Manual dismiss on click
    toast.addEventListener('click', () => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    });
}

// Utility functions
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
    });
}

function formatDateShort(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString();
}

// Error handling
window.addEventListener('error', function(e) {
    console.error('Global error:', e.error);
    showToast('Une erreur inattendue est survenue', 'error');
});

window.addEventListener('unhandledrejection', function(e) {
    console.error('Unhandled promise rejection:', e.reason);
    showToast('Une erreur inattendue est survenue', 'error');
    e.preventDefault();
});

// Form validation helpers
function validateRequired(value, fieldName) {
    if (!value || value.trim() === '') {
        throw new Error(`${fieldName} est obligatoire`);
    }
    return value.trim();
}

function validateNumber(value, fieldName, min = 0) {
    const num = parseFloat(value);
    if (isNaN(num) || num < min) {
        throw new Error(`${fieldName} doit être un nombre valide${min > 0 ? ` supérieur à ${min}` : ''}`);
    }
    return num;
}

function validateInteger(value, fieldName, min = 0) {
    const num = parseInt(value);
    if (isNaN(num) || num < min) {
        throw new Error(`${fieldName} doit être un entier valide${min > 0 ? ` supérieur à ${min}` : ''}`);
    }
    return num;
}

// Export for global access
window.AppState = AppState;
window.switchScreen = switchScreen;
window.showModal = showModal;
window.closeModal = closeModal;
window.showToast = showToast;
window.showLoading = showLoading;
window.hideLoading = hideLoading;

// Global form handlers (will be defined in specific modules)
window.showAddProductForm = function() {
    showModal('add-product-modal');
};

window.showCreateSaleForm = function() {
    showModal('create-sale-modal');
};

console.log('📱 App.js loaded successfully');