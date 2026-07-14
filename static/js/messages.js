// ============================================
// CHECK FOR AUTO-OPEN CHAT
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    const token = checkAuth();
    if (!token) return;
    
    currentUser = getCurrentUser();
    
    // Update user badge
    if (currentUser.full_name) {
        document.getElementById('userName').textContent = getUserInitials(currentUser.full_name);
    }
    
    // Check if coming from discover-startups with user parameter
    const urlParams = new URLSearchParams(window.location.search);
    const userId = urlParams.get('user');
    
    // Also check localStorage for chat user
    const storedUserId = localStorage.getItem('openChatUserId');
    const storedUserName = localStorage.getItem('openChatUserName');
    
    // Connect to Socket.IO
    connectSocket(token);
    
    // Load conversations
    loadConversations(token);
    
    // Auto-open chat if user ID is provided
    if (userId) {
        setTimeout(() => {
            openConversation(userId);
        }, 1500);
    } else if (storedUserId) {
        setTimeout(() => {
            openConversation(storedUserId);
            // Clear after opening
            localStorage.removeItem('openChatUserId');
            localStorage.removeItem('openChatUserName');
        }, 1500);
    }
});


// ============================================
// MESSAGES - Complete Functionality
// ============================================

let socket = null;
let currentUser = null;
let currentChatUser = null;
let currentConversationId = null;
let isCallActive = false;
let peerConnection = null;
let localStream = null;
let remoteStream = null;
let incomingCallData = null;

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
    
    // Connect to Socket.IO
    connectSocket(token);
    
    // Load conversations
    loadConversations(token);
});

// ============================================
// SOCKET.IO CONNECTION
// ============================================
function connectSocket(token) {
    socket = io('http://localhost:5000', {
        query: { token: token }
    });
    
    socket.on('connect', function() {
        console.log('✅ Socket connected');
    });
    
    socket.on('connection_success', function(data) {
        console.log('✅ Socket authenticated:', data);
    });
    
    socket.on('new_message', function(data) {
        console.log('📨 New message received:', data);
        // Add message to chat
        if (currentChatUser && data.sender_id === currentChatUser.id) {
            addMessageToChat(data, 'received');
            markAsRead(data.sender_id);
        }
        // Update conversation list
        loadConversations(localStorage.getItem('token'));
    });
    
    socket.on('message_sent', function(data) {
        console.log('✅ Message sent:', data);
    });
    
    socket.on('message_error', function(data) {
        console.error('❌ Message error:', data);
        showToast(data.message || 'Failed to send message', 'error');
    });
    
    socket.on('user_typing', function(data) {
        const typingIndicator = document.getElementById('typingIndicator');
        if (data.is_typing && data.user_id === currentChatUser?.id) {
            typingIndicator.textContent = `${currentChatUser.full_name} is typing...`;
            typingIndicator.classList.add('show');
        } else {
            typingIndicator.classList.remove('show');
        }
    });
    
    socket.on('messages_read', function(data) {
        // Update read status in UI
        document.querySelectorAll('.message.sent').forEach(msg => {
            if (!msg.querySelector('.read-status')) {
                const time = msg.querySelector('.time');
                if (time) {
                    const readSpan = document.createElement('span');
                    readSpan.className = 'read-status';
                    readSpan.textContent = ' ✓✓ Read';
                    readSpan.style.color = '#28a745';
                    readSpan.style.fontSize = '11px';
                    readSpan.style.marginLeft = '4px';
                    time.appendChild(readSpan);
                }
            }
        });
    });
    
    // Incoming call
    socket.on('incoming_call', function(data) {
        incomingCallData = data;
        document.getElementById('incomingCallerName').textContent = data.caller_name;
        document.getElementById('incomingCallType').textContent = 
            `${data.call_type === 'video' ? '📹 Video' : '🎵 Audio'} call from ${data.caller_name}`;
        document.getElementById('incomingCallModal').classList.add('show');
    });
    
    socket.on('call_response', function(data) {
        if (data.accepted) {
            startCallSession(data.room_id);
        } else {
            showToast('Call rejected', 'error');
            document.getElementById('callModal').classList.remove('show');
        }
    });
    
    socket.on('webrtc_offer', handleWebRTCOffer);
    socket.on('webrtc_answer', handleWebRTCAnswer);
    socket.on('webrtc_ice_candidate', handleWebRTCIceCandidate);
    
    socket.on('disconnect', function() {
        console.log('❌ Socket disconnected');
    });
}

