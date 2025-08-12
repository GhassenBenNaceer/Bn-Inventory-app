// API Configuration
const API_CONFIG = {
    // Change this to your Flask server IP address
    // For local testing: http://localhost:5000/api
    // For LAN testing: http://YOUR_COMPUTER_IP:5000/api
    // Use relative base URL so cookies/sessions work regardless of host/IP
    BASE_URL: '/api',
    TIMEOUT: 10000
};

// API Service Class
class APIService {
    constructor() {
        this.baseURL = API_CONFIG.BASE_URL;
        this.timeout = API_CONFIG.TIMEOUT;
    }

    // Generic request method
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            timeout: this.timeout,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            credentials: 'same-origin',
            cache: 'no-store',
            ...options
        };

        console.log(`API Request: ${config.method || 'GET'} ${url}`);
        
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(url, {
                ...config,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            console.log(`API Response: ${response.status} ${url}`);

            if (!response.ok) {
                if (response.status === 401) {
                    // Session expired or not authenticated
                    window.location.href = '/login';
                    throw new Error('Not authenticated');
                }
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            
            if (error.name === 'AbortError') {
                throw new Error('Request timeout - please check your connection');
            }
            
            if (error.message.includes('Failed to fetch')) {
                throw new Error('Cannot connect to server - please check if the backend is running');
            }
            
            throw error;
        }
    }

    // Products API
    async getProducts() {
        return this.request('/products');
    }

    async getProduct(ref) {
        return this.request(`/products/${ref}`);
    }

    async createProduct(productData) {
        return this.request('/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
    }

    async updateProduct(ref, productData) {
        return this.request(`/products/${ref}`, {
            method: 'PUT',
            body: JSON.stringify(productData)
        });
    }

    async deleteProduct(ref) {
        return this.request(`/products/${ref}`, {
            method: 'DELETE'
        });
    }

    async generateProductQR(ref) {
        return this.request(`/products/${ref}/qrcode`);
    }

    // Sales API
    async getSales() {
        return this.request('/sales');
    }

    async getSale(id) {
        return this.request(`/sales/${id}`);
    }

    async createSale(saleData) {
        return this.request('/sales', {
            method: 'POST',
            body: JSON.stringify(saleData)
        });
    }

    async updateSale(id, saleData) {
        return this.request(`/sales/${id}`, {
            method: 'PUT',
            body: JSON.stringify(saleData)
        });
    }

    async deleteSale(id) {
        return this.request(`/sales/${id}`, {
            method: 'DELETE'
        });
    }

    // Stock API
    async getStock() {
        return this.request('/stock');
    }

    async getStockMovements() {
        return this.request('/stock/movements');
    }

    async getLowStock(threshold = 5) {
        return this.request(`/stock/low?threshold=${threshold}`);
    }

    // Reports API
    async getSalesSummary(startDate = null, endDate = null) {
        let url = '/reports/sales-summary';
        const params = new URLSearchParams();
        
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        if (params.toString()) {
            url += `?${params.toString()}`;
        }
        
        return this.request(url);
    }

    // Health check
    async healthCheck() {
        try {
            // Call a valid endpoint under /api
            await this.request('/products');
            return { status: 'connected' };
        } catch (error) {
            return { status: 'disconnected', error: error.message };
        }
    }
}

// Create global API instance
const api = new APIService();

// Connection status checker
class ConnectionChecker {
    constructor() {
        this.isConnected = true;
        this.checkInterval = null;
        this.lastCheck = null;
    }

    async checkConnection() {
        try {
            const result = await api.healthCheck();
            const wasConnected = this.isConnected;
            this.isConnected = result.status === 'connected';
            this.lastCheck = new Date();

            // Show connection status changes
            if (!wasConnected && this.isConnected) {
                showToast('Connected to server', 'success');
            } else if (wasConnected && !this.isConnected) {
                showToast('Lost connection to server', 'error');
            }

            // Update UI connection indicator
            this.updateConnectionIndicator();
            
            return this.isConnected;
        } catch (error) {
            this.isConnected = false;
            this.updateConnectionIndicator();
            return false;
        }
    }

    updateConnectionIndicator() {
        // Add connection indicator to top nav if it doesn't exist
        let indicator = document.getElementById('connection-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'connection-indicator';
            indicator.style.cssText = `
                position: absolute;
                top: 4px;
                right: 4px;
                width: 8px;
                height: 8px;
                border-radius: 50%;
                transition: background-color 0.3s;
            `;
            document.querySelector('.top-nav').appendChild(indicator);
        }

        indicator.style.backgroundColor = this.isConnected ? '#28a745' : '#dc3545';
        indicator.title = this.isConnected ? 'Connected' : 'Disconnected';
    }

    startMonitoring(interval = 30000) { // Check every 30 seconds
        this.checkConnection(); // Initial check
        
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
        
        this.checkInterval = setInterval(() => {
            this.checkConnection();
        }, interval);
    }

    stopMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }
}

