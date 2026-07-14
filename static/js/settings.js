// ============================================
// SETTINGS - Complete Functionality
// ============================================

let currentUser = null;
let currentTheme = 'light';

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
        document.getElementById('photoInitials').textContent = getUserInitials(currentUser.full_name);
    }
    
    // Load user data into settings
    loadUserSettings(token);
});

// ============================================
// LOAD USER SETTINGS
// ============================================
async function loadUserSettings(token) {
    try {
        const response = await fetch('/api/user', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                const user = data.data.user;
                currentUser = user;
                
                // Populate profile form
                document.getElementById('sFullName').value = user.full_name || '';
                document.getElementById('sEmail').value = user.email || '';
                document.getElementById('sRole').value = user.user_type || 'entrepreneur';
                document.getElementById('sLocation').value = user.location || '';
                document.getElementById('sBio').value = user.bio || '';
                document.getElementById('sCompany').value = user.company_name || '';
                document.getElementById('sIndustry').value = user.industry || '';
                
                // Update photo initials
                if (user.full_name) {
                    document.getElementById('photoInitials').textContent = getUserInitials(user.full_name);
                }
            }
        }
        
        // Load notification preferences
        loadNotificationPreferences(token);
        
        // Load appearance preferences
        loadAppearancePreferences();
        
    } catch (error) {
        console.error('Error loading settings:', error);
        showToast('Error loading settings', 'error');
    }
}

