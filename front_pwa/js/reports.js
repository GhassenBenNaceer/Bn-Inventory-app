// Reports module

// Load reports data
async function loadReports() {
    try {
        console.log('Loading reports...');
        
        // Load various data sources
        const [salesSummary, lowStock] = await Promise.all([
            api.getSalesSummary(),
            api.getLowStock(5)
        ]);
        
        // Calculate and render reports
        renderReportsSummary(salesSummary, lowStock);
        renderRecentSales(salesSummary.sales || []);
        
        console.log('Reports loaded successfully');
    } catch (error) {
        console.error('Error loading reports:', error);
        showToast(error.message || 'Failed to load reports', 'error');
        
        // Show reports with cached data if available
        showReportsWithCachedData();
    }
}

// Render reports summary cards
function renderReportsSummary(salesSummary, lowStock) {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = salesSummary.sales?.filter(sale => 
        sale.sale_date.startsWith(today)
    ) || [];
    
    const todayRevenue = todaySales.reduce((sum, sale) => sum + (sale.total_cost || 0), 0);
    const totalProducts = AppState.products?.length || 0;
    const lowStockCount = lowStock?.length || 0;
    const pendingPayments = salesSummary.summary?.total_pending || 0;
    
    // Update summary cards
    updateSummaryCard('today-sales', formatCurrency(todayRevenue));
    updateSummaryCard('total-products', totalProducts.toString());
    updateSummaryCard('low-stock-count', lowStockCount.toString());
    updateSummaryCard('pending-payments', formatCurrency(pendingPayments));
}

// Update individual summary card
function updateSummaryCard(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = value;
        
        // Add animation effect
        element.style.transform = 'scale(1.1)';
        setTimeout(() => {
            element.style.transform = 'scale(1)';
        }, 200);
    }
}

// Render recent sales
function renderRecentSales(sales) {
    const recentSalesContainer = document.getElementById('recent-sales');
    if (!recentSalesContainer) return;
    
    const recentSales = sales.slice(0, 5); // Show last 5 sales
    
    if (recentSales.length === 0) {
        recentSalesContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-chart-line"></i>
                <h3>No Recent Sales</h3>
                <p>Sales will appear here once you create them</p>
            </div>
        `;
        return;
    }
    
    recentSalesContainer.innerHTML = `
        <div class="recent-sales-list">
            ${recentSales.map(sale => `
                <div class="recent-sale-item" onclick="showSaleDetails(${sale.id})">
                    <div class="sale-info">
                        <div class="sale-header">
                            <span class="sale-id">Sale #${sale.id}</span>
                            <span class="sale-amount">${formatCurrency(sale.total_cost)}</span>
                        </div>
                        <div class="sale-details">
                            <span class="buyer">${sale.buyer_name}</span>
                            <span class="date">${formatDateShort(sale.sale_date)}</span>
                            <span class="status ${sale.is_paid ? 'paid' : 'pending'}">
                                ${sale.is_paid ? 'Paid' : 'Pending'}
                            </span>
                        </div>
                    </div>
                    <div class="sale-arrow">
                        <i class="fas fa-chevron-right"></i>
                    </div>
                </div>
            `).join('')}
        </div>
        
        <div style="text-align: center; margin-top: 16px;">
            <button class="btn-secondary" onclick="switchScreen('sales')">
                View All Sales
            </button>
        </div>
    `;
}

// Show reports with cached data
function showReportsWithCachedData() {
    // Use cached data if available
    const cachedSales = OfflineStorage.load('sales');
    const cachedProducts = OfflineStorage.load('products');
    
    if (cachedSales && cachedProducts) {
        const mockSummary = {
            sales: cachedSales,
            summary: {
                total_revenue: cachedSales.reduce((sum, sale) => sum + (sale.total_cost || 0), 0),
                total_pending: cachedSales.reduce((sum, sale) => sum + (sale.rest_to_pay || 0), 0)
            }
        };
        
        const lowStock = cachedProducts.filter(product => product.quantity <= 5);
        
        renderReportsSummary(mockSummary, lowStock);
        renderRecentSales(cachedSales);
        
        showToast('Showing cached report data', 'warning');
    } else {
        // Show empty state
        showReportsEmptyState();
    }
}

// Show reports empty state
function showReportsEmptyState() {
    const recentSalesContainer = document.getElementById('recent-sales');
    if (recentSalesContainer) {
        recentSalesContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-chart-line"></i>
                <h3>No Data Available</h3>
                <p>Reports will appear here once you have sales data</p>
                <button class="btn-primary" onclick="switchScreen('products')">
                    Add Products First
                </button>
            </div>
        `;
    }
    
    // Reset summary cards to zero
    updateSummaryCard('today-sales', '$0');
    updateSummaryCard('total-products', '0');
    updateSummaryCard('low-stock-count', '0');
    updateSummaryCard('pending-payments', '$0');
}

