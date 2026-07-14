// ============================================
// PORTFOLIO - Complete CRUD Functionality
// ============================================

let currentUser = null;
let currentUserId = null;
let userType = 'entrepreneur';
let deleteId = null;

// ============================================
// INITIALIZE
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    const token = checkAuth();
    if (!token) return;
    
    currentUser = getCurrentUser();
    currentUserId = currentUser.id;
    userType = currentUser.user_type || 'entrepreneur';
    
    // Update UI
    updateUserUI();
    loadProfileData(token);
    loadStartups(token);
    
    // Show/hide based on user type
    if (userType === 'investor' || userType === 'both') {
        document.getElementById('investorFields').style.display = 'block';
        document.getElementById('investorRangeFields').style.display = 'block';
    } else {
        document.getElementById('investorFields').style.display = 'none';
        document.getElementById('investorRangeFields').style.display = 'none';
    }
});

// ============================================
// UPDATE USER UI
// ============================================
function updateUserUI() {
    const initials = getUserInitials(currentUser.full_name);
    document.getElementById('userName').textContent = initials;
    document.getElementById('profileInitials').textContent = initials;
    document.getElementById('profileName').textContent = currentUser.full_name || 'Your Name';
    document.getElementById('profileLocation').textContent = currentUser.location || 'Your Location';
    document.getElementById('profileCompany').textContent = currentUser.company_name || 'Company Name';
    document.getElementById('profileType').textContent = currentUser.user_type || 'Entrepreneur';
    document.getElementById('profileBio').textContent = currentUser.bio || 'Tell others about yourself...';
    
    // Show investor sections
    if (userType === 'investor' || userType === 'both') {
        document.getElementById('investorPreferences').style.display = 'block';
        document.getElementById('investorStats').style.display = 'block';
        document.getElementById('portfolioCompaniesCard').style.display = 'block';
    }
}

