// ============================================
// HELP & SUPPORT - Complete Functionality
// ============================================

let currentUser = null;

// ============================================
// FAQ DATA
// ============================================
const faqs = [
    {
        id: 1,
        question: "How do I connect with investors?",
        answer: "You can browse our investor directory and send connection requests. Once an investor accepts, you can start messaging them directly through our platform. To get started, go to the 'Find Startups' page and click on any investor profile."
    },
    {
        id: 2,
        question: "What should I include in my startup profile?",
        answer: "Your startup profile should include a compelling pitch, funding needs, team information, market opportunity, and any traction or metrics that demonstrate your progress. A complete profile increases your chances of attracting investors."
    },
    {
        id: 3,
        question: "How do I share documents securely?",
        answer: "You can upload documents to your secure document vault and selectively share them with connected investors. All documents are encrypted and access-controlled. Go to the 'Documents' section in your portfolio to manage your documents."
    },
    {
        id: 4,
        question: "How does the video calling feature work?",
        answer: "Video calling is integrated directly into our messaging system. Simply click the video or phone icon in any chat window to start a call. Calls are secure and encrypted, requiring no additional software installation."
    },
    {
        id: 5,
        question: "Can I edit my profile after creating it?",
        answer: "Yes, absolutely! You can edit your profile anytime by going to 'Settings' > 'Profile Settings'. All changes are saved instantly to your profile."
    },
    {
        id: 6,
        question: "What are the different investment stages?",
        answer: "We support various investment stages including Pre-Seed, Seed, Series A, Series B, Series C, and Growth. Each stage represents a different level of company maturity and funding requirements."
    },
    {
        id: 7,
        question: "How do I reset my password?",
        answer: "To reset your password, go to the login page and click 'Forgot Password'. You'll receive a password reset link via email. Follow the link to create a new password."
    },
    {
        id: 8,
        question: "Is my data secure on this platform?",
        answer: "Yes, we take data security very seriously. All data is encrypted in transit and at rest. We use industry-standard security practices to protect your information."
    }
];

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
    
    // Render FAQs
    renderFAQs(faqs);
});

// ============================================
// RENDER FAQS
// ============================================
function renderFAQs(faqList) {
    const container = document.getElementById('faqList');
    
    if (!faqList || faqList.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="text-align: center; padding: 40px;">
                <i class="fas fa-search" style="font-size: 48px; color: #ddd; margin-bottom: 16px;"></i>
                <h3 style="color: #333;">No results found</h3>
                <p style="color: #999;">Try different keywords or browse our categories</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = faqList.map(faq => `
        <div class="faq-item" data-id="${faq.id}" onclick="toggleFAQ(${faq.id})">
            <div class="faq-question">
                <span>${faq.question}</span>
                <i class="fas fa-chevron-down"></i>
            </div>
            <div class="faq-answer">${faq.answer}</div>
        </div>
    `).join('');
}

// ============================================
// TOGGLE FAQ
// ============================================
function toggleFAQ(faqId) {
    const item = document.querySelector(`.faq-item[data-id="${faqId}"]`);
    if (!item) return;
    
    // Close other FAQs
    document.querySelectorAll('.faq-item').forEach(el => {
        if (el !== item) {
            el.classList.remove('active');
        }
    });
    
    // Toggle this FAQ
    item.classList.toggle('active');
}

// ============================================
// SEARCH HELP
// ============================================
function searchHelp(query) {
    query = query.toLowerCase().trim();
    
    if (!query) {
        renderFAQs(faqs);
        return;
    }
    
    const filtered = faqs.filter(faq => 
        faq.question.toLowerCase().includes(query) ||
        faq.answer.toLowerCase().includes(query)
    );
    
    renderFAQs(filtered);
}

// ============================================
// OPEN DOCUMENTATION
// ============================================
function openDocs() {
    showToast('📚 Documentation page coming soon!', 'info');
    // You can redirect to a documentation page later
    // window.location.href = '/docs';
}

// ============================================
// START LIVE CHAT
// ============================================
function startLiveChat() {
    showToast('💬 Starting live chat...', 'info');
    // Redirect to messages page with support user
    // window.location.href = '/messages?user=support';
    
    // For now, open a new chat with support
    const supportUserId = 'support'; // You can create a support user
    window.location.href = `/messages?user=${supportUserId}`;
}

// ============================================
// OPEN CONTACT FORM
// ============================================
function openContactForm() {
    document.getElementById('contactModal').classList.add('show');
}

// ============================================
// CLOSE CONTACT MODAL
// ============================================
function closeContactModal() {
    document.getElementById('contactModal').classList.remove('show');
    document.getElementById('contactForm').reset();
}

// ============================================
// SUBMIT SUPPORT TICKET
// ============================================
async function submitSupportTicket(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Submitting...';
    
    const data = {
        user_id: currentUser.id,
        subject: document.getElementById('ticketSubject').value,
        category: document.getElementById('ticketCategory').value,
        message: document.getElementById('ticketMessage').value,
        priority: document.getElementById('ticketPriority').value,
        status: 'open'
    };
    
    try {
        const response = await fetch('/api/support/ticket', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                showToast('✅ Support ticket submitted successfully! We\'ll get back to you soon.', 'success');
                closeContactModal();
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to submit ticket', 'error');
        }
    } catch (error) {
        console.error('Error submitting ticket:', error);
        showToast('Error submitting ticket. Please try again.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Submit Ticket';
    }
}

// ============================================
// CLICK OUTSIDE MODAL TO CLOSE
// ============================================
document.getElementById('contactModal').addEventListener('click', function(e) {
    if (e.target === this) {
        closeContactModal();
    }
});

// ============================================
// KEYBOARD SHORTCUTS
// ============================================
document.addEventListener('keydown', function(e) {
    // Ctrl+F to focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        document.getElementById('helpSearch').focus();
    }
    
    // Escape to close modal
    if (e.key === 'Escape') {
        closeContactModal();
    }
});

// ============================================
// EXPAND FIRST FAQ BY DEFAULT
// ============================================
setTimeout(() => {
    const firstFaq = document.querySelector('.faq-item');
    if (firstFaq) {
        firstFaq.classList.add('active');
    }
}, 500);