// ============================================
// LOAD CONVERSATIONS
// ============================================
async function loadConversations(token) {
    try {
        const response = await fetch(`/api/messages/${currentUser.id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                renderConversations(data.data);
            }
        }
    } catch (error) {
        console.error('Error loading conversations:', error);
    }
}

// ============================================
// RENDER CONVERSATIONS
// ============================================
function renderConversations(conversations) {
    const container = document.getElementById('chatList');
    
    if (!conversations || conversations.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 40px 20px; text-align: center; color: #999;">
                <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px; color: #ddd;"></i>
                <p>No conversations yet</p>
                <p style="font-size: 13px;">Start connecting with investors or entrepreneurs</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = conversations.map(conv => {
        const initials = getUserInitials(conv.other_user_name);
        const isActive = currentChatUser && currentChatUser.id === conv.other_user_id;
        const unread = conv.unread_count || 0;
        
        return `
            <div class="chat-item ${isActive ? 'active' : ''}" onclick="openConversation('${conv.other_user_id}')">
                <div class="chat-avatar">${initials}</div>
                <div class="chat-info">
                    <h4>${conv.other_user_name}</h4>
                    <div class="last-message">${conv.content || 'No messages'}</div>
                </div>
                <div class="chat-meta">
                    <span class="time">${formatTimeAgo(conv.created_at)}</span>
                    ${unread > 0 ? `<span class="unread">${unread}</span>` : ''}
                </div>
                <span class="online-status online"></span>
            </div>
        `;
    }).join('');
}

// ============================================
// OPEN CONVERSATION
// ============================================
async function openConversation(userId) {
    const token = localStorage.getItem('token');
    
    // Get user details
    const response = await fetch(`/api/user/${userId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (response.ok) {
        const data = await response.json();
        if (data.success) {
            currentChatUser = data.data.user;
            document.getElementById('chatUserName').textContent = currentChatUser.full_name;
            document.getElementById('chatAvatar').textContent = getUserInitials(currentChatUser.full_name);
            document.getElementById('chatArea').classList.add('active');
            document.getElementById('emptyChat').style.display = 'none';
            document.getElementById('activeChat').style.display = 'flex';
            
            // Load messages
            loadConversation(token);
            
            // Mark as read
            markAsRead(userId);
        }
    }
}

// ============================================
// LOAD CONVERSATION
// ============================================
async function loadConversation(token) {
    try {
        const response = await fetch(
            `/api/messages/conversation/${currentUser.id}/${currentChatUser.id}`,
            { headers: { 'Authorization': `Bearer ${token}` } }
        );
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                renderMessages(data.data);
            }
        }
    } catch (error) {
        console.error('Error loading conversation:', error);
    }
}

// ============================================
// RENDER MESSAGES
// ============================================
function renderMessages(messages) {
    const container = document.getElementById('chatMessages');
    container.innerHTML = '';
    
    if (!messages || messages.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; color: #999; padding: 40px 0;">
                <p>No messages yet</p>
                <p style="font-size: 13px;">Say hello to ${currentChatUser.full_name}</p>
            </div>
        `;
        return;
    }
    
    messages.forEach(msg => {
        const isSent = msg.sender_id === currentUser.id;
        addMessageToChat(msg, isSent ? 'sent' : 'received');
    });
    
    // Scroll to bottom
    container.scrollTop = container.scrollHeight;
}

// ============================================
// ADD MESSAGE TO CHAT
// ============================================
function addMessageToChat(message, type) {
    const container = document.getElementById('chatMessages');
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.dataset.id = message.id;
    
    const time = new Date(message.created_at);
    const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
        <div class="bubble">${message.content}</div>
        <div class="time">${timeStr}</div>
    `;
    
    container.appendChild(messageDiv);
    container.scrollTop = container.scrollHeight;
}

// ============================================
// SEND MESSAGE
// ============================================
function sendMessage() {
    const input = document.getElementById('messageInput');
    const content = input.value.trim();
    
    if (!content || !currentChatUser) return;
    
    // Send via socket
    socket.emit('send_message', {
        receiver_id: currentChatUser.id,
        content: content,
        message_type: 'text'
    });
    
    // Add to UI immediately
    addMessageToChat({
        id: 'temp_' + Date.now(),
        sender_id: currentUser.id,
        content: content,
        created_at: new Date().toISOString()
    }, 'sent');
    
    input.value = '';
}

// ============================================
// TYPING INDICATOR
// ============================================
let typingTimeout = null;

function startTyping() {
    if (currentChatUser) {
        socket.emit('typing', {
            receiver_id: currentChatUser.id,
            is_typing: true
        });
        clearTimeout(typingTimeout);
    }
}

function stopTyping() {
    if (currentChatUser) {
        typingTimeout = setTimeout(() => {
            socket.emit('typing', {
                receiver_id: currentChatUser.id,
                is_typing: false
            });
        }, 1000);
    }
}

// ============================================
// MARK AS READ
// ============================================
function markAsRead(senderId) {
    socket.emit('mark_as_read', { sender_id: senderId });
}

// ============================================
// SEARCH CHATS
// ============================================
function searchChats(query) {
    const items = document.querySelectorAll('.chat-item');
    query = query.toLowerCase();
    
    items.forEach(item => {
        const name = item.querySelector('h4')?.textContent?.toLowerCase() || '';
        const lastMsg = item.querySelector('.last-message')?.textContent?.toLowerCase() || '';
        
        if (name.includes(query) || lastMsg.includes(query)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
}

// ============================================
// FORMAT TIME AGO
// ============================================
function formatTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h';
    if (diff < 604800) return Math.floor(diff / 86400) + 'd';
    return date.toLocaleDateString();
}

// ============================================
// CALL FUNCTIONS
// ============================================
function startCall(type) {
    if (!currentChatUser) {
        showToast('Select a contact first', 'error');
        return;
    }
    
    socket.emit('start_call', {
        receiver_id: currentChatUser.id,
        call_type: type
    });
    
    document.getElementById('callModal').classList.add('show');
    document.getElementById('callUserName').textContent = `Calling ${currentChatUser.full_name}...`;
    document.getElementById('callStatus').textContent = 'Connecting...';
}

function acceptCall() {
    document.getElementById('incomingCallModal').classList.remove('show');
    
    if (incomingCallData) {
        socket.emit('call_response', {
            caller_id: incomingCallData.caller_id,
            accepted: true,
            room_id: incomingCallData.room_id
        });
        
        document.getElementById('callModal').classList.add('show');
        document.getElementById('callUserName').textContent = incomingCallData.caller_name;
        document.getElementById('callStatus').textContent = 'Connecting...';
        
        startCallSession(incomingCallData.room_id);
    }
}

function rejectCall() {
    document.getElementById('incomingCallModal').classList.remove('show');
    
    if (incomingCallData) {
        socket.emit('call_response', {
            caller_id: incomingCallData.caller_id,
            accepted: false,
            room_id: incomingCallData.room_id
        });
    }
}

function startCallSession(roomId) {
    // Initialize WebRTC
    const configuration = {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' }
        ]
    };
    
    peerConnection = new RTCPeerConnection(configuration);
    
    // Get local media
    const constraints = {
        audio: true,
        video: document.getElementById('incomingCallType')?.textContent?.includes('Video') || false
    };
    
    navigator.mediaDevices.getUserMedia(constraints)
        .then(stream => {
            localStream = stream;
            document.getElementById('localVideo').srcObject = stream;
            
            stream.getTracks().forEach(track => {
                peerConnection.addTrack(track, stream);
            });
        })
        .catch(error => {
            console.error('Error getting media:', error);
            showToast('Failed to access camera/microphone', 'error');
        });
    
    // Handle remote stream
    peerConnection.ontrack = (event) => {
        remoteStream = event.streams[0];
        document.getElementById('remoteVideo').srcObject = remoteStream;
        document.getElementById('callStatus').textContent = 'Connected';
    };
    
    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('webrtc_ice_candidate', {
                target_id: currentChatUser?.id || incomingCallData?.caller_id,
                candidate: event.candidate
            });
        }
    };
    
    // Create offer if caller
    if (incomingCallData) {
        peerConnection.createOffer()
            .then(offer => {
                return peerConnection.setLocalDescription(offer);
            })
            .then(() => {
                socket.emit('webrtc_offer', {
                    target_id: incomingCallData.caller_id,
                    offer: peerConnection.localDescription
                });
            })
            .catch(error => {
                console.error('Error creating offer:', error);
            });
    }
}

function handleWebRTCOffer(data) {
    if (!peerConnection) return;
    
    const offer = data.offer;
    peerConnection.setRemoteDescription(new RTCSessionDescription(offer))
        .then(() => {
            return peerConnection.createAnswer();
        })
        .then(answer => {
            return peerConnection.setLocalDescription(answer);
        })
        .then(() => {
            socket.emit('webrtc_answer', {
                target_id: data.from,
                answer: peerConnection.localDescription
            });
        })
        .catch(error => {
            console.error('Error handling offer:', error);
        });
}

function handleWebRTCAnswer(data) {
    if (!peerConnection) return;
    
    peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer))
        .catch(error => {
            console.error('Error setting answer:', error);
        });
}