// Create global connection checker
const connectionChecker = new ConnectionChecker();

// Auto-retry utility for API calls
class APIRetry {
    static async withRetry(apiCall, maxRetries = 3, delay = 1000) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                return await apiCall();
            } catch (error) {
                console.log(`API call attempt ${attempt} failed:`, error.message);
                
                if (attempt === maxRetries) {
                    throw error;
                }
                
                // Wait before retrying
                await new Promise(resolve => setTimeout(resolve, delay * attempt));
            }
        }
    }
}

// Offline storage utility
class OfflineStorage {
    static isSupported() {
        return 'localStorage' in window;
    }

    static save(key, data) {
        if (!this.isSupported()) return false;
        
        try {
            const item = {
                data: data,
                timestamp: new Date().toISOString(),
                version: '1.0'
            };
            localStorage.setItem(`bngi_${key}`, JSON.stringify(item));
            return true;
        } catch (error) {
            console.error('Failed to save to offline storage:', error);
            return false;
        }
    }

    static load(key, maxAge = 24 * 60 * 60 * 1000) { // 24 hours default
        if (!this.isSupported()) return null;
        
        try {
            const item = localStorage.getItem(`bngi_${key}`);
            if (!item) return null;
            
            const parsed = JSON.parse(item);
            const age = new Date() - new Date(parsed.timestamp);
            
            if (age > maxAge) {
                this.remove(key);
                return null;
            }
            
            return parsed.data;
        } catch (error) {
            console.error('Failed to load from offline storage:', error);
            return null;
        }
    }

    static remove(key) {
        if (!this.isSupported()) return false;
        
        try {
            localStorage.removeItem(`bngi_${key}`);
            return true;
        } catch (error) {
            console.error('Failed to remove from offline storage:', error);
            return false;
        }
    }

    static clear() {
        if (!this.isSupported()) return false;
        
        try {
            const keys = Object.keys(localStorage).filter(key => key.startsWith('bngi_'));
            keys.forEach(key => localStorage.removeItem(key));
            return true;
        } catch (error) {
            console.error('Failed to clear offline storage:', error);
            return false;
        }
    }
}

// Enhanced API service with offline support
class EnhancedAPIService extends APIService {
    async getProductsWithCache() {
        try {
            showLoading();
            const products = await APIRetry.withRetry(() => this.getProducts());
            OfflineStorage.save('products', products);
            hideLoading();
            return products;
        } catch (error) {
            hideLoading();
            console.log('Loading products from cache...');
            const cachedProducts = OfflineStorage.load('products');
            if (cachedProducts) {
                showToast('Showing cached data - limited connectivity', 'warning');
                return cachedProducts;
            }
            throw error;
        }
    }

    async getSalesWithCache() {
        try {
            showLoading();
            const sales = await APIRetry.withRetry(() => this.getSales());
            OfflineStorage.save('sales', sales);
            hideLoading();
            return sales;
        } catch (error) {
            hideLoading();
            console.log('Loading sales from cache...');
            const cachedSales = OfflineStorage.load('sales');
            if (cachedSales) {
                showToast('Showing cached data - limited connectivity', 'warning');
                return cachedSales;
            }
            throw error;
        }
    }

    async getStockWithCache() {
        try {
            showLoading();
            const stock = await APIRetry.withRetry(() => this.getStock());
            OfflineStorage.save('stock', stock);
            hideLoading();
            return stock;
        } catch (error) {
            hideLoading();
            console.log('Loading stock from cache...');
            const cachedStock = OfflineStorage.load('stock');
            if (cachedStock) {
                showToast('Showing cached data - limited connectivity', 'warning');
                return cachedStock;
            }
            throw error;
        }
    }
}

// Replace the basic API instance with enhanced version
const enhancedAPI = new EnhancedAPIService();