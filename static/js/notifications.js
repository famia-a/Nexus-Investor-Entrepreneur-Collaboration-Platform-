// ============================================
// NOTIFICATIONS - Complete Functionality
// ============================================

let currentUser = null;
let allNotifications = [];
let socket = null;
let currentFilter = 'all';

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
    
    // Connect to Socket.IO for real-time notifications
    connectSocket(token);
    
    // Load notifications
    loadNotifications(token);
    
    // Update badge count
    updateBadgeCount();
});

// ============================================
// SOCKET.IO CONNECTION
// ============================================
function connectSocket(token) {
    socket = io('http://localhost:5000', {
        query: { token: token }
    });
    
    socket.on('connect', function() {
        console.log('✅ Notification socket connected');
    });
    
    // Listen for new notifications
    socket.on('new_notification', function(data) {
        console.log('📢 New notification:', data);
        
        // Add to notifications list
        addNotificationToUI(data);
        
        // Update badge count
        updateBadgeCount();
        
        // Show toast notification
        showToast(data.title + ': ' + data.message, 'info');
    });
    
    // Listen for new messages (which also create notifications)
    socket.on('new_message', function(data) {
        // Create notification for message
        const notification = {
            id: 'msg_' + Date.now(),
            type: 'message',
            title: data.sender_name || 'New Message',
            message: data.content,
            link: `/messages?user=${data.sender_id}`,
            created_at: new Date().toISOString(),
            is_read: false
        };
        
        addNotificationToUI(notification);
        updateBadgeCount();
    });
}

