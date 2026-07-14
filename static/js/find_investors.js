// ============================================
// FIND INVESTORS - Complete Functionality
// ============================================

let allInvestors = [];
let currentFilters = {
    stage: 'all',
    interest: 'all',
    location: 'all',
    search: ''
};

let currentUser = null;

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
    
    // Load investors
    loadInvestors(token);
    
    // Update message badge
    updateMessageBadge(token);
});

// ============================================
// UPDATE MESSAGE BADGE
// ============================================
async function updateMessageBadge(token) {
    try {
        const response = await fetch(`/api/messages/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const totalUnread = data.data.reduce((sum, conv) => sum + (conv.unread_count || 0), 0);
                const badge = document.getElementById('messageBadge');
                if (badge) {
                    badge.textContent = totalUnread;
                    badge.style.display = totalUnread > 0 ? 'inline' : 'none';
                }
            }
        }
    } catch (error) {
        console.error('Error updating badge:', error);
    }
}

// ============================================
// LOAD INVESTORS
// ============================================
async function loadInvestors(token) {
    try {
        const response = await fetch('/api/users/investors', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                allInvestors = data.data || [];
                renderInvestors(allInvestors);
                updateResultsCount(allInvestors.length);
            }
        }
    } catch (error) {
        console.error('Error loading investors:', error);
        document.getElementById('investorsGrid').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Error Loading Investors</h3>
                <p>Please try again later</p>
            </div>
        `;
    }
}

// ============================================
// RENDER INVESTORS
// ============================================
function renderInvestors(investors) {
    const grid = document.getElementById('investorsGrid');
    
    if (!investors || investors.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users"></i>
                <h3>No Investors Found</h3>
                <p>Try adjusting your filters or search terms</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = investors.map(investor => {
        const initials = getUserInitials(investor.full_name);
        const location = investor.location || 'Remote';
        const bio = investor.bio || 'Experienced investor looking for promising startups';
        const company = investor.company_name || 'Independent Investor';
        
        // Parse investment interests from preferences
        let interests = [];
        let stages = [];
        let investmentRange = '$250K - $1.5M';
        
        // You can fetch preferences separately or store them in the user object
        // For now, we'll use placeholder data based on industry
        
        return `
            <div class="investor-card">
                <div class="card-header">
                    <div>
                        <h3>${investor.full_name}</h3>
                        <div class="investor-type">
                            <i class="fas fa-briefcase"></i> Investor · ${company}
                        </div>
                    </div>
                    <span class="badge">${investor.is_verified ? '✓ Verified' : 'Active'}</span>
                </div>
                
                <div class="investor-location">
                    <i class="fas fa-map-marker-alt"></i> ${location}
                </div>
                
                <div class="investment-stages">
                    <span class="stage-tag">Seed</span>
                    <span class="stage-tag">Series A</span>
                    <span class="stage-tag">Series B</span>
                </div>
                
                <div class="investment-interests">
                    ${investor.industry ? `<span class="interest-tag">${investor.industry}</span>` : ''}
                    <span class="interest-tag">FinTech</span>
                    <span class="interest-tag">SaaS</span>
                    ${investor.industry !== 'FinTech' ? `<span class="interest-tag">AI/ML</span>` : ''}
                </div>
                
                <p class="investor-bio">${bio}</p>
                
                <div class="investment-range">💰 ${investmentRange}</div>
                
                <div class="card-footer">
                    <div class="investor-stats">
                        <span><i class="fas fa-chart-line"></i> 12 investments</span>
                        <span><i class="fas fa-star"></i> 4.8</span>
                    </div>
                    <div class="card-actions">
                        <button class="btn-message" onclick="messageInvestor('${investor.id}', '${investor.full_name}')">
                            <i class="fas fa-comment"></i> Message
                        </button>
                        <button class="btn-profile" onclick="viewInvestorProfile('${investor.id}')">
                            <i class="fas fa-user"></i> View Profile
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// FILTER BY STAGE
// ============================================
function filterByStage(stage) {
    currentFilters.stage = stage;
    
    document.querySelectorAll('#stageFilters .filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === stage) {
            chip.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// FILTER BY INTEREST
// ============================================
function filterByInterest(interest) {
    currentFilters.interest = interest;
    
    document.querySelectorAll('#interestFilters .filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === interest) {
            chip.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// FILTER BY LOCATION
// ============================================
function filterByLocation(location) {
    currentFilters.location = location;
    
    document.querySelectorAll('#locationFilters .filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === location) {
            chip.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// SEARCH INVESTORS
// ============================================
function searchInvestors() {
    const searchInput = document.getElementById('searchInput');
    currentFilters.search = searchInput.value.toLowerCase().trim();
    applyFilters();
}

// ============================================
// APPLY ALL FILTERS
// ============================================
function applyFilters() {
    let filtered = [...allInvestors];
    
    // Filter by search
    if (currentFilters.search) {
        filtered = filtered.filter(i => 
            (i.full_name && i.full_name.toLowerCase().includes(currentFilters.search)) ||
            (i.company_name && i.company_name.toLowerCase().includes(currentFilters.search)) ||
            (i.bio && i.bio.toLowerCase().includes(currentFilters.search)) ||
            (i.industry && i.industry.toLowerCase().includes(currentFilters.search))
        );
    }
    
    // Filter by location
    if (currentFilters.location !== 'all') {
        filtered = filtered.filter(i => 
            i.location && i.location.toLowerCase().includes(currentFilters.location.toLowerCase())
        );
    }
    
    renderInvestors(filtered);
    updateResultsCount(filtered.length);
}

// ============================================
// UPDATE RESULTS COUNT
// ============================================
function updateResultsCount(count) {
    document.getElementById('resultsCount').textContent = `${count} results`;
}

// ============================================
// TOGGLE FILTERS
// ============================================
function toggleFilters() {
    const panel = document.getElementById('filterPanel');
    panel.classList.toggle('open');
}

// ============================================
// CLEAR FILTERS
// ============================================
function clearFilters() {
    currentFilters = {
        stage: 'all',
        interest: 'all',
        location: 'all',
        search: ''
    };
    
    document.getElementById('searchInput').value = '';
    
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === 'all') {
            chip.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// MESSAGE INVESTOR
// ============================================
function messageInvestor(userId, investorName) {
    localStorage.setItem('openChatUserId', userId);
    localStorage.setItem('openChatUserName', investorName);
    window.location.href = `/messages?user=${userId}`;
}

// ============================================
// VIEW INVESTOR PROFILE
// ============================================
async function viewInvestorProfile(userId) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const investor = data.data.user;
                
                // Get investment preferences
                const prefResponse = await fetch(`/api/investment-preferences/${userId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                let prefs = null;
                if (prefResponse.ok) {
                    const prefData = await prefResponse.json();
                    if (prefData.success) {
                        prefs = prefData.data;
                    }
                }
                
                const initials = getUserInitials(investor.full_name);
                const investmentRange = prefs && prefs.min_investment && prefs.max_investment 
                    ? `$${formatNumber(prefs.min_investment)} - $${formatNumber(prefs.max_investment)}`
                    : 'Not specified';
                
                let interests = [];
                if (prefs && prefs.preferred_industries) {
                    interests = typeof prefs.preferred_industries === 'string' 
                        ? JSON.parse(prefs.preferred_industries) 
                        : prefs.preferred_industries;
                }
                
                document.getElementById('profileModalTitle').textContent = investor.full_name;
                document.getElementById('profileModalBody').innerHTML = `
                    <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 20px;">
                        <div style="width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, #667eea, #764ba2); display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 700; color: white;">${initials}</div>
                        <div>
                            <h3 style="margin: 0; color: #1a1a2e;">${investor.full_name}</h3>
                            <p style="margin: 4px 0 0 0; color: #666;">${investor.company_name || 'Independent Investor'}</p>
                            <p style="margin: 4px 0 0 0; color: #666;"><i class="fas fa-map-marker-alt"></i> ${investor.location || 'Remote'}</p>
                        </div>
                    </div>
                    
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 0 0 8px 0;">About</h4>
                        <p style="color: #555; line-height: 1.6;">${investor.bio || 'Experienced investor looking for promising startups.'}</p>
                    </div>
                    
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 0 0 8px 0;">Investment Interests</h4>
                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                            ${interests.length > 0 ? interests.map(i => `<span style="padding: 4px 14px; background: #f0f2f5; border-radius: 15px; font-size: 13px; color: #555;">${i}</span>`).join('') : '<span style="color: #999;">Not specified</span>'}
                        </div>
                    </div>
                    
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 0 0 8px 0;">Investment Range</h4>
                        <p style="color: #555; font-weight: 500;">💰 ${investmentRange}</p>
                    </div>
                    
                    <div style="margin-bottom: 15px;">
                        <h4 style="color: #667eea; margin: 0 0 8px 0;">Investment Stages</h4>
                        <div style="display: flex; flex-wrap: wrap; gap: 6px;">
                            <span style="padding: 4px 14px; background: #e8f0fe; border-radius: 15px; font-size: 13px; color: #667eea;">Seed</span>
                            <span style="padding: 4px 14px; background: #e8f0fe; border-radius: 15px; font-size: 13px; color: #667eea;">Series A</span>
                            <span style="padding: 4px 14px; background: #e8f0fe; border-radius: 15px; font-size: 13px; color: #667eea;">Series B</span>
                        </div>
                    </div>
                    
                    <div style="display: flex; gap: 10px; margin-top: 15px; padding-top: 15px; border-top: 1px solid #f0f2f5;">
                        <button class="btn-primary" onclick="messageInvestor('${investor.id}', '${investor.full_name}')" style="flex:1;">
                            <i class="fas fa-comment"></i> Message
                        </button>
                        <button class="btn-secondary" onclick="closeProfileModal()" style="flex:1;">
                            Close
                        </button>
                    </div>
                `;
                
                document.getElementById('profileModal').classList.add('show');
            }
        }
    } catch (error) {
        console.error('Error loading investor profile:', error);
        showToast('Error loading profile', 'error');
    }
}

// ============================================
// FORMAT NUMBER
// ============================================
function formatNumber(num) {
    if (num >= 1000000) return (num/1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num/1000).toFixed(0) + 'K';
    return num.toString();
}

// ============================================
// CLOSE PROFILE MODAL
// ============================================
function closeProfileModal() {
    document.getElementById('profileModal').classList.remove('show');
}

// ============================================
// CLICK OUTSIDE MODAL TO CLOSE
// ============================================
document.getElementById('profileModal').addEventListener('click', function(e) {
    if (e.target === this) {
        closeProfileModal();
    }
});

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeProfileModal();
    }
});