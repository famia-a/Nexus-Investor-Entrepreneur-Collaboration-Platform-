// ============================================
// DISCOVER STARTUPS - Complete Functionality
// ============================================

let allStartups = [];
let currentFilters = {
    industry: 'all',
    funding: 'all',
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
    
    // Load startups
    loadStartups(token);
    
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
// LOAD STARTUPS
// ============================================
async function loadStartups(token) {
    try {
        const response = await fetch('/api/startups/all', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                allStartups = data.data || [];
                renderStartups(allStartups);
                updateResultsCount(allStartups.length);
            }
        }
    } catch (error) {
        console.error('Error loading startups:', error);
        document.getElementById('startupsGrid').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Error Loading Startups</h3>
                <p>Please try again later</p>
            </div>
        `;
    }
}

// ============================================
// RENDER STARTUPS
// ============================================
function renderStartups(startups) {
    const grid = document.getElementById('startupsGrid');
    
    if (!startups || startups.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-rocket"></i>
                <h3>No Startups Found</h3>
                <p>Try adjusting your filters or search terms</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = startups.map(startup => {
        const funding = startup.funding_goal || 0;
        const fundingDisplay = funding > 0 ? `$${(funding/1000000).toFixed(1)}M` : 'N/A';
        const teamSize = startup.team_size || 'N/A';
        const location = startup.location || 'Remote';
        const industry = startup.industry || 'Technology';
        const pitch = startup.description || startup.problem_statement || 'Innovative solution in the making';
        const founderName = startup.founder_name || 'Founder';
        const foundedYear = startup.founded_date ? new Date(startup.founded_date).getFullYear() : 'N/A';
        
        return `
            <div class="startup-card">
                <div class="card-header">
                    <h3>${startup.startup_name || 'Unnamed Startup'}</h3>
                    <span class="badge">${startup.funding_stage || 'Active'}</span>
                </div>
                <span class="industry-tag">${industry}</span>
                <div class="location"><i class="fas fa-map-marker-alt"></i> ${location}</div>
                <div class="founded"><i class="fas fa-calendar"></i> Founded ${foundedYear}</div>
                <p class="pitch-summary">${pitch}</p>
                <div class="card-footer">
                    <div class="funding-info">
                        <span class="amount">💰 ${fundingDisplay}</span>
                        <span class="team">👥 ${teamSize} people</span>
                    </div>
                    <div class="card-actions">
                        <button class="btn-message" onclick="openChat('${startup.user_id}', '${startup.startup_name}')">
                            <i class="fas fa-comment"></i> Message
                        </button>
                        <button class="btn-profile" onclick="viewStartupProfile('${startup.id}')">
                            <i class="fas fa-user"></i> View Profile
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// OPEN CHAT - Redirect to Messages Page
// ============================================
function openChat(userId, startupName) {
    // Store the user info in localStorage for messages page to use
    localStorage.setItem('openChatUserId', userId);
    localStorage.setItem('openChatUserName', startupName);
    
    // Redirect to messages page with user parameter
    window.location.href = `/messages?user=${userId}`;
}

// ============================================
// FILTER BY INDUSTRY
// ============================================
function filterByIndustry(industry) {
    currentFilters.industry = industry;
    
    document.querySelectorAll('#industryFilters .filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === industry) {
            chip.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// FILTER BY FUNDING
// ============================================
function filterByFunding(funding) {
    currentFilters.funding = funding;
    
    document.querySelectorAll('#fundingFilters .filter-chip').forEach(chip => {
        chip.classList.remove('active');
        if (chip.dataset.filter === funding) {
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
// SEARCH STARTUPS
// ============================================
function searchStartups() {
    const searchInput = document.getElementById('searchInput');
    currentFilters.search = searchInput.value.toLowerCase().trim();
    applyFilters();
}

// ============================================
// APPLY ALL FILTERS
// ============================================
function applyFilters() {
    let filtered = [...allStartups];
    
    // Filter by search
    if (currentFilters.search) {
        filtered = filtered.filter(s => 
            (s.startup_name && s.startup_name.toLowerCase().includes(currentFilters.search)) ||
            (s.industry && s.industry.toLowerCase().includes(currentFilters.search)) ||
            (s.description && s.description.toLowerCase().includes(currentFilters.search)) ||
            (s.problem_statement && s.problem_statement.toLowerCase().includes(currentFilters.search))
        );
    }
    
    // Filter by industry
    if (currentFilters.industry !== 'all') {
        filtered = filtered.filter(s => 
            s.industry && s.industry.toLowerCase() === currentFilters.industry.toLowerCase()
        );
    }
    
    // Filter by funding
    if (currentFilters.funding !== 'all') {
        filtered = filtered.filter(s => {
            const funding = s.funding_goal || 0;
            switch(currentFilters.funding) {
                case '<$500K': return funding < 500000;
                case '$500K-$1M': return funding >= 500000 && funding <= 1000000;
                case '$1M-$5M': return funding > 1000000 && funding <= 5000000;
                case '>$5M': return funding > 5000000;
                default: return true;
            }
        });
    }
    
    // Filter by location
    if (currentFilters.location !== 'all') {
        filtered = filtered.filter(s => 
            s.location && s.location.toLowerCase().includes(currentFilters.location.toLowerCase())
        );
    }
    
    renderStartups(filtered);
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
        industry: 'all',
        funding: 'all',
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
// VIEW STARTUP PROFILE
// ============================================
async function viewStartupProfile(startupId) {
    const token = localStorage.getItem('token');
    
    try {
        const response = await fetch(`/api/startup/${startupId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const startup = data.data;
                
                // Get founder info
                const founderResponse = await fetch(`/api/user/${startup.user_id}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                let founderName = 'Unknown Founder';
                if (founderResponse.ok) {
                    const founderData = await founderResponse.json();
                    if (founderData.success) {
                        founderName = founderData.data.user.full_name;
                    }
                }
                
                document.getElementById('profileModalTitle').textContent = startup.startup_name || 'Startup Profile';
                document.getElementById('profileModalBody').innerHTML = `
                    <div style="margin-bottom: 15px;">
                        <h3 style="color: #667eea;">${startup.startup_name || 'Unnamed Startup'}</h3>
                        <p><strong>Industry:</strong> ${startup.industry || 'N/A'}</p>
                        <p><strong>Location:</strong> ${startup.location || 'Remote'}</p>
                        <p><strong>Funding Stage:</strong> ${startup.funding_stage || 'N/A'}</p>
                        <p><strong>Funding Goal:</strong> $${startup.funding_goal ? (startup.funding_goal/1000000).toFixed(1) + 'M' : 'N/A'}</p>
                        <p><strong>Equity Offered:</strong> ${startup.equity_offered || 'N/A'}%</p>
                        <p><strong>Team Size:</strong> ${startup.team_size || 'N/A'} people</p>
                        <p><strong>Founded:</strong> ${startup.founded_date ? new Date(startup.founded_date).getFullYear() : 'N/A'}</p>
                        <p><strong>Founder:</strong> ${founderName}</p>
                        <hr style="margin: 15px 0; border-color: #f0f2f5;">
                        <h4>Description</h4>
                        <p>${startup.description || 'No description provided'}</p>
                        <h4>Problem Statement</h4>
                        <p>${startup.problem_statement || 'No problem statement provided'}</p>
                        <h4>Solution</h4>
                        <p>${startup.solution || 'No solution provided'}</p>
                    </div>
                    <div style="display: flex; gap: 10px; margin-top: 15px;">
                        <button class="btn-primary" onclick="openChat('${startup.user_id}', '${startup.startup_name}')" style="flex:1;">
                            <i class="fas fa-comment"></i> Message Founder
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
        console.error('Error loading startup profile:', error);
        showToast('Error loading profile', 'error');
    }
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