function handleWebRTCIceCandidate(data) {
    if (!peerConnection) return;
    
    peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate))
        .catch(error => {
            console.error('Error adding ICE candidate:', error);
        });
}

function toggleMute() {
    if (localStream) {
        const audioTrack = localStream.getAudioTracks()[0];
        if (audioTrack) {
            audioTrack.enabled = !audioTrack.enabled;
            const btn = document.getElementById('muteBtn');
            btn.innerHTML = audioTrack.enabled ? '<i class="fas fa-microphone"></i>' : '<i class="fas fa-microphone-slash"></i>';
        }
    }
}

function toggleVideo() {
    if (localStream) {
        const videoTrack = localStream.getVideoTracks()[0];
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            const btn = document.getElementById('videoBtn');
            btn.innerHTML = videoTrack.enabled ? '<i class="fas fa-video"></i>' : '<i class="fas fa-video-slash"></i>';
        }
    }
}

function endCall() {
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    
    isCallActive = false;
    document.getElementById('callModal').classList.remove('show');
    document.getElementById('incomingCallModal').classList.remove('show');
}

function attachFile() {
    document.getElementById('fileInput').click();
}

function sendFile(input) {
    const file = input.files[0];
    if (!file) return;
    
    // For now, just send the file name (you can implement file upload with Cloudinary or similar)
    const message = `📎 ${file.name}`;
    document.getElementById('messageInput').value = message;
    sendMessage();
    input.value = '';
}

function openNewChat() {
    window.location.href = '/find-investors';
}

function toggleChatInfo() {
    showToast('Chat info coming soon!', 'info');
}