// Generate sales report
async function generateSalesReport() {
    try {
        showLoading('Generating sales report...');
        
        // Get date range (last 30 days by default)
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30);
        
        const salesSummary = await api.getSalesSummary(
            startDate.toISOString().split('T')[0],
            endDate.toISOString().split('T')[0]
        );
        
        hideLoading();
        
        // Create detailed report modal
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2>Sales Report (Last 30 Days)</h2>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div style="padding: 20px;">
                    ${generateReportContent(salesSummary)}
                    
                    <div style="margin-top: 24px; text-align: center;">
                        <button class="btn-primary" onclick="downloadReport('${JSON.stringify(salesSummary).replace(/"/g, '&quot;')}')">
                            <i class="fas fa-download"></i> Download Report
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
        
    } catch (error) {
        hideLoading();
        console.error('Error generating sales report:', error);
        showToast(error.message || 'Failed to generate report', 'error');
    }
}

// Generate report content HTML
function generateReportContent(salesSummary) {
    const summary = salesSummary.summary || {};
    const sales = salesSummary.sales || [];
    
    // Calculate additional metrics
    const averageSale = sales.length > 0 ? summary.total_revenue / sales.length : 0;
    const paymentRate = summary.total_revenue > 0 ? (summary.total_paid / summary.total_revenue) * 100 : 0;
    
    // Group sales by day
    const salesByDay = {};
    sales.forEach(sale => {
        const day = new Date(sale.sale_date).toDateString();
        if (!salesByDay[day]) {
            salesByDay[day] = { count: 0, revenue: 0 };
        }
        salesByDay[day].count++;
        salesByDay[day].revenue += sale.total_cost || 0;
    });
    
    const bestDay = Object.entries(salesByDay).reduce((best, [day, data]) => 
        data.revenue > (best.revenue || 0) ? { day, ...data } : best, {});
    
    return `
        <div class="report-content">
            <div class="report-summary">
                <h3>Summary</h3>
                <div class="summary-grid">
                    <div class="summary-item">
                        <span class="label">Total Sales:</span>
                        <span class="value">${sales.length}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Total Revenue:</span>
                        <span class="value">${formatCurrency(summary.total_revenue || 0)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Total Paid:</span>
                        <span class="value">${formatCurrency(summary.total_paid || 0)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Pending Payments:</span>
                        <span class="value">${formatCurrency(summary.total_pending || 0)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Average Sale:</span>
                        <span class="value">${formatCurrency(averageSale)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Payment Rate:</span>
                        <span class="value">${paymentRate.toFixed(1)}%</span>
                    </div>
                </div>
            </div>
            
            ${bestDay.day ? `
                <div class="report-highlights">
                    <h3>Highlights</h3>
                    <div class="highlight-item">
                        <strong>Best Sales Day:</strong> ${bestDay.day}
                        <br>
                        <small>${bestDay.count} sales worth ${formatCurrency(bestDay.revenue)}</small>
                    </div>
                </div>
            ` : ''}
            
            <div class="report-details">
                <h3>Recent Sales</h3>
                <div class="sales-table">
                    ${sales.slice(0, 10).map(sale => `
                        <div class="table-row">
                            <span class="sale-id">Sale #${sale.id}</span>
                            <span class="buyer">${sale.buyer_name}</span>
                            <span class="amount">${formatCurrency(sale.total_cost)}</span>
                            <span class="status ${sale.is_paid ? 'paid' : 'pending'}">
                                ${sale.is_paid ? 'Paid' : 'Pending'}
                            </span>
                        </div>
                    `).join('')}
                    ${sales.length > 10 ? `
                        <div class="table-row more">
                            <span>... and ${sales.length - 10} more sales</span>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

// Download report as text file
function downloadReport(salesSummaryJson) {
    try {
        const salesSummary = JSON.parse(salesSummaryJson.replace(/&quot;/g, '"'));
        const summary = salesSummary.summary || {};
        const sales = salesSummary.sales || [];
        
        let reportText = `BEN NASER GROUP - SALES REPORT\n`;
        reportText += `Generated: ${new Date().toLocaleString()}\n`;
        reportText += `Period: Last 30 Days\n\n`;
        
        reportText += `SUMMARY\n`;
        reportText += `========\n`;
        reportText += `Total Sales: ${sales.length}\n`;
        reportText += `Total Revenue: ${formatCurrency(summary.total_revenue || 0)}\n`;
        reportText += `Total Paid: ${formatCurrency(summary.total_paid || 0)}\n`;
        reportText += `Pending Payments: ${formatCurrency(summary.total_pending || 0)}\n\n`;
        
        reportText += `SALES DETAILS\n`;
        reportText += `=============\n`;
        sales.forEach(sale => {
            reportText += `Sale #${sale.id} - ${sale.buyer_name}\n`;
            reportText += `  Date: ${formatDate(sale.sale_date)}\n`;
            reportText += `  Amount: ${formatCurrency(sale.total_cost)}\n`;
            reportText += `  Status: ${sale.is_paid ? 'PAID' : 'PENDING'}\n`;
            if (sale.items && sale.items.length > 0) {
                reportText += `  Items:\n`;
                sale.items.forEach(item => {
                    reportText += `    - ${item.product?.brand || 'Unknown'} (${item.product_ref}) x${item.quantity_sold}\n`;
                });
            }
            reportText += `\n`;
        });
        
        // Create and download file
        const blob = new Blob([reportText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ben-naser-sales-report-${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showToast('Report downloaded successfully!', 'success');
        
    } catch (error) {
        console.error('Error downloading report:', error);
        showToast('Failed to download report', 'error');
    }
}

// Generate stock report
async function generateStockReport() {
    try {
        showLoading('Generating stock report...');
        
        const [stock, lowStock, movements] = await Promise.all([
            api.getStock(),
            api.getLowStock(5),
            api.getStockMovements()
        ]);
        
        hideLoading();
        
        // Create stock report modal
        const modal = document.createElement('div');
        modal.className = 'modal active';
        modal.style.display = 'flex';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px;">
                <div class="modal-header">
                    <h2>Stock Report</h2>
                    <button class="close-btn" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div style="padding: 20px;">
                    ${generateStockReportContent(stock, lowStock, movements)}
                    
                    <div style="margin-top: 24px; text-align: center;">
                        <button class="btn-primary" onclick="downloadStockReport('${JSON.stringify({stock, lowStock, movements}).replace(/"/g, '&quot;')}')">
                            <i class="fas fa-download"></i> Download Stock Report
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
        
    } catch (error) {
        hideLoading();
        console.error('Error generating stock report:', error);
        showToast(error.message || 'Failed to generate stock report', 'error');
    }
}

// Generate stock report content
function generateStockReportContent(stock, lowStock, movements) {
    const totalItems = stock.length;
    const totalValue = stock.reduce((sum, item) => sum + (item.total_value || 0), 0);
    const outOfStock = stock.filter(item => item.quantity === 0).length;
    const recentMovements = movements.slice(0, 10);
    
    return `
        <div class="report-content">
            <div class="report-summary">
                <h3>Stock Overview</h3>
                <div class="summary-grid">
                    <div class="summary-item">
                        <span class="label">Total Products:</span>
                        <span class="value">${totalItems}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Total Value:</span>
                        <span class="value">${formatCurrency(totalValue)}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Low Stock Items:</span>
                        <span class="value">${lowStock.length}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Out of Stock:</span>
                        <span class="value">${outOfStock}</span>
                    </div>
                </div>
            </div>
            
            ${lowStock.length > 0 ? `
                <div class="report-alerts">
                    <h3>⚠️ Low Stock Alerts</h3>
                    <div class="alert-list">
                        ${lowStock.map(item => `
                            <div class="alert-item">
                                <strong>${item.brand}</strong> (${item.product_ref})
                                <span class="stock-level">Stock: ${item.quantity}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}
            
            <div class="report-details">
                <h3>Recent Stock Movements</h3>
                <div class="movements-table">
                    ${recentMovements.map(movement => `
                        <div class="table-row">
                            <span class="movement-date">${formatDateShort(movement.movement_date)}</span>
                            <span class="movement-product">${movement.product_ref}</span>
                            <span class="movement-type ${movement.movement_type.toLowerCase()}">${movement.movement_type}</span>
                            <span class="movement-quantity ${movement.quantity > 0 ? 'positive' : 'negative'}">
                                ${movement.quantity > 0 ? '+' : ''}${movement.quantity}
                            </span>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

// Download stock report
function downloadStockReport(dataJson) {
    try {
        const data = JSON.parse(dataJson.replace(/&quot;/g, '"'));
        const { stock, lowStock, movements } = data;
        
        let reportText = `BEN NASER GROUP - STOCK REPORT\n`;
        reportText += `Generated: ${new Date().toLocaleString()}\n\n`;
        
        reportText += `STOCK OVERVIEW\n`;
        reportText += `==============\n`;
        reportText += `Total Products: ${stock.length}\n`;
        reportText += `Low Stock Items: ${lowStock.length}\n`;
        reportText += `Out of Stock: ${stock.filter(item => item.quantity === 0).length}\n\n`;
        
        if (lowStock.length > 0) {
            reportText += `LOW STOCK ALERTS\n`;
            reportText += `================\n`;
            lowStock.forEach(item => {
                reportText += `${item.brand} (${item.product_ref}) - Stock: ${item.quantity}\n`;
            });
            reportText += `\n`;
        }
        
        reportText += `ALL PRODUCTS\n`;
        reportText += `============\n`;
        stock.forEach(item => {
            reportText += `${item.product_ref} - ${item.brand}\n`;
            reportText += `  Stock: ${item.quantity}\n`;
            reportText += `  Value: ${formatCurrency(item.total_value || 0)}\n\n`;
        });
        
        // Create and download file
        const blob = new Blob([reportText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `ben-naser-stock-report-${new Date().toISOString().split('T')[0]}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        showToast('Stock report downloaded successfully!', 'success');
        
    } catch (error) {
        console.error('Error downloading stock report:', error);
        showToast('Failed to download stock report', 'error');
    }
}

// Export functions for global access
window.loadReports = loadReports;
window.generateSalesReport = generateSalesReport;
window.generateStockReport = generateStockReport;
window.downloadReport = downloadReport;
window.downloadStockReport = downloadStockReport;

console.log('📊 Reports.js loaded successfully');