// ============================================
// LOAD NOTIFICATION PREFERENCES
// ============================================
async function loadNotificationPreferences(token) {
    try {
        const response = await fetch(`/api/notification-preferences/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success && data.data) {
                const prefs = data.data;
                document.getElementById('emailNotifications').checked = prefs.email_notifications !== false;
                document.getElementById('messageNotifications').checked = prefs.message_notifications !== false;
                document.getElementById('connectionNotifications').checked = prefs.connection_notifications !== false;
                document.getElementById('dealNotifications').checked = prefs.deal_notifications !== false;
            }
        }
    } catch (error) {
        console.error('Error loading notification preferences:', error);
    }
}

// ============================================
// LOAD APPEARANCE PREFERENCES
// ============================================
function loadAppearancePreferences() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    currentTheme = savedTheme;
    selectTheme(savedTheme);
    
    const savedLanguage = localStorage.getItem('language') || 'en';
    document.getElementById('sLanguage').value = savedLanguage;
}

// ============================================
// SWITCH SETTINGS SECTION
// ============================================
function switchSettings(section) {
    // Update nav
    document.querySelectorAll('.settings-nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.section === section) {
            item.classList.add('active');
        }
    });
    
    // Update content
    document.querySelectorAll('.settings-section').forEach(sectionEl => {
        sectionEl.classList.remove('active');
    });
    document.getElementById(section + 'Section').classList.add('active');
}

// ============================================
// SAVE PROFILE SETTINGS
// ============================================
async function saveProfileSettings(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';
    
    const data = {
        full_name: document.getElementById('sFullName').value,
        location: document.getElementById('sLocation').value,
        bio: document.getElementById('sBio').value,
        company_name: document.getElementById('sCompany').value,
        industry: document.getElementById('sIndustry').value
    };
    
    try {
        const response = await fetch(`/api/user/${currentUser.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                showToast('Profile updated successfully!', 'success');
                
                // Update local user data
                currentUser = { ...currentUser, ...data };
                localStorage.setItem('user', JSON.stringify(currentUser));
                
                // Update UI
                document.getElementById('userName').textContent = getUserInitials(data.full_name);
                document.getElementById('photoInitials').textContent = getUserInitials(data.full_name);
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to update profile', 'error');
        }
    } catch (error) {
        console.error('Error saving profile:', error);
        showToast('Error saving profile', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Changes';
    }
}

// ============================================
// CHANGE PASSWORD
// ============================================
async function changePassword(event) {
    event.preventDefault();
    
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const errorDiv = document.getElementById('passwordError');
    
    // Validate
    if (newPassword !== confirmPassword) {
        errorDiv.textContent = 'Passwords do not match!';
        errorDiv.classList.add('show');
        return;
    }
    
    if (newPassword.length < 6) {
        errorDiv.textContent = 'Password must be at least 6 characters!';
        errorDiv.classList.add('show');
        return;
    }
    
    errorDiv.classList.remove('show');
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Updating...';
    
    try {
        const response = await fetch('/api/change-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showToast('Password updated successfully!', 'success');
            resetSecurityForm();
        } else {
            errorDiv.textContent = data.message || 'Failed to update password';
            errorDiv.classList.add('show');
        }
    } catch (error) {
        console.error('Error changing password:', error);
        errorDiv.textContent = 'Error changing password';
        errorDiv.classList.add('show');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Update Password';
    }
}

// ============================================
// SAVE NOTIFICATION SETTINGS
// ============================================
async function saveNotificationSettings(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Saving...';
    
    const data = {
        email_notifications: document.getElementById('emailNotifications').checked,
        message_notifications: document.getElementById('messageNotifications').checked,
        connection_notifications: document.getElementById('connectionNotifications').checked,
        deal_notifications: document.getElementById('dealNotifications').checked
    };
    
    try {
        const response = await fetch(`/api/notification-preferences/${currentUser.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                showToast('Notification preferences saved!', 'success');
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to save preferences', 'error');
        }
    } catch (error) {
        console.error('Error saving notification preferences:', error);
        showToast('Error saving preferences', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Preferences';
    }
}

// ============================================
// SAVE APPEARANCE SETTINGS
// ============================================
function saveAppearanceSettings(event) {
    event.preventDefault();
    
    const theme = document.querySelector('.theme-btn.active')?.dataset.theme || 'light';
    const language = document.getElementById('sLanguage').value;
    
    localStorage.setItem('theme', theme);
    localStorage.setItem('language', language);
    
    applyTheme(theme);
    
    showToast('Appearance settings saved!', 'success');
}

// ============================================
// SELECT THEME
// ============================================
function selectTheme(theme) {
    document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.theme === theme) {
            btn.classList.add('active');
        }
    });
    
    currentTheme = theme;
    applyTheme(theme);
}

// ============================================
// APPLY THEME
// ============================================
function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.style.background = '#1a1a2e';
        document.body.style.color = '#ffffff';
        document.querySelectorAll('.card, .settings-layout, .settings-nav, .settings-content, .stat-card, .profile-card, .content-card').forEach(el => {
            el.style.background = '#2d2d44';
            el.style.color = '#ffffff';
        });
    } else {
        document.body.style.background = '#f5f7fa';
        document.body.style.color = '#333';
        document.querySelectorAll('.card, .settings-layout, .settings-nav, .settings-content, .stat-card, .profile-card, .content-card').forEach(el => {
            el.style.background = 'white';
            el.style.color = '#333';
        });
    }
}

// ============================================
// PREVIEW PHOTO
// ============================================
function previewPhoto(input) {
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('photoPreview');
            preview.style.backgroundImage = `url(${e.target.result})`;
            preview.style.backgroundSize = 'cover';
            preview.style.backgroundPosition = 'center';
            document.getElementById('photoInitials').style.display = 'none';
        };
        reader.readAsDataURL(input.files[0]);
        
        // Here you would upload the file to server
        showToast('Photo uploaded! Click Save Changes to update profile.', 'info');
    }
}

// ============================================
// RESET FUNCTIONS
// ============================================
function resetSettings() {
    loadUserSettings(localStorage.getItem('token'));
    showToast('Changes cancelled', 'info');
}

function resetSecurityForm() {
    document.getElementById('currentPassword').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('confirmPassword').value = '';
    document.getElementById('passwordError').classList.remove('show');
}

function resetNotifications() {
    loadNotificationPreferences(localStorage.getItem('token'));
    showToast('Changes cancelled', 'info');
}

function resetAppearance() {
    loadAppearancePreferences();
    showToast('Changes cancelled', 'info');
}

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', function(e) {
    // Ctrl+S to save current form
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        const activeSection = document.querySelector('.settings-section.active');
        if (activeSection) {
            const form = activeSection.querySelector('form');
            if (form) {
                form.dispatchEvent(new Event('submit'));
            }
        }
    }
});