// ============================================
// LOAD NOTIFICATIONS
// ============================================
async function loadNotifications(token) {
    try {
        const response = await fetch(`/api/notifications/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                allNotifications = data.data || [];
                renderNotifications(allNotifications);
                updateBadgeCount();
            }
        }
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

// ============================================
// RENDER NOTIFICATIONS
// ============================================
function renderNotifications(notifications) {
    const container = document.getElementById('notificationsList');
    
    // Apply filter
    let filtered = notifications;
    if (currentFilter !== 'all') {
        filtered = notifications.filter(n => n.type === currentFilter);
    }
    
    // Sort by date (newest first)
    filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    if (!filtered || filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-bell-slash"></i>
                <h3>No notifications</h3>
                <p>You're all caught up! Check back later for updates.</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filtered.map(notification => {
        const icon = getNotificationIcon(notification.type);
        const timeAgo = formatTimeAgo(notification.created_at);
        const isUnread = !notification.is_read;
        
        return `
            <div class="notification-item ${isUnread ? 'unread' : ''}" 
                 data-id="${notification.id}"
                 onclick="handleNotificationClick('${notification.id}')">
                <div class="notification-icon ${notification.type}">
                    <i class="${icon}"></i>
                </div>
                <div class="notification-content">
                    <div class="title">
                        ${notification.title}
                        ${isUnread ? '<span class="new-badge">New</span>' : ''}
                    </div>
                    <div class="message">${notification.message}</div>
                    <div class="time">
                        ${timeAgo}
                        ${notification.link ? `<span class="dot"></span> <a href="${notification.link}" class="view-link">View</a>` : ''}
                    </div>
                </div>
                <div class="notification-actions">
                    ${notification.link ? `<button class="btn-view" onclick="event.stopPropagation(); window.location.href='${notification.link}'">View</button>` : ''}
                    <button class="btn-dismiss" onclick="event.stopPropagation(); dismissNotification('${notification.id}')">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// GET NOTIFICATION ICON
// ============================================
function getNotificationIcon(type) {
    switch(type) {
        case 'message':
            return 'fas fa-comment';
        case 'connection':
            return 'fas fa-user-plus';
        case 'deal':
            return 'fas fa-handshake';
        case 'meeting':
            return 'fas fa-calendar-check';
        case 'document':
            return 'fas fa-file-pdf';
        case 'system':
        default:
            return 'fas fa-cog';
    }
}

// ============================================
// ADD NOTIFICATION TO UI
// ============================================
function addNotificationToUI(notification) {
    // Add to array
    allNotifications.unshift(notification);
    
    // Re-render with current filter
    renderNotifications(allNotifications);
    
    // Update badge count
    updateBadgeCount();
}

// ============================================
// MARK NOTIFICATION AS READ
// ============================================
async function markAsRead(notificationId) {
    const token = localStorage.getItem('token');
    
    try {
        await fetch(`/api/notifications/${notificationId}/read`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        // Update local data
        const notification = allNotifications.find(n => n.id === notificationId);
        if (notification) {
            notification.is_read = true;
        }
        
        renderNotifications(allNotifications);
        updateBadgeCount();
        
    } catch (error) {
        console.error('Error marking as read:', error);
    }
}

// ============================================
// MARK ALL AS READ
// ============================================
async function markAllAsRead() {
    const token = localStorage.getItem('token');
    
    try {
        await fetch(`/api/notifications/${currentUser.id}/read-all`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        // Update local data
        allNotifications.forEach(n => n.is_read = true);
        
        renderNotifications(allNotifications);
        updateBadgeCount();
        
        showToast('All notifications marked as read', 'success');
        
    } catch (error) {
        console.error('Error marking all as read:', error);
        showToast('Failed to mark all as read', 'error');
    }
}

// ============================================
// DISMISS NOTIFICATION
// ============================================
async function dismissNotification(notificationId) {
    const token = localStorage.getItem('token');
    
    try {
        await fetch(`/api/notifications/${notificationId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        // Remove from local data
        allNotifications = allNotifications.filter(n => n.id !== notificationId);
        
        renderNotifications(allNotifications);
        updateBadgeCount();
        
    } catch (error) {
        console.error('Error dismissing notification:', error);
        showToast('Failed to dismiss notification', 'error');
    }
}

// ============================================
// HANDLE NOTIFICATION CLICK
// ============================================
function handleNotificationClick(notificationId) {
    const notification = allNotifications.find(n => n.id === notificationId);
    if (!notification) return;
    
    // Mark as read
    markAsRead(notificationId);
    
    // Navigate to link if exists
    if (notification.link) {
        window.location.href = notification.link;
    }
}

// ============================================
// FILTER NOTIFICATIONS
// ============================================
function filterNotifications(filter) {
    currentFilter = filter;
    
    // Update active tab
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        }
    });
    
    renderNotifications(allNotifications);
}

// ============================================
// UPDATE BADGE COUNT
// ============================================
function updateBadgeCount() {
    const unreadCount = allNotifications.filter(n => !n.is_read).length;
    const badge = document.getElementById('notificationBadge');
    if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? 'inline' : 'none';
    }
    
    // Also update the bell icon badge in header
    const headerBadge = document.querySelector('.header-right .badge');
    if (headerBadge) {
        headerBadge.textContent = unreadCount;
        headerBadge.style.display = unreadCount > 0 ? 'inline' : 'none';
    }
}

// ============================================
// FORMAT TIME AGO
// ============================================
function formatTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    if (diff < 604800) return Math.floor(diff / 86400) + 'd ago';
    if (diff < 2592000) return Math.floor(diff / 604800) + 'w ago';
    return date.toLocaleDateString();
}

// ============================================
// CREATE NOTIFICATION (for testing)
// ============================================
function createTestNotification() {
    const types = ['message', 'connection', 'deal', 'system'];
    const titles = [
        'Sarah Johnson', 'Michael Rodriguez', 'Jennifer Lee', 
        'David Chen', 'System Update'
    ];
    const messages = [
        'sent you a message about your startup',
        'accepted your connection request',
        'showed interest in investing in your startup',
        'invited you to a meeting',
        'New feature available: Video Calling'
    ];
    
    const random = (arr) => arr[Math.floor(Math.random() * arr.length)];
    
    const notification = {
        id: 'test_' + Date.now(),
        type: random(types),
        title: random(titles),
        message: random(messages),
        link: '/messages',
        created_at: new Date().toISOString(),
        is_read: false
    };
    
    addNotificationToUI(notification);
    showToast('Test notification added!', 'info');
}