// ============================================
// DEALS - Complete CRUD Functionality
// ============================================

let allDeals = [];
let currentUser = null;
let deleteDealId = null;
let currentStageFilter = 'all';
let currentSearch = '';

// ============================================
// INITIALIZE
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    const token = checkAuth();
    if (!token) return;
    
    currentUser = getCurrentUser();
    
    // Update user badge
    if (currentUser.full_name) {
        document.getElementById('userName').textContent = getUserInitials(currentUser.full_name);
    }
    
    // Load deals
    loadDeals(token);
});

// ============================================
// LOAD DEALS
// ============================================
async function loadDeals(token) {
    try {
        const response = await fetch(`/api/deals/user/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                allDeals = data.data || [];
                renderDeals(allDeals);
                updateStats(allDeals);
            }
        }
    } catch (error) {
        console.error('Error loading deals:', error);
        document.getElementById('dealsTableBody').innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <i class="fas fa-exclamation-circle"></i>
                    <h3>Error Loading Deals</h3>
                    <p>Please try again later</p>
                </td>
            </tr>
        `;
    }
}

// ============================================
// RENDER DEALS
// ============================================
function renderDeals(deals) {
    const tbody = document.getElementById('dealsTableBody');
    
    if (!deals || deals.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state">
                    <i class="fas fa-handshake"></i>
                    <h3>No Deals Found</h3>
                    <p>Start tracking your investment deals</p>
                    <button class="btn-primary" style="margin-top: 12px; display: inline-flex;" onclick="openAddDealModal()">
                        <i class="fas fa-plus"></i> Add Deal
                    </button>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = deals.map(deal => {
        const statusClass = deal.deal_stage || 'discovery';
        const statusLabel = statusClass.replace('_', ' ').toUpperCase();
        const amount = deal.investment_amount || 0;
        const equity = deal.equity_percentage || 0;
        const lastActivity = deal.updated_at ? new Date(deal.updated_at).toLocaleDateString() : 'N/A';
        
        return `
            <tr>
                <td>
                    <div class="startup-info">
                        <span class="name">${deal.startup_name || 'Unnamed Startup'}</span>
                        <span class="industry">${deal.industry || 'Technology'}</span>
                    </div>
                </td>
                <td>$${formatAmount(amount)}</td>
                <td>${equity}%</td>
                <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
                <td><span class="stage-tag">${deal.funding_stage || 'N/A'}</span></td>
                <td>${lastActivity}</td>
                <td>
                    <div class="actions">
                        <button class="btn-view" onclick="viewDeal('${deal.id}')">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn-edit" onclick="editDeal('${deal.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-delete" onclick="confirmDeleteDeal('${deal.id}', '${deal.startup_name || 'Unnamed'}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// ============================================
// FORMAT AMOUNT
// ============================================
function formatAmount(amount) {
    if (amount >= 1000000000) return (amount / 1000000000).toFixed(1) + 'B';
    if (amount >= 1000000) return (amount / 1000000).toFixed(1) + 'M';
    if (amount >= 1000) return (amount / 1000).toFixed(1) + 'K';
    return amount.toFixed(0);
}

// ============================================
// UPDATE STATS
// ============================================
function updateStats(deals) {
    // Total Investment
    const total = deals.reduce((sum, d) => sum + (d.investment_amount || 0), 0);
    document.getElementById('totalInvestment').textContent = '$' + formatAmount(total);
    
    // Active Deals (not closed or rejected)
    const active = deals.filter(d => d.deal_stage !== 'closed' && d.deal_stage !== 'rejected');
    document.getElementById('activeDeals').textContent = active.length;
    
    // Portfolio Companies (closed deals)
    const portfolio = deals.filter(d => d.deal_stage === 'closed');
    document.getElementById('portfolioCompanies').textContent = portfolio.length;
    
    // Closed This Month
    const now = new Date();
    const closedThisMonth = deals.filter(d => {
        if (d.deal_stage !== 'closed') return false;
        const date = new Date(d.updated_at || d.created_at);
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    document.getElementById('closedThisMonth').textContent = closedThisMonth.length;
}

// ============================================
// SEARCH DEALS
// ============================================
function searchDeals() {
    const input = document.getElementById('dealSearch');
    currentSearch = input.value.toLowerCase().trim();
    applyFilters();
}

// ============================================
// FILTER BY STAGE
// ============================================
function filterByStage() {
    currentStageFilter = document.getElementById('stageFilter').value;
    applyFilters();
}

// ============================================
// APPLY FILTERS
// ============================================
function applyFilters() {
    let filtered = [...allDeals];
    
    // Filter by search
    if (currentSearch) {
        filtered = filtered.filter(d => 
            (d.startup_name && d.startup_name.toLowerCase().includes(currentSearch)) ||
            (d.industry && d.industry.toLowerCase().includes(currentSearch)) ||
            (d.deal_notes && d.deal_notes.toLowerCase().includes(currentSearch))
        );
    }
    
    // Filter by stage
    if (currentStageFilter !== 'all') {
        filtered = filtered.filter(d => d.deal_stage === currentStageFilter);
    }
    
    renderDeals(filtered);
}

// ============================================
// OPEN ADD DEAL MODAL
// ============================================
function openAddDealModal() {
    document.getElementById('dealModalTitle').textContent = 'Add Deal';
    document.getElementById('dealId').value = '';
    document.getElementById('dealForm').reset();
    document.getElementById('dealModal').classList.add('show');
}

function closeDealModal() {
    document.getElementById('dealModal').classList.remove('show');
}

// ============================================
// EDIT DEAL
// ============================================
async function editDeal(dealId) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/deal/${dealId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const deal = data.data;
                
                document.getElementById('dealModalTitle').textContent = 'Edit Deal';
                document.getElementById('dealId').value = deal.id;
                document.getElementById('dStartupName').value = deal.startup_name || '';
                document.getElementById('dIndustry').value = deal.industry || 'FinTech';
                document.getElementById('dAmount').value = deal.investment_amount || '';
                document.getElementById('dEquity').value = deal.equity_percentage || '';
                document.getElementById('dStage').value = deal.deal_stage || 'discovery';
                document.getElementById('dValuation').value = deal.valuation || '';
                document.getElementById('dNotes').value = deal.deal_notes || '';
                document.getElementById('dTerms').value = deal.terms ? JSON.stringify(deal.terms, null, 2) : '';
                
                document.getElementById('dealModal').classList.add('show');
            }
        }
    } catch (error) {
        console.error('Error loading deal:', error);
        showToast('Error loading deal data', 'error');
    }
}

// ============================================
// SAVE DEAL
// ============================================
async function saveDeal(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const dealId = document.getElementById('dealId').value;
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';
    
    const data = {
        startup_name: document.getElementById('dStartupName').value,
        industry: document.getElementById('dIndustry').value,
        investment_amount: parseFloat(document.getElementById('dAmount').value) || 0,
        equity_percentage: parseFloat(document.getElementById('dEquity').value) || 0,
        deal_stage: document.getElementById('dStage').value,
        valuation: parseFloat(document.getElementById('dValuation').value) || null,
        deal_notes: document.getElementById('dNotes').value,
        terms: document.getElementById('dTerms').value ? JSON.parse(document.getElementById('dTerms').value) : null
    };
    
    try {
        const url = dealId ? `/api/deal/${dealId}` : '/api/deal/create';
        const method = dealId ? 'PUT' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                showToast(dealId ? 'Deal updated successfully!' : 'Deal created successfully!', 'success');
                closeDealModal();
                loadDeals(token);
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to save deal', 'error');
        }
    } catch (error) {
        console.error('Error saving deal:', error);
        showToast('Error saving deal', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Deal';
    }
}

// ============================================
// VIEW DEAL
// ============================================
async function viewDeal(dealId) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/deal/${dealId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const deal = data.data;
                
                document.getElementById('viewDealTitle').textContent = deal.startup_name || 'Deal Details';
                document.getElementById('viewDealBody').innerHTML = `
                    <div class="detail-row">
                        <span class="label">Startup</span>
                        <span class="value">${deal.startup_name || 'N/A'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Industry</span>
                        <span class="value">${deal.industry || 'N/A'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Investment Amount</span>
                        <span class="value">$${formatAmount(deal.investment_amount || 0)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Equity</span>
                        <span class="value">${deal.equity_percentage || 0}%</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Valuation</span>
                        <span class="value">$${formatAmount(deal.valuation || 0)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Stage</span>
                        <span class="value"><span class="status-badge ${deal.deal_stage}">${(deal.deal_stage || 'discovery').replace('_', ' ').toUpperCase()}</span></span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Created</span>
                        <span class="value">${deal.created_at ? new Date(deal.created_at).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    ${deal.deal_notes ? `
                        <div class="detail-row" style="flex-direction: column; align-items: flex-start; gap: 8px;">
                            <span class="label">Notes</span>
                            <span class="value" style="font-weight: normal; color: #555;">${deal.deal_notes}</span>
                        </div>
                    ` : ''}
                    ${deal.terms ? `
                        <div class="detail-row" style="flex-direction: column; align-items: flex-start; gap: 8px;">
                            <span class="label">Terms</span>
                            <pre style="background: #f8f9fa; padding: 10px; border-radius: 6px; width: 100%; font-size: 13px; overflow-x: auto;">${JSON.stringify(deal.terms, null, 2)}</pre>
                        </div>
                    ` : ''}
                    <div style="display: flex; gap: 10px; margin-top: 15px; padding-top: 15px; border-top: 1px solid #f0f2f5;">
                        <button class="btn-secondary" onclick="closeViewDealModal()" style="flex:1;">Close</button>
                    </div>
                `;
                
                document.getElementById('viewDealModal').classList.add('show');
            }
        }
    } catch (error) {
        console.error('Error viewing deal:', error);
        showToast('Error loading deal details', 'error');
    }
}

function closeViewDealModal() {
    document.getElementById('viewDealModal').classList.remove('show');
}

// ============================================
// DELETE DEAL
// ============================================
function confirmDeleteDeal(dealId, dealName) {
    deleteDealId = dealId;
    document.getElementById('deleteDealName').textContent = dealName;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    deleteDealId = null;
}

async function confirmDeleteDeal() {
    if (!deleteDealId) return;
    
    const token = localStorage.getItem('token');
    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.innerHTML = 'Deleting...';
    
    try {
        const response = await fetch(`/api/deal/${deleteDealId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            showToast('Deal deleted successfully!', 'success');
            closeDeleteModal();
            loadDeals(token);
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to delete deal', 'error');
        }
    } catch (error) {
        console.error('Error deleting deal:', error);
        showToast('Error deleting deal', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Delete';
    }
}

// ============================================
// CLOSE MODALS ON CLICK OUTSIDE
// ============================================
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', function(e) {
        if (e.target === this) {
            this.classList.remove('show');
        }
    });
});

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeDealModal();
        closeViewDealModal();
        closeDeleteModal();
    }
});