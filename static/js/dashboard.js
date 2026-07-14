// ============================================
// DASHBOARD - Dynamic Content Based on User Type
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    const token = checkAuth();
    if (!token) return;
    
    const user = getCurrentUser();
    const userType = getUserType();
    
    // Update welcome message
    if (user.full_name) {
        document.getElementById('welcomeName').textContent = user.full_name;
    }
    
    // Update welcome text based on user type
    if (userType === 'investor') {
        document.getElementById('welcomeMessage').innerHTML = 'Dashboard';
        document.getElementById('dashboardSubText').textContent = 'Discover Startups';
        document.querySelector('.welcome-section p:last-child').textContent = 'Find and connect with promising entrepreneurs';
    } else {
        document.getElementById('welcomeMessage').innerHTML = 'Welcome, <span id="welcomeName">' + (user.full_name || 'User') + '</span>';
        document.getElementById('dashboardSubText').textContent = "Here's what's happening with your startup today";
    }
    
    // Load dynamic stats
    loadStats(token, user.id, userType);
    
    // Load dynamic content
    loadContent(token, user.id, userType);
});

// ============================================
// LOAD STATS
// ============================================
async function loadStats(token, userId, userType) {
    const statsGrid = document.getElementById('statsGrid');
    
    if (userType === 'investor') {
        // Investor Stats
        statsGrid.innerHTML = `
            <div class="stat-card">
                <h3>Total Startups</h3>
                <div class="stat-value" id="totalStartups">0</div>
                <p>Available startups</p>
            </div>
            <div class="stat-card">
                <h3>Industries</h3>
                <div class="stat-value" id="totalIndustries">4</div>
                <p>Active industries</p>
            </div>
            <div class="stat-card">
                <h3>Your Connections</h3>
                <div class="stat-value" id="investorConnections">0</div>
                <p>Network connections</p>
            </div>
            <div class="stat-card">
                <h3>Deals</h3>
                <div class="stat-value" id="investorDeals">0</div>
                <p>Active deals</p>
            </div>
        `;
        
        // Load real data
        await loadInvestorStats(token, userId);
        
    } else {
        // Entrepreneur Stats
        statsGrid.innerHTML = `
            <div class="stat-card">
                <h3>My Startup</h3>
                <div class="stat-value" id="startupCount">0</div>
                <p>Active startups</p>
            </div>
            <div class="stat-card">
                <h3>Find Investors</h3>
                <div class="stat-value" id="investorMatches">0</div>
                <p>Matches found</p>
            </div>
            <div class="stat-card">
                <h3>Pending Requests</h3>
                <div class="stat-value" id="pendingRequests">0</div>
                <p>Waiting for response</p>
            </div>
            <div class="stat-card">
                <h3>Total Connections</h3>
                <div class="stat-value" id="totalConnections">0</div>
                <p>Network connections</p>
            </div>
            <div class="stat-card">
                <h3>Upcoming Meetings</h3>
                <div class="stat-value" id="upcomingMeetings">0</div>
                <p>Scheduled meetings</p>
            </div>
            <div class="stat-card">
                <h3>Profile Views</h3>
                <div class="stat-value" id="profileViews">24</div>
                <p>Profile visits</p>
            </div>
        `;
        
        // Load real data
        await loadEntrepreneurStats(token, userId);
    }
}

