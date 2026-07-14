// ============================================
// COMMON FUNCTIONS FOR ALL PAGES
// ============================================

// Get user type
function getUserType() {
    const user = getCurrentUser();
    return user.user_type || 'entrepreneur';
}

// Check if user is logged in
function checkAuth() {
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '/';
        return false;
    }
    return token;
}

// Get current user
function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem('user') || '{}');
    } catch {
        return {};
    }
}

// Logout function
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
}

// Get user initials for avatar
function getUserInitials(fullName) {
    if (!fullName) return 'U';
    return fullName.split(' ').map(n => n[0]).join('').toUpperCase();
}

// Format date
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
}

// Format time
function formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
}

// Show toast message
function showToast(message, type = 'success') {
    const colors = {
        success: '#28a745',
        error: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8'
    };
    
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        padding: 15px 25px;
        background: ${colors[type]};
        color: white;
        border-radius: 8px;
        font-size: 14px;
        z-index: 9999;
        animation: slideIn 0.3s ease;
        max-width: 400px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Add CSS animations for toast
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Initialize page (call this on every page)
function initPage() {
    const token = checkAuth();
    if (!token) return;
    
    const user = getCurrentUser();
    if (user.full_name) {
        const initials = getUserInitials(user.full_name);
        const badge = document.getElementById('userName');
        if (badge) badge.textContent = initials;
    }
    
    // Show/hide menu based on user type
    const userType = getUserType();
    if (userType === 'entrepreneur') {
        document.getElementById('entrepreneur-menu').style.display = 'block';
        document.getElementById('investor-menu').style.display = 'none';
    } else {
        document.getElementById('entrepreneur-menu').style.display = 'none';
        document.getElementById('investor-menu').style.display = 'block';
    }
    
    // Set active sidebar link
    const currentPath = window.location.pathname;
    document.querySelectorAll('.sidebar ul li a').forEach(link => {
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });
}

// Run on page load
document.addEventListener('DOMContentLoaded', initPage);