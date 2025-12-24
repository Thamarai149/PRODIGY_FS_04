require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const Database = require('./database');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3004;
const db = new Database();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/upload', require('./routes/upload'));

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Authenticate socket connection
    socket.on('authenticate', (token) => {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.userId = decoded.userId;
            
            // Add session to database
            db.addSession(decoded.userId, socket.id, (err) => {
                if (err) {
                    console.error('Error adding session:', err);
                    return;
                }
                
                // Update user status to online
                db.updateUserStatus(decoded.userId, 'online', (err) => {
                    if (err) console.error('Error updating user status:', err);
                });

                // Get user info and broadcast online status
                db.getUserById(decoded.userId, (err, user) => {
                    if (!err && user) {
                        socket.broadcast.emit('user_online', {
                            id: user.id,
                            username: user.username,
                            avatar_url: user.avatar_url
                        });
                    }
                });

                socket.emit('authenticated', { success: true });
            });
        } catch (error) {
            socket.emit('authentication_error', { message: 'Invalid token' });
        }
    });

    // Join room
    socket.on('join_room', (roomId) => {
        if (!socket.userId) return;
        
        socket.join(`room_${roomId}`);
        
        // Add user to room members if not already
        db.joinRoom(roomId, socket.userId, (err) => {
            if (err) console.error('Error joining room:', err);
        });

        // Notify room members
        socket.to(`room_${roomId}`).emit('user_joined_room', {
            roomId,
            userId: socket.userId
        });
    });

    // Leave room
    socket.on('leave_room', (roomId) => {
        socket.leave(`room_${roomId}`);
        socket.to(`room_${roomId}`).emit('user_left_room', {
            roomId,
            userId: socket.userId
        });
    });

    // Send message to room
    socket.on('send_message', (data) => {
        if (!socket.userId) return;

        const messageData = {
            room_id: data.roomId,
            sender_id: socket.userId,
            recipient_id: null,
            content: data.content,
            message_type: data.type || 'text',
            file_url: data.fileUrl || null,
            file_name: data.fileName || null,
            file_size: data.fileSize || null,
            is_private: 0
        };

        db.createMessage(messageData, (err, messageId) => {
            if (err) {
                console.error('Error creating message:', err);
                return;
            }

            // Get sender info and broadcast message
            db.getUserById(socket.userId, (err, user) => {
                if (err) {
                    console.error('Error getting user:', err);
                    return;
                }

                const messageWithUser = {
                    id: messageId,
                    ...messageData,
                    username: user.username,
                    avatar_url: user.avatar_url,
                    created_at: new Date().toISOString()
                };

                // Send to room members
                io.to(`room_${data.roomId}`).emit('new_message', messageWithUser);
            });
        });
    });

    // Send private message
    socket.on('send_private_message', (data) => {
        if (!socket.userId) return;

        const messageData = {
            room_id: null,
            sender_id: socket.userId,
            recipient_id: data.recipientId,
            content: data.content,
            message_type: data.type || 'text',
            file_url: data.fileUrl || null,
            file_name: data.fileName || null,
            file_size: data.fileSize || null,
            is_private: 1
        };

        db.createMessage(messageData, (err, messageId) => {
            if (err) {
                console.error('Error creating private message:', err);
                return;
            }

            // Get sender info
            db.getUserById(socket.userId, (err, user) => {
                if (err) {
                    console.error('Error getting user:', err);
                    return;
                }

                const messageWithUser = {
                    id: messageId,
                    ...messageData,
                    username: user.username,
                    avatar_url: user.avatar_url,
                    created_at: new Date().toISOString()
                };

                // Send to recipient and sender
                socket.emit('new_private_message', messageWithUser);
                socket.to(`user_${data.recipientId}`).emit('new_private_message', messageWithUser);
            });
        });
    });

    // Typing indicators
    socket.on('typing_start', (data) => {
        if (data.roomId) {
            socket.to(`room_${data.roomId}`).emit('user_typing', {
                userId: socket.userId,
                roomId: data.roomId
            });
        } else if (data.recipientId) {
            socket.to(`user_${data.recipientId}`).emit('user_typing_private', {
                userId: socket.userId,
                recipientId: data.recipientId
            });
        }
    });

    socket.on('typing_stop', (data) => {
        if (data.roomId) {
            socket.to(`room_${data.roomId}`).emit('user_stopped_typing', {
                userId: socket.userId,
                roomId: data.roomId
            });
        } else if (data.recipientId) {
            socket.to(`user_${data.recipientId}`).emit('user_stopped_typing_private', {
                userId: socket.userId,
                recipientId: data.recipientId
            });
        }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        
        if (socket.userId) {
            // Remove session
            db.removeSession(socket.id, (err) => {
                if (err) console.error('Error removing session:', err);
            });

            // Check if user has other active sessions
            db.getUserBySocketId(socket.id, (err, user) => {
                if (err || !user) {
                    // No other sessions, set user offline
                    db.updateUserStatus(socket.userId, 'offline', (err) => {
                        if (err) console.error('Error updating user status:', err);
                    });

                    // Broadcast offline status
                    socket.broadcast.emit('user_offline', {
                        userId: socket.userId
                    });
                }
            });
        }
    });
});

// Error handling
process.on('SIGINT', () => {
    console.log('Shutting down server...');
    db.close();
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

server.listen(PORT, () => {
    console.log(`Chat server running on port ${PORT}`);
    console.log(`WebSocket server ready for connections`);
});