// ============================================
// LOAD INVESTOR STATS
// ============================================
async function loadInvestorStats(token, userId) {
    try {
        // Load connections
        const connResponse = await fetch(`/api/connections/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (connResponse.ok) {
            const data = await connResponse.json();
            if (data.success) {
                const accepted = data.data.filter(c => c.status === 'accepted');
                document.getElementById('investorConnections').textContent = accepted.length;
            }
        }
        
        // Load deals
        const dealResponse = await fetch(`/api/deals/investor/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (dealResponse.ok) {
            const data = await dealResponse.json();
            if (data.success) {
                document.getElementById('investorDeals').textContent = data.data.length;
            }
        }
        
        // Load startups count
        const startupResponse = await fetch('/api/startups/all', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (startupResponse.ok) {
            const data = await startupResponse.json();
            if (data.success) {
                document.getElementById('totalStartups').textContent = data.data.length;
            }
        }
    } catch (error) {
        console.error('Error loading investor stats:', error);
    }
}

// ============================================
// LOAD ENTREPRENEUR STATS
// ============================================
async function loadEntrepreneurStats(token, userId) {
    try {
        // Load startup
        const startupResponse = await fetch(`/api/startups/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (startupResponse.ok) {
            const data = await startupResponse.json();
            if (data.success) {
                document.getElementById('startupCount').textContent = data.data.length;
            }
        }
        
        // Load connections
        const connResponse = await fetch(`/api/connections/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (connResponse.ok) {
            const data = await connResponse.json();
            if (data.success) {
                const accepted = data.data.filter(c => c.status === 'accepted');
                const pending = data.data.filter(c => c.status === 'pending');
                document.getElementById('totalConnections').textContent = accepted.length;
                document.getElementById('pendingRequests').textContent = pending.length;
            }
        }
        
        // Load meetings
        const meetingResponse = await fetch(`/api/meetings/user/${userId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (meetingResponse.ok) {
            const data = await meetingResponse.json();
            if (data.success) {
                const upcoming = data.data.filter(m => 
                    m.status === 'scheduled' || m.status === 'confirmed'
                );
                document.getElementById('upcomingMeetings').textContent = upcoming.length;
            }
        }
    } catch (error) {
        console.error('Error loading entrepreneur stats:', error);
    }
}

// ============================================
// LOAD CONTENT
// ============================================
async function loadContent(token, userId, userType) {
    const contentGrid = document.getElementById('contentGrid');
    
    if (userType === 'investor') {
        // Investor Content - Featured Startups
        contentGrid.innerHTML = `
            <div class="content-card" style="grid-column: span 2;">
                <h3>Featured Startups <a href="/discover-startups" class="view-all">View all</a></h3>
                <div class="startup-list" id="startupList">
                    <div class="empty-message">Loading startups...</div>
                </div>
            </div>
        `;
        
        await loadFeaturedStartups(token);
        
    } else {
        // Entrepreneur Content
        contentGrid.innerHTML = `
            <div class="content-card">
                <h3>Messages</h3>
                <div class="message-list">
                    <p class="empty-message">No new messages</p>
                </div>
            </div>
            <div class="content-card">
                <h3>Notifications</h3>
                <div class="notification-list">
                    <p class="empty-message">No notifications</p>
                </div>
            </div>
        `;
        
        // Add second row for entrepreneur
        const secondRow = document.createElement('div');
        secondRow.className = 'content-grid';
        secondRow.style.marginTop = '20px';
        secondRow.innerHTML = `
            <div class="content-card">
                <h3>Collaboration Requests</h3>
                <div class="collaboration-list">
                    <p class="empty-message">No collaboration requests yet</p>
                    <p class="sub-text">When investors are interested in your startup, their requests will appear here</p>
                </div>
            </div>
            <div class="content-card">
                <h3>Recommended Investors <a href="/find-investors" class="view-all">View all</a></h3>
                <div class="investor-list" id="investorList">
                    <div class="empty-message">Loading investors...</div>
                </div>
            </div>
        `;
        contentGrid.parentNode.insertBefore(secondRow, contentGrid.nextSibling);
        
        await loadRecommendedInvestors(token);
    }
}

// ============================================
// LOAD FEATURED STARTUPS (Investor)
// ============================================
async function loadFeaturedStartups(token) {
    try {
        const response = await fetch('/api/startups/all', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.data.length > 0) {
                const startups = data.data.slice(0, 3);
                document.getElementById('startupList').innerHTML = startups.map(startup => `
                    <div class="startup-card">
                        <div class="startup-header">
                            <div>
                                <h4>${startup.startup_name || 'Unnamed Startup'}</h4>
                                <div class="startup-meta">
                                    ${startup.industry || 'Technology'} · 
                                    ${startup.location || 'Remote'} · 
                                    Founded ${new Date(startup.founded_date).getFullYear() || '2020'}
                                </div>
                            </div>
                        </div>
                        <p class="pitch-summary">${startup.pitch_summary || startup.problem_statement || 'Innovative solution in the making'}</p>
                        <div class="startup-footer">
                            <div>
                                <span class="funding-info">Funding Need: $${startup.funding_goal ? (startup.funding_goal/1000000).toFixed(1) + 'M' : 'N/A'}</span>
                                <span class="team-size"> · Team: ${startup.team_size || '5'} people</span>
                            </div>
                            <div class="action-buttons">
                                <button class="btn-message" onclick="messageStartup('${startup.id}')">Message</button>
                                <button class="btn-profile" onclick="viewStartup('${startup.id}')">View Profile</button>
                            </div>
                        </div>
                    </div>
                `).join('');
            } else {
                document.getElementById('startupList').innerHTML = '<p class="empty-message">No startups found</p>';
            }
        }
    } catch (error) {
        console.error('Error loading startups:', error);
        document.getElementById('startupList').innerHTML = '<p class="empty-message">Error loading startups</p>';
    }
}

// ============================================
// LOAD RECOMMENDED INVESTORS (Entrepreneur)
// ============================================
async function loadRecommendedInvestors(token) {
    try {
        const response = await fetch('/api/users/investors', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.data.length > 0) {
                const investors = data.data.slice(0, 3);
                document.getElementById('investorList').innerHTML = investors.map(investor => `
                    <div class="investor-card">
                        <h4>${investor.full_name}</h4>
                        <p class="investor-title">Investor · ${investor.company_name || 'Independent'}</p>
                        <div class="investment-interests">
                            ${investor.industry ? `<span class="interest-tag">${investor.industry}</span>` : ''}
                            <span class="interest-tag">Seed</span>
                            <span class="interest-tag">Series A</span>
                        </div>
                        <p class="investor-bio">${investor.bio || 'Experienced investor looking for promising startups'}</p>
                        <p class="investment-range">Investment Range: $250K - $1.5M</p>
                    </div>
                `).join('');
            } else {
                document.getElementById('investorList').innerHTML = '<p class="empty-message">No investors found</p>';
            }
        }
    } catch (error) {
        console.error('Error loading investors:', error);
        document.getElementById('investorList').innerHTML = '<p class="empty-message">Error loading investors</p>';
    }
}

// ============================================
// ACTION FUNCTIONS
// ============================================
function messageStartup(startupId) {
    window.location.href = `/messages?startup=${startupId}`;
}

function viewStartup(startupId) {
    window.location.href = `/startup/${startupId}`;
}

function viewInvestor(investorId) {
    window.location.href = `/investor/${investorId}`;
}