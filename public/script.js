class ChatApp {
    constructor() {
        this.socket = null;
        this.currentUser = null;
        this.currentRoom = null;
        this.currentPrivateChat = null;
        this.token = localStorage.getItem('chatToken');
        this.typingTimer = null;
        this.isTyping = false;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        
        if (this.token) {
            this.validateToken();
        } else {
            this.showAuthModal();
        }
    }

    setupEventListeners() {
        // Auth form
        document.getElementById('authForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAuth();
        });

        document.getElementById('switchAuth').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAuthMode();
        });

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.logout();
        });

        // Sidebar tabs
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.switchTab(btn.dataset.tab);
            });
        });

        // Create room
        document.getElementById('createRoomBtn').addEventListener('click', () => {
            this.showModal('createRoomModal');
        });

        document.getElementById('createRoomForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createRoom();
        });

        // Message input
        const messageInput = document.getElementById('messageInput');
        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage();
            } else {
                this.handleTyping();
            }
        });

        messageInput.addEventListener('input', () => {
            this.handleTyping();
        });

        document.getElementById('sendBtn').addEventListener('click', () => {
            this.sendMessage();
        });

        // File upload
        document.getElementById('attachBtn').addEventListener('click', () => {
            document.getElementById('fileInput').click();
        });

        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files);
        });

        document.getElementById('sendFileBtn').addEventListener('click', () => {
            this.sendFile();
        });
    }

    async validateToken() {
        try {
            const response = await fetch('/api/auth/profile', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.currentUser = data.user;
                this.showChatApp();
                this.connectSocket();
            } else {
                localStorage.removeItem('chatToken');
                this.showAuthModal();
            }
        } catch (error) {
            console.error('Token validation error:', error);
            this.showAuthModal();
        }
    }

    showAuthModal() {
        document.getElementById('authModal').style.display = 'flex';
        document.getElementById('chatApp').style.display = 'none';
    }

    showChatApp() {
        document.getElementById('authModal').style.display = 'none';
        document.getElementById('chatApp').style.display = 'flex';
        
        // Update user info
        document.getElementById('userName').textContent = this.currentUser.username;
        document.getElementById('userAvatar').src = this.currentUser.avatar_url || 'https://via.placeholder.com/40';
        
        this.loadRooms();
        this.loadOnlineUsers();
    }

    toggleAuthMode() {
        const title = document.getElementById('authTitle');
        const submitBtn = document.getElementById('authSubmit');
        const switchText = document.getElementById('authSwitch');
        const usernameField = document.getElementById('usernameField');

        if (title.textContent === 'Login') {
            title.textContent = 'Register';
            submitBtn.textContent = 'Register';
            switchText.innerHTML = 'Already have an account? <a href="#" id="switchAuth">Login</a>';
            usernameField.style.display = 'block';
            usernameField.querySelector('input').required = true;
        } else {
            title.textContent = 'Login';
            submitBtn.textContent = 'Login';
            switchText.innerHTML = 'Don\'t have an account? <a href="#" id="switchAuth">Register</a>';
            usernameField.style.display = 'none';
            usernameField.querySelector('input').required = false;
        }

        // Re-attach event listener
        document.getElementById('switchAuth').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAuthMode();
        });
    }

    async handleAuth() {
        const isLogin = document.getElementById('authTitle').textContent === 'Login';
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const username = document.getElementById('username').value;

        const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
        const body = isLogin ? { email, password } : { username, email, password };

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });

            const data = await response.json();

            if (response.ok) {
                this.token = data.token;
                this.currentUser = data.user;
                localStorage.setItem('chatToken', this.token);
                this.showChatApp();
                this.connectSocket();
                this.showNotification('Authentication successful!', 'success');
            } else {
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            console.error('Auth error:', error);
            this.showNotification('Authentication failed', 'error');
        }
    }

    logout() {
        localStorage.removeItem('chatToken');
        this.token = null;
        this.currentUser = null;
        if (this.socket) {
            this.socket.disconnect();
        }
        this.showAuthModal();
    }

    connectSocket() {
        this.socket = io();

        this.socket.on('connect', () => {
            console.log('Connected to server');
            this.socket.emit('authenticate', this.token);
        });

        this.socket.on('authenticated', () => {
            console.log('Socket authenticated');
        });

        this.socket.on('authentication_error', (data) => {
            console.error('Socket authentication error:', data.message);
            this.logout();
        });

        this.socket.on('new_message', (message) => {
            if (this.currentRoom && message.room_id == this.currentRoom.id) {
                this.displayMessage(message);
            }
            this.showNotification(`New message from ${message.username}`, 'info');
        });

        this.socket.on('new_private_message', (message) => {
            if (this.currentPrivateChat && 
                (message.sender_id == this.currentPrivateChat.id || message.recipient_id == this.currentPrivateChat.id)) {
                this.displayMessage(message);
            }
            this.showNotification(`Private message from ${message.username}`, 'info');
        });

        this.socket.on('user_online', (user) => {
            this.updateUserStatus(user.id, 'online');
            this.showNotification(`${user.username} is now online`, 'info');
        });

        this.socket.on('user_offline', (data) => {
            this.updateUserStatus(data.userId, 'offline');
        });

        this.socket.on('user_typing', (data) => {
            this.showTypingIndicator(data.userId, true);
        });

        this.socket.on('user_stopped_typing', (data) => {
            this.showTypingIndicator(data.userId, false);
        });

        this.socket.on('user_typing_private', (data) => {
            if (this.currentPrivateChat && data.userId == this.currentPrivateChat.id) {
                this.showTypingIndicator(data.userId, true);
            }
        });

        this.socket.on('user_stopped_typing_private', (data) => {
            if (this.currentPrivateChat && data.userId == this.currentPrivateChat.id) {
                this.showTypingIndicator(data.userId, false);
            }
        });
    }

    async loadRooms() {
        try {
            const response = await fetch('/api/rooms', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.displayRooms(data.rooms);
            }
        } catch (error) {
            console.error('Error loading rooms:', error);
        }
    }

    async loadOnlineUsers() {
        try {
            const response = await fetch('/api/auth/online-users', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.displayUsers(data.users);
            }
        } catch (error) {
            console.error('Error loading users:', error);
        }
    }

    displayRooms(rooms) {
        const roomsList = document.getElementById('roomsList');
        roomsList.innerHTML = '';

        rooms.forEach(room => {
            const roomElement = document.createElement('div');
            roomElement.className = 'room-item';
            roomElement.dataset.roomId = room.id;
            roomElement.innerHTML = `
                <i class="fas fa-hashtag"></i>
                <div class="room-info">
                    <h4>${room.name}</h4>
                    <p>${room.description || 'No description'}</p>
                </div>
            `;

            roomElement.addEventListener('click', () => {
                this.joinRoom(room);
            });

            roomsList.appendChild(roomElement);
        });
    }

    displayUsers(users) {
        const usersList = document.getElementById('usersList');
        usersList.innerHTML = '';

        users.forEach(user => {
            if (user.id === this.currentUser.id) return; // Don't show current user

            const userElement = document.createElement('div');
            userElement.className = 'user-item';
            userElement.dataset.userId = user.id;
            userElement.innerHTML = `
                <img src="${user.avatar_url || 'https://via.placeholder.com/32'}" alt="${user.username}">
                <div class="user-info-item">
                    <h4>${user.username}</h4>
                    <p class="status ${user.status}">${user.status}</p>
                </div>
            `;

            userElement.addEventListener('click', () => {
                this.startPrivateChat(user);
            });

            usersList.appendChild(userElement);
        });
    }

    async joinRoom(room) {
        this.currentRoom = room;
        this.currentPrivateChat = null;

        // Update UI
        document.getElementById('chatTitle').textContent = room.name;
        document.getElementById('chatSubtitle').textContent = room.description || '';
        document.getElementById('messageInput').disabled = false;
        document.getElementById('sendBtn').disabled = false;

        // Update active room
        document.querySelectorAll('.room-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-room-id="${room.id}"]`).classList.add('active');

        // Clear private chat selection
        document.querySelectorAll('.user-item').forEach(item => {
            item.classList.remove('active');
        });

        // Join room via socket
        this.socket.emit('join_room', room.id);

        // Load room messages
        await this.loadRoomMessages(room.id);
    }

    async startPrivateChat(user) {
        this.currentPrivateChat = user;
        this.currentRoom = null;

        // Update UI
        document.getElementById('chatTitle').textContent = user.username;
        document.getElementById('chatSubtitle').textContent = 'Private conversation';
        document.getElementById('messageInput').disabled = false;
        document.getElementById('sendBtn').disabled = false;

        // Update active user
        document.querySelectorAll('.user-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-user-id="${user.id}"]`).classList.add('active');

        // Clear room selection
        document.querySelectorAll('.room-item').forEach(item => {
            item.classList.remove('active');
        });

        // Load private messages
        await this.loadPrivateMessages(user.id);
    }

    async loadRoomMessages(roomId) {
        try {
            const response = await fetch(`/api/messages/room/${roomId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.displayMessages(data.messages);
            }
        } catch (error) {
            console.error('Error loading room messages:', error);
        }
    }

    async loadPrivateMessages(userId) {
        try {
            const response = await fetch(`/api/messages/private/${userId}`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                this.displayMessages(data.messages);
            }
        } catch (error) {
            console.error('Error loading private messages:', error);
        }
    }

    displayMessages(messages) {
        const container = document.getElementById('messagesContainer');
        container.innerHTML = '';

        messages.forEach(message => {
            this.displayMessage(message);
        });

        this.scrollToBottom();
    }

    displayMessage(message) {
        const container = document.getElementById('messagesContainer');
        const messageElement = document.createElement('div');
        messageElement.className = `message ${message.sender_id === this.currentUser.id ? 'own' : ''}`;

        const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        let fileContent = '';
        if (message.file_url) {
            const fileType = message.message_type;
            if (fileType === 'image') {
                fileContent = `<img src="${message.file_url}" alt="${message.file_name}" style="max-width: 200px; border-radius: 5px;">`;
            } else {
                fileContent = `
                    <div class="message-file">
                        <i class="fas fa-file"></i>
                        <div class="file-info">
                            <h5>${message.file_name}</h5>
                            <p>${this.formatFileSize(message.file_size)}</p>
                        </div>
                        <button class="file-download" onclick="window.open('${message.file_url}', '_blank')">
                            <i class="fas fa-download"></i>
                        </button>
                    </div>
                `;
            }
        }

        messageElement.innerHTML = `
            <img src="${message.avatar_url || 'https://via.placeholder.com/32'}" alt="${message.username}" class="message-avatar">
            <div class="message-content">
                <div class="message-header">
                    <span class="message-sender">${message.username}</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-bubble">
                    ${message.content}
                    ${fileContent}
                </div>
            </div>
        `;

        container.appendChild(messageElement);
        this.scrollToBottom();
    }

    sendMessage() {
        const input = document.getElementById('messageInput');
        const content = input.value.trim();

        if (!content) return;

        if (this.currentRoom) {
            this.socket.emit('send_message', {
                roomId: this.currentRoom.id,
                content: content,
                type: 'text'
            });
        } else if (this.currentPrivateChat) {
            this.socket.emit('send_private_message', {
                recipientId: this.currentPrivateChat.id,
                content: content,
                type: 'text'
            });
        }

        input.value = '';
        this.stopTyping();
    }

    handleTyping() {
        if (!this.isTyping) {
            this.isTyping = true;
            if (this.currentRoom) {
                this.socket.emit('typing_start', { roomId: this.currentRoom.id });
            } else if (this.currentPrivateChat) {
                this.socket.emit('typing_start', { recipientId: this.currentPrivateChat.id });
            }
        }

        clearTimeout(this.typingTimer);
        this.typingTimer = setTimeout(() => {
            this.stopTyping();
        }, 1000);
    }

    stopTyping() {
        if (this.isTyping) {
            this.isTyping = false;
            if (this.currentRoom) {
                this.socket.emit('typing_stop', { roomId: this.currentRoom.id });
            } else if (this.currentPrivateChat) {
                this.socket.emit('typing_stop', { recipientId: this.currentPrivateChat.id });
            }
        }
    }

    showTypingIndicator(userId, isTyping) {
        const indicator = document.getElementById('typingIndicator');
        const text = document.getElementById('typingText');

        if (isTyping) {
            text.textContent = 'Someone is typing...';
            indicator.style.display = 'block';
        } else {
            indicator.style.display = 'none';
        }
    }

    async createRoom() {
        const name = document.getElementById('roomName').value;
        const description = document.getElementById('roomDescription').value;
        const type = document.getElementById('roomType').value;

        try {
            const response = await fetch('/api/rooms', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.token}`
                },
                body: JSON.stringify({ name, description, type })
            });

            if (response.ok) {
                this.closeModal('createRoomModal');
                this.loadRooms();
                this.showNotification('Room created successfully!', 'success');
                
                // Clear form
                document.getElementById('createRoomForm').reset();
            } else {
                const data = await response.json();
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            console.error('Error creating room:', error);
            this.showNotification('Failed to create room', 'error');
        }
    }

    handleFileSelect(files) {
        if (files.length === 0) return;

        const file = files[0];
        this.selectedFile = file;

        // Show file preview
        const previewContent = document.getElementById('filePreviewContent');
        
        if (file.type.startsWith('image/')) {
            const img = document.createElement('img');
            img.src = URL.createObjectURL(file);
            previewContent.innerHTML = '';
            previewContent.appendChild(img);
        } else {
            previewContent.innerHTML = `
                <div class="file-info">
                    <i class="fas fa-file fa-3x"></i>
                    <h4>${file.name}</h4>
                    <p>${this.formatFileSize(file.size)}</p>
                </div>
            `;
        }

        this.showModal('filePreviewModal');
    }

    async sendFile() {
        if (!this.selectedFile) return;

        const formData = new FormData();
        formData.append('file', this.selectedFile);

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                },
                body: formData
            });

            if (response.ok) {
                const data = await response.json();
                
                const messageType = this.selectedFile.type.startsWith('image/') ? 'image' : 'file';
                
                if (this.currentRoom) {
                    this.socket.emit('send_message', {
                        roomId: this.currentRoom.id,
                        content: `Shared a file: ${this.selectedFile.name}`,
                        type: messageType,
                        fileUrl: data.file.url,
                        fileName: data.file.originalName,
                        fileSize: data.file.size
                    });
                } else if (this.currentPrivateChat) {
                    this.socket.emit('send_private_message', {
                        recipientId: this.currentPrivateChat.id,
                        content: `Shared a file: ${this.selectedFile.name}`,
                        type: messageType,
                        fileUrl: data.file.url,
                        fileName: data.file.originalName,
                        fileSize: data.file.size
                    });
                }

                this.closeModal('filePreviewModal');
                this.selectedFile = null;
                this.showNotification('File sent successfully!', 'success');
            } else {
                const data = await response.json();
                this.showNotification(data.error, 'error');
            }
        } catch (error) {
            console.error('Error uploading file:', error);
            this.showNotification('Failed to upload file', 'error');
        }
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-pane').forEach(pane => {
            pane.classList.remove('active');
        });
        document.getElementById(`${tabName}Tab`).classList.add('active');

        // Load data if needed
        if (tabName === 'users') {
            this.loadOnlineUsers();
        }
    }

    updateUserStatus(userId, status) {
        const userElement = document.querySelector(`[data-user-id="${userId}"]`);
        if (userElement) {
            const statusElement = userElement.querySelector('.status');
            statusElement.textContent = status;
            statusElement.className = `status ${status}`;
        }
    }

    showModal(modalId) {
        document.getElementById(modalId).style.display = 'flex';
    }

    closeModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    showNotification(message, type = 'info') {
        const container = document.getElementById('notificationContainer');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.textContent = message;

        container.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 5000);
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    scrollToBottom() {
        const container = document.getElementById('messagesContainer');
        container.scrollTop = container.scrollHeight;
    }
}

// Global function for closing modals
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Initialize the chat app when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new ChatApp();
});