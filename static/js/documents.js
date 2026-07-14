// ============================================
// DOCUMENTS - Complete CRUD Functionality
// ============================================

let allDocuments = [];
let currentUser = null;
let deleteDocId = null;
let currentFilter = 'all';
let currentSearch = '';
let currentType = 'all';
let currentSort = 'newest';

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
    
    // Load documents
    loadDocuments(token);
});

// ============================================
// LOAD DOCUMENTS
// ============================================
async function loadDocuments(token) {
    try {
        const response = await fetch(`/api/documents/user/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                allDocuments = data.data || [];
                renderDocuments(allDocuments);
                updateStats(allDocuments);
            }
        }
    } catch (error) {
        console.error('Error loading documents:', error);
        document.getElementById('documentsGrid').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Error Loading Documents</h3>
                <p>Please try again later</p>
            </div>
        `;
    }
}

// ============================================
// RENDER DOCUMENTS
// ============================================
function renderDocuments(documents) {
    const grid = document.getElementById('documentsGrid');
    
    if (!documents || documents.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-file-pdf"></i>
                <h3>No Documents Found</h3>
                <p>Upload your first document to get started</p>
                <button class="btn-upload" style="margin-top: 16px; display: inline-flex;" onclick="openUploadModal()">
                    <i class="fas fa-upload"></i> Upload Document
                </button>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = documents.map(doc => {
        const icon = getFileIcon(doc.file_type);
        const size = formatFileSize(doc.file_size);
        const date = new Date(doc.created_at).toLocaleDateString();
        const isShared = doc.shared_with && doc.shared_with.length > 0;
        const isProcessing = doc.status === 'processing';
        const isArchived = doc.status === 'archived';
        
        return `
            <div class="document-item" onclick="viewDocument('${doc.id}')">
                <div class="doc-icon ${icon.class}">
                    <i class="${icon.icon}"></i>
                </div>
                <div class="doc-info">
                    <div class="doc-name">${doc.document_name}</div>
                    <div class="doc-meta">
                        <span class="type">${doc.document_type.replace('_', ' ').toUpperCase()}</span>
                        <span>${size}</span>
                        <span>Modified ${date}</span>
                        ${isShared ? '<span class="shared-badge"><i class="fas fa-share-alt"></i> Shared</span>' : ''}
                        ${isProcessing ? '<span class="processing-badge"><i class="fas fa-spinner fa-spin"></i> Processing</span>' : ''}
                        ${isArchived ? '<span style="color: #999;">Archived</span>' : ''}
                    </div>
                </div>
                <div class="doc-actions">
                    <button class="btn-share" onclick="event.stopPropagation(); openShareModal('${doc.id}')">
                        <i class="fas fa-share-alt"></i>
                    </button>
                    <button class="btn-download" onclick="event.stopPropagation(); downloadDocument('${doc.id}')">
                        <i class="fas fa-download"></i>
                    </button>
                    <button class="btn-delete" onclick="event.stopPropagation(); confirmDelete('${doc.id}', '${doc.document_name}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// ============================================
// GET FILE ICON
// ============================================
function getFileIcon(fileType) {
    const icons = {
        'pdf': { icon: 'fas fa-file-pdf', class: 'pdf' },
        'docx': { icon: 'fas fa-file-word', class: 'word' },
        'doc': { icon: 'fas fa-file-word', class: 'word' },
        'xlsx': { icon: 'fas fa-file-excel', class: 'excel' },
        'xls': { icon: 'fas fa-file-excel', class: 'excel' },
        'pptx': { icon: 'fas fa-file-powerpoint', class: 'ppt' },
        'ppt': { icon: 'fas fa-file-powerpoint', class: 'ppt' },
        'txt': { icon: 'fas fa-file-alt', class: 'other' }
    };
    return icons[fileType] || { icon: 'fas fa-file', class: 'other' };
}

// ============================================
// FORMAT FILE SIZE
// ============================================
function formatFileSize(bytes) {
    if (!bytes) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(1) + ' ' + sizes[i];
}

// ============================================
// UPDATE STATS
// ============================================
function updateStats(documents) {
    const total = documents.length;
    const shared = documents.filter(d => d.shared_with && d.shared_with.length > 0).length;
    const processing = documents.filter(d => d.status === 'processing').length;
    
    document.getElementById('totalDocuments').textContent = total;
    document.getElementById('sharedDocuments').textContent = shared;
    document.getElementById('processingDocuments').textContent = processing;
    
    // Calculate storage
    const totalSize = documents.reduce((sum, d) => sum + (d.file_size || 0), 0);
    const usedMB = totalSize / (1024 * 1024);
    document.getElementById('storageUsed').textContent = usedMB.toFixed(1) + ' MB';
    
    // Update progress (assuming 100MB limit)
    const progress = Math.min((usedMB / 100) * 100, 100);
    document.getElementById('storageProgress').style.width = progress + '%';
}

// ============================================
// SEARCH DOCUMENTS
// ============================================
function searchDocuments() {
    const input = document.getElementById('docSearch');
    currentSearch = input.value.toLowerCase().trim();
    applyFilters();
}

// ============================================
// FILTER DOCUMENTS
// ============================================
function filterDocuments(filter) {
    currentFilter = filter;
    
    // Update active button
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.textContent.toLowerCase().includes(filter)) {
            btn.classList.add('active');
        }
    });
    
    applyFilters();
}

// ============================================
// FILTER BY TYPE
// ============================================
function filterByType() {
    currentType = document.getElementById('filterType').value;
    applyFilters();
}

// ============================================
// SORT DOCUMENTS
// ============================================
function sortDocuments() {
    currentSort = document.getElementById('sortBy').value;
    applyFilters();
}

// ============================================
// APPLY ALL FILTERS
// ============================================
function applyFilters() {
    let filtered = [...allDocuments];
    
    // Filter by search
    if (currentSearch) {
        filtered = filtered.filter(d => 
            d.document_name.toLowerCase().includes(currentSearch) ||
            d.document_type.toLowerCase().includes(currentSearch) ||
            (d.description && d.description.toLowerCase().includes(currentSearch))
        );
    }
    
    // Filter by type
    if (currentType !== 'all') {
        filtered = filtered.filter(d => d.document_type === currentType);
    }
    
    // Filter by quick access
    if (currentFilter === 'recent') {
        filtered = filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 10);
    } else if (currentFilter === 'shared') {
        filtered = filtered.filter(d => d.shared_with && d.shared_with.length > 0);
    } else if (currentFilter === 'trash') {
        filtered = filtered.filter(d => d.status === 'archived');
    } else {
        filtered = filtered.filter(d => d.status !== 'archived');
    }
    
    // Sort
    switch(currentSort) {
        case 'newest':
            filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
        case 'oldest':
            filtered.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            break;
        case 'name':
            filtered.sort((a, b) => a.document_name.localeCompare(b.document_name));
            break;
        case 'size':
            filtered.sort((a, b) => (b.file_size || 0) - (a.file_size || 0));
            break;
    }
    
    renderDocuments(filtered);
}

// ============================================
// UPLOAD DOCUMENT
// ============================================
async function uploadDocument(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Uploading...';
    
    const fileInput = document.getElementById('fileInput');
    const file = fileInput.files[0];
    
    if (!file) {
        showToast('Please select a file', 'error');
        btn.disabled = false;
        btn.innerHTML = 'Upload Document';
        return;
    }
    
    // Create FormData for file upload
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_id', currentUser.id);
    formData.append('document_name', document.getElementById('docName').value);
    formData.append('document_type', document.getElementById('docType').value);
    formData.append('description', document.getElementById('docDescription').value);
    formData.append('is_confidential', document.getElementById('docConfidential').checked);
    
    try {
        const response = await fetch('/api/documents/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                showToast('Document uploaded successfully!', 'success');
                closeUploadModal();
                loadDocuments(token);
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to upload document', 'error');
        }
    } catch (error) {
        console.error('Error uploading document:', error);
        showToast('Error uploading document', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Upload Document';
    }
}

// ============================================
// HANDLE FILE SELECT
// ============================================
function handleFileSelect(input) {
    const file = input.files[0];
    if (!file) return;
    
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('fileSize').textContent = formatFileSize(file.size);
    document.getElementById('fileInfo').style.display = 'block';
    document.getElementById('fileDropArea').style.borderColor = '#667eea';
}

// ============================================
// OPEN UPLOAD MODAL
// ============================================
function openUploadModal() {
    document.getElementById('uploadForm').reset();
    document.getElementById('fileInfo').style.display = 'none';
    document.getElementById('fileDropArea').style.borderColor = '#e1e5ea';
    document.getElementById('uploadModal').classList.add('show');
}

function closeUploadModal() {
    document.getElementById('uploadModal').classList.remove('show');
}

// ============================================
// SHARE DOCUMENT
// ============================================
function openShareModal(docId) {
    document.getElementById('shareDocId').value = docId;
    document.getElementById('shareForm').reset();
    document.getElementById('shareModal').classList.add('show');
}

function closeShareModal() {
    document.getElementById('shareModal').classList.remove('show');
}

async function shareDocument(event) {
    event.preventDefault();
    
    const token = localStorage.getItem('token');
    const docId = document.getElementById('shareDocId').value;
    const userEmail = document.getElementById('shareUserEmail').value;
    const accessType = document.getElementById('shareAccessType').value;
    const message = document.getElementById('shareMessage').value;
    
    const btn = event.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Sharing...';
    
    try {
        const response = await fetch('/api/documents/share', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                document_id: docId,
                user_email: userEmail,
                access_type: accessType,
                message: message
            })
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                showToast('Document shared successfully!', 'success');
                closeShareModal();
                loadDocuments(token);
            }
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to share document', 'error');
        }
    } catch (error) {
        console.error('Error sharing document:', error);
        showToast('Error sharing document', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Share Document';
    }
}

// ============================================
// DOWNLOAD DOCUMENT
// ============================================
function downloadDocument(docId) {
    const token = localStorage.getItem('token');
    window.open(`/api/documents/download/${docId}?token=${token}`, '_blank');
}

// ============================================
// CONFIRM DELETE
// ============================================
function confirmDelete(docId, docName) {
    deleteDocId = docId;
    document.getElementById('deleteDocName').textContent = docName;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    deleteDocId = null;
}

async function confirmDelete() {
    if (!deleteDocId) return;
    
    const token = localStorage.getItem('token');
    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.innerHTML = 'Deleting...';
    
    try {
        const response = await fetch(`/api/documents/${deleteDocId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            showToast('Document deleted successfully!', 'success');
            closeDeleteModal();
            loadDocuments(token);
        } else {
            const error = await response.json();
            showToast(error.message || 'Failed to delete document', 'error');
        }
    } catch (error) {
        console.error('Error deleting document:', error);
        showToast('Error deleting document', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Delete';
    }
}

// ============================================
// VIEW DOCUMENT
// ============================================
function viewDocument(docId) {
    const token = localStorage.getItem('token');
    window.open(`/api/documents/view/${docId}?token=${token}`, '_blank');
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
// DRAG AND DROP FILE UPLOAD
// ============================================
const dropArea = document.getElementById('fileDropArea');
if (dropArea) {
    dropArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        this.classList.add('dragover');
    });
    
    dropArea.addEventListener('dragleave', function(e) {
        e.preventDefault();
        this.classList.remove('dragover');
    });
    
    dropArea.addEventListener('drop', function(e) {
        e.preventDefault();
        this.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            document.getElementById('fileInput').files = files;
            handleFileSelect(document.getElementById('fileInput'));
        }
    });
}