// ============================================
// LOAD PROFILE DATA
// ============================================
async function loadProfileData(token) {
    try {
        // Load investment preferences
        const prefResponse = await fetch(`/api/investment-preferences/${currentUserId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (prefResponse.ok) {
            const data = await prefResponse.json();
            if (data.success && data.data) {
                const prefs = data.data;
                
                // Update investment range
                if (prefs.min_investment && prefs.max_investment) {
                    document.getElementById('investmentRange').textContent = 
                        `$${formatNumber(prefs.min_investment)} - $${formatNumber(prefs.max_investment)}`;
                }
                
                // Update industries
                if (prefs.preferred_industries) {
                    const industries = typeof prefs.preferred_industries === 'string' 
                        ? JSON.parse(prefs.preferred_industries) 
                        : prefs.preferred_industries;
                    renderTags('investorIndustries', industries);
                }
                
                // Update stages
                if (prefs.preferred_stages) {
                    const stages = typeof prefs.preferred_stages === 'string' 
                        ? JSON.parse(prefs.preferred_stages) 
                        : prefs.preferred_stages;
                    renderTags('investorStages', stages);
                }
            }
        }
        
        // Load skills
        const skillsResponse = await fetch(`/api/user-skills/${currentUserId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (skillsResponse.ok) {
            const data = await skillsResponse.json();
            if (data.success && data.data.length > 0) {
                const skills = data.data.map(s => s.skill_name);
                renderTags('profileSkills', skills);
            }
        }
        
        // Load investment stats (for investors)
        if (userType === 'investor' || userType === 'both') {
            const statsResponse = await fetch(`/api/investment/stats/${currentUserId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (statsResponse.ok) {
                const data = await statsResponse.json();
                if (data.success) {
                    document.getElementById('totalInvestments').textContent = data.data.total_investments || 0;
                    document.getElementById('successfulExits').textContent = data.data.successful_exits || 0;
                    document.getElementById('activeInvestments').textContent = data.data.active_investments || 0;
                }
            }
            
            // Load portfolio companies
            const portfolioResponse = await fetch(`/api/portfolio/companies/${currentUserId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (portfolioResponse.ok) {
                const data = await portfolioResponse.json();
                if (data.success && data.data.length > 0) {
                    const container = document.getElementById('portfolioCompanies');
                    container.innerHTML = data.data.map(company => `
                        <div class="company-item">
                            <span class="company-name">${company.startup_name || company.company_name}</span>
                            <span class="invested-year">Invested in ${company.invested_year || '2022'}</span>
                        </div>
                    `).join('');
                }
            }
        }
        
    } catch (error) {
        console.error('Error loading profile:', error);
    }
}

// ============================================
// LOAD STARTUPS
// ============================================
async function loadStartups(token) {
    try {
        const response = await fetch(`/api/startups/user/${currentUserId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                renderStartups(data.data);
            }
        }
    } catch (error) {
        console.error('Error loading startups:', error);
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
                <h3>No Startups Yet</h3>
                <p>Click "Add Startup" to create your first startup profile</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = startups.map(startup => `
        <div class="startup-card">
            <div class="card-header">
                <h3>${startup.startup_name || 'Unnamed Startup'}</h3>
                <span class="status-badge ${startup.funding_stage === 'growth' ? 'completed' : 'active'}">
                    ${startup.funding_stage ? startup.funding_stage.replace('-', ' ').toUpperCase() : 'Active'}
                </span>
            </div>
            <span class="industry-tag">${startup.industry || 'Technology'}</span>
            
            <div class="card-details">
                <p><span class="label">📍</span> ${startup.location || 'Remote'}</p>
                <p><span class="label">👥</span> Team: ${startup.team_size || 'N/A'} people</p>
                <p><span class="label">📅</span> Founded: ${startup.founded_date ? new Date(startup.founded_date).getFullYear() : 'N/A'}</p>
                <p style="margin-top: 8px; color: #555; font-size: 14px;">
                    ${startup.description || startup.problem_statement || 'No description provided'}
                </p>
            </div>
            
            <div class="card-footer">
                <span class="funding">💰 $${startup.funding_goal ? (startup.funding_goal/1000000).toFixed(1) + 'M' : 'N/A'}</span>
                <div class="card-actions">
                    <button class="btn-edit" onclick="editStartup('${startup.id}')">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn-delete" onclick="confirmDeleteStartup('${startup.id}', '${startup.startup_name}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

// ============================================
// RENDER TAGS
// ============================================
function renderTags(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    if (!items || items.length === 0) {
        container.innerHTML = '<span class="tag">Not specified</span>';
        return;
    }
    
    container.innerHTML = items.map(item => 
        `<span class="tag">${item.trim()}</span>`
    ).join('');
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
// VIEW SWITCHER
// ============================================
function switchView(view) {
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.remove('active'));
    
    if (view === 'profile') {
        document.querySelector('.toggle-btn:first-child').classList.add('active');
        document.getElementById('profileView').style.display = 'block';
        document.getElementById('startupsView').style.display = 'none';
    } else {
        document.querySelector('.toggle-btn:last-child').classList.add('active');
        document.getElementById('profileView').style.display = 'none';
        document.getElementById('startupsView').style.display = 'block';
    }
}

// ============================================
// PROFILE MODAL
// ============================================
function openProfileModal() {
    document.getElementById('pName').value = currentUser.full_name || '';
    document.getElementById('pLocation').value = currentUser.location || '';
    document.getElementById('pCompany').value = currentUser.company_name || '';
    document.getElementById('pBio').value = currentUser.bio || '';
    document.getElementById('pIndustry').value = currentUser.industry || '';
    
    // Load preferences for investor
    if (userType === 'investor' || userType === 'both') {
        const token = localStorage.getItem('token');
        fetch(`/api/investment-preferences/${currentUserId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
        .then(res => res.json())
        .then(data => {
            if (data.success && data.data) {
                document.getElementById('pMinInvestment').value = data.data.min_investment || '';
                document.getElementById('pMaxInvestment').value = data.data.max_investment || '';
                
                const interests = data.data.preferred_industries || [];
                document.getElementById('pSkills').value = interests.join(', ');
            }
        })
        .catch(err => console.error('Error:', err));
    }
    
    document.getElementById('profileModal').classList.add('show');
}

function closeProfileModal() {
    document.getElementById('profileModal').classList.remove('show');
}

// ============================================
// SAVE PROFILE
// ============================================
async function saveProfile(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';
    
    try {
        // Update user
        const userData = {
            full_name: document.getElementById('pName').value,
            location: document.getElementById('pLocation').value,
            company_name: document.getElementById('pCompany').value,
            bio: document.getElementById('pBio').value,
            industry: document.getElementById('pIndustry').value
        };
        
        const userResponse = await fetch(`/api/user/${currentUserId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(userData)
        });
        
        if (!userResponse.ok) {
            throw new Error('Failed to update user');
        }
        
        // Update skills
        const skills = document.getElementById('pSkills').value.split(',').map(s => s.trim()).filter(s => s);
        await fetch(`/api/user-skills/${currentUserId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ skills: skills })
        });
        
        // Update investment preferences (for investors)
        if (userType === 'investor' || userType === 'both') {
            const prefData = {
                min_investment: parseFloat(document.getElementById('pMinInvestment').value) || null,
                max_investment: parseFloat(document.getElementById('pMaxInvestment').value) || null,
                preferred_industries: skills,
                investment_focus: skills.join(', ')
            };
            
            await fetch(`/api/investment-preferences/${currentUserId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(prefData)
            });
        }
        
        showToast('Profile updated successfully!', 'success');
        closeProfileModal();
        
        // Reload
        setTimeout(() => {
            window.location.reload();
        }, 500);
        
    } catch (error) {
        console.error('Error saving profile:', error);
        showToast('Error saving profile: ' + error.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Profile';
    }
}

// ============================================
// STARTUP MODAL
// ============================================
function openStartupModal() {
    document.getElementById('startupModalTitle').textContent = 'Add Startup';
    document.getElementById('startupId').value = '';
    document.getElementById('startupForm').reset();
    document.getElementById('startupModal').classList.add('show');
}

function closeStartupModal() {
    document.getElementById('startupModal').classList.remove('show');
}

// ============================================
// EDIT STARTUP
// ============================================
async function editStartup(id) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/api/startup/${id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const startup = data.data;
                
                document.getElementById('startupModalTitle').textContent = 'Edit Startup';
                document.getElementById('startupId').value = startup.id;
                document.getElementById('sName').value = startup.startup_name || '';
                document.getElementById('sIndustry').value = startup.industry || '';
                document.getElementById('sStage').value = startup.funding_stage || 'seed';
                document.getElementById('sFundingGoal').value = startup.funding_goal || '';
                document.getElementById('sEquity').value = startup.equity_offered || '';
                document.getElementById('sDescription').value = startup.description || '';
                document.getElementById('sProblem').value = startup.problem_statement || '';
                document.getElementById('sSolution').value = startup.solution || '';
                document.getElementById('sLocation').value = startup.location || '';
                document.getElementById('sTeamSize').value = startup.team_size || '';
                document.getElementById('sFoundedDate').value = startup.founded_date ? 
                    new Date(startup.founded_date).toISOString().split('T')[0] : '';
                
                document.getElementById('startupModal').classList.add('show');
            }
        }
    } catch (error) {
        console.error('Error loading startup:', error);
        showToast('Error loading startup data', 'error');
    }
}

// ============================================
// SAVE STARTUP
// ============================================
async function saveStartup(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const id = document.getElementById('startupId').value;
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';
    
    const data = {
        user_id: currentUserId,
        startup_name: document.getElementById('sName').value,
        industry: document.getElementById('sIndustry').value,
        funding_stage: document.getElementById('sStage').value,
        funding_goal: parseFloat(document.getElementById('sFundingGoal').value) || 0,
        equity_offered: parseFloat(document.getElementById('sEquity').value) || 0,
        description: document.getElementById('sDescription').value,
        problem_statement: document.getElementById('sProblem').value,
        solution: document.getElementById('sSolution').value,
        location: document.getElementById('sLocation').value,
        team_size: parseInt(document.getElementById('sTeamSize').value) || 0,
        founded_date: document.getElementById('sFoundedDate').value
    };
    
    try {
        const url = id ? `/api/startup/${id}` : '/api/startup/create';
        const method = id ? 'PUT' : 'POST';
        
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
                showToast(id ? 'Startup updated successfully!' : 'Startup created successfully!', 'success');
                closeStartupModal();
                loadStartups(token);
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to save startup', 'error');
        }
    } catch (error) {
        console.error('Error saving startup:', error);
        showToast('Error saving startup', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = id ? 'Update Startup' : 'Create Startup';
    }
}

// ============================================
// DELETE STARTUP
// ============================================
function confirmDeleteStartup(id, name) {
    deleteId = id;
    document.getElementById('deleteName').textContent = name;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    deleteId = null;
}

async function confirmDelete() {
    if (!deleteId) return;
    
    const token = localStorage.getItem('token');
    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.innerHTML = 'Deleting...';
    
    try {
        const response = await fetch(`/api/startup/${deleteId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            showToast('Startup deleted successfully!', 'success');
            closeDeleteModal();
            loadStartups(token);
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to delete startup', 'error');
        }
    } catch (error) {
        console.error('Error deleting startup:', error);
        showToast('Error deleting startup', 'error');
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