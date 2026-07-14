// ============================================
// LOGIN PAGE - Complete Functionality
// ============================================

const API_BASE_URL = window.location.origin;
let selectedUserType = 'entrepreneur';
let isSubmitting = false;

// ============================================
// TAB SWITCHING
// ============================================
function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tab) {
            btn.classList.add('active');
        }
    });
    
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tab + 'Tab').classList.add('active');
    hideMessage();
}

// ============================================
// USER TYPE SELECTION
// ============================================
function selectUserType(type) {
    selectedUserType = type;
    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.type === type) {
            btn.classList.add('active');
        }
    });
}

// ============================================
// SHOW/HIDE MESSAGE
// ============================================
function showMessage(message, type = 'info') {
    const msgDiv = document.getElementById('message');
    msgDiv.textContent = message;
    msgDiv.className = 'message show ' + type;
}

function hideMessage() {
    const msgDiv = document.getElementById('message');
    msgDiv.className = 'message';
    msgDiv.textContent = '';
}

// ============================================
// LOGIN HANDLER - FIXED
// ============================================
async function handleLogin(event) {
    event.preventDefault();
    
    if (isSubmitting) return;
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const rememberMe = document.getElementById('rememberMe').checked;
    
    console.log('📝 Login attempt:', { email, userType: selectedUserType });
    
    if (!email || !password) {
        showMessage('Please fill in all fields', 'error');
        return;
    }
    
    // Show loading state
    isSubmitting = true;
    const loginBtn = document.getElementById('loginBtn');
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner"></span> Signing in...';
    hideMessage();
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: password,
                userType: selectedUserType
            })
        });
        
        console.log('📥 Response status:', response.status);
        
        // Get response text first for debugging
        const responseText = await response.text();
        console.log('📄 Response text:', responseText);
        
        let data;
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            console.error('❌ Failed to parse JSON:', e);
            showMessage('❌ Server returned invalid response', 'error');
            resetLoginButton();
            return;
        }
        
        if (data.success) {
            // Store token and user data
            localStorage.setItem('token', data.data.token);
            localStorage.setItem('user', JSON.stringify(data.data.user));
            if (rememberMe) {
                localStorage.setItem('rememberMe', 'true');
            }
            
            console.log('✅ Login successful!', data.data.user);
            showMessage('✅ Login successful! Redirecting...', 'success');
            
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 1000);
        } else {
            // Handle specific error messages
            let errorMsg = data.message || 'Login failed. Please try again.';
            console.error('❌ Login failed:', errorMsg);
            
            if (errorMsg.includes('Invalid credentials')) {
                errorMsg = '❌ Invalid email or password. Please try again.';
            } else if (errorMsg.includes('Invalid user type')) {
                errorMsg = `❌ You are registered as a different user type. Please select the correct option.`;
            }
            
            showMessage(errorMsg, 'error');
            resetLoginButton();
        }
    } catch (error) {
        console.error('❌ Login fetch error:', error);
        showMessage('❌ Connection error. Please check your internet connection.', 'error');
        resetLoginButton();
    }
}

function resetLoginButton() {
    isSubmitting = false;
    const loginBtn = document.getElementById('loginBtn');
    loginBtn.disabled = false;
    loginBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
}

// ============================================
// SIGNUP HANDLER
// ============================================
async function handleSignup(event) {
    event.preventDefault();
    
    if (isSubmitting) return;
    
    const fullName = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const userType = document.getElementById('signupUserType').value;
    const companyName = document.getElementById('signupCompany').value.trim();
    const industry = document.getElementById('signupIndustry').value.trim();
    
    console.log('📝 Signup attempt:', { email, fullName, userType });
    
    if (!fullName || !email || !password) {
        showMessage('Please fill in all required fields', 'error');
        return;
    }
    
    if (password.length < 6) {
        showMessage('Password must be at least 6 characters', 'error');
        return;
    }
    
    if (!email.includes('@') || !email.includes('.')) {
        showMessage('Please enter a valid email address', 'error');
        return;
    }
    
    isSubmitting = true;
    const signupBtn = document.getElementById('signupBtn');
    signupBtn.disabled = true;
    signupBtn.innerHTML = '<span class="spinner"></span> Creating account...';
    hideMessage();
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: password,
                fullName: fullName,
                userType: userType,
                companyName: companyName,
                industry: industry,
                bio: '',
                location: ''
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showMessage('✅ Account created successfully! Please login.', 'success');
            document.getElementById('signupForm').reset();
            
            setTimeout(() => {
                switchTab('login');
                document.getElementById('loginEmail').value = email;
                document.getElementById('loginPassword').value = '';
                resetSignupButton();
                isSubmitting = false;
                selectUserType(userType);
                showMessage('Account created! Please sign in.', 'success');
            }, 2000);
        } else {
            let errorMsg = data.message || 'Signup failed. Please try again.';
            if (errorMsg.includes('Duplicate') || errorMsg.includes('already registered')) {
                errorMsg = 'This email is already registered. Please login instead.';
            }
            showMessage('❌ ' + errorMsg, 'error');
            resetSignupButton();
        }
    } catch (error) {
        console.error('Signup error:', error);
        showMessage('❌ Connection error. Please check your internet connection.', 'error');
        resetSignupButton();
    }
}

function resetSignupButton() {
    isSubmitting = false;
    const signupBtn = document.getElementById('signupBtn');
    signupBtn.disabled = false;
    signupBtn.innerHTML = '<i class="fas fa-user-plus"></i> Create Account';
}

// ============================================
// DEMO ACCOUNTS
// ============================================
function loadDemo(type) {
    // Show loading state
    document.querySelectorAll('.demo-btn').forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.6';
    });
    
    // Set demo credentials
    if (type === 'entrepreneur') {
        document.getElementById('loginEmail').value = 'entrepreneur@demo.com';
        document.getElementById('loginPassword').value = 'demo123';
        selectUserType('entrepreneur');
        showMessage('✅ Loading Entrepreneur Demo account...', 'info');
    } else {
        document.getElementById('loginEmail').value = 'investor@demo.com';
        document.getElementById('loginPassword').value = 'demo123';
        selectUserType('investor');
        showMessage('✅ Loading Investor Demo account...', 'info');
    }
    
    // Auto-submit after 1 second
    setTimeout(() => {
        console.log('🚀 Auto-submitting login form...');
        document.getElementById('loginForm').dispatchEvent(new Event('submit'));
        document.querySelectorAll('.demo-btn').forEach(btn => {
            btn.disabled = false;
            btn.style.opacity = '1';
        });
    }, 1000);
}

// ============================================
// CHECK IF ALREADY LOGGED IN
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    console.log('✅ Login.js loaded');
    console.log('📍 API URL:', API_BASE_URL);
    
    const token = localStorage.getItem('token');
    if (token) {
        console.log('🔑 Token found, verifying...');
        fetch(`${API_BASE_URL}/api/verify`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        }).then(response => {
            if (response.ok) {
                console.log('✅ Token valid, redirecting to dashboard');
                window.location.href = '/dashboard';
            } else {
                console.log('❌ Token invalid, clearing...');
                localStorage.removeItem('token');
                localStorage.removeItem('user');
            }
        }).catch(() => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        });
    }
});

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        hideMessage();
    }
});