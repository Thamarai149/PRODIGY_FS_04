const sqlite3 = require('sqlite3').verbose();
const path = require('path');

class Database {
    constructor() {
        this.db = new sqlite3.Database(process.env.DB_NAME || 'chat_database.sqlite');
        this.init();
    }

    init() {
        // Users table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                avatar_url VARCHAR(255),
                status VARCHAR(20) DEFAULT 'offline',
                last_seen DATETIME DEFAULT CURRENT_TIMESTAMP,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Chat rooms table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS chat_rooms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR(100) NOT NULL,
                description TEXT,
                type VARCHAR(20) DEFAULT 'public',
                created_by INTEGER,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (created_by) REFERENCES users(id)
            )
        `);

        // Room members table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS room_members (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                room_id INTEGER,
                user_id INTEGER,
                role VARCHAR(20) DEFAULT 'member',
                joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (room_id) REFERENCES chat_rooms(id),
                FOREIGN KEY (user_id) REFERENCES users(id),
                UNIQUE(room_id, user_id)
            )
        `);

        // Messages table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                room_id INTEGER,
                sender_id INTEGER,
                recipient_id INTEGER,
                content TEXT NOT NULL,
                message_type VARCHAR(20) DEFAULT 'text',
                file_url VARCHAR(255),
                file_name VARCHAR(255),
                file_size INTEGER,
                is_private BOOLEAN DEFAULT 0,
                edited BOOLEAN DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (room_id) REFERENCES chat_rooms(id),
                FOREIGN KEY (sender_id) REFERENCES users(id),
                FOREIGN KEY (recipient_id) REFERENCES users(id)
            )
        `);

        // Message reactions table
        this.db.run(`
            CREATE TABLE IF NOT EXISTS message_reactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                message_id INTEGER,
                user_id INTEGER,
                reaction VARCHAR(10),
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (message_id) REFERENCES messages(id),
                FOREIGN KEY (user_id) REFERENCES users(id),
                UNIQUE(message_id, user_id, reaction)
            )
        `);

        // User sessions table for presence tracking
        this.db.run(`
            CREATE TABLE IF NOT EXISTS user_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                socket_id VARCHAR(255),
                connected_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        `);

        console.log('Database initialized successfully');
    }

    // User methods
    createUser(userData, callback) {
        const { username, email, password_hash, avatar_url } = userData;
        this.db.run(
            'INSERT INTO users (username, email, password_hash, avatar_url) VALUES (?, ?, ?, ?)',
            [username, email, password_hash, avatar_url],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    }

    getUserByEmail(email, callback) {
        this.db.get('SELECT * FROM users WHERE email = ?', [email], callback);
    }

    getUserById(id, callback) {
        this.db.get('SELECT id, username, email, avatar_url, status, last_seen FROM users WHERE id = ?', [id], callback);
    }

    updateUserStatus(userId, status, callback) {
        this.db.run(
            'UPDATE users SET status = ?, last_seen = CURRENT_TIMESTAMP WHERE id = ?',
            [status, userId],
            callback
        );
    }

    // Room methods
    createRoom(roomData, callback) {
        const { name, description, type, created_by } = roomData;
        this.db.run(
            'INSERT INTO chat_rooms (name, description, type, created_by) VALUES (?, ?, ?, ?)',
            [name, description, type, created_by],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    }

    getRooms(callback) {
        this.db.all('SELECT * FROM chat_rooms WHERE type = "public" ORDER BY created_at DESC', callback);
    }

    getRoomById(roomId, callback) {
        this.db.get('SELECT * FROM chat_rooms WHERE id = ?', [roomId], callback);
    }

    joinRoom(roomId, userId, callback) {
        this.db.run(
            'INSERT OR IGNORE INTO room_members (room_id, user_id) VALUES (?, ?)',
            [roomId, userId],
            callback
        );
    }

    getRoomMembers(roomId, callback) {
        this.db.all(`
            SELECT u.id, u.username, u.avatar_url, u.status, rm.role
            FROM users u
            JOIN room_members rm ON u.id = rm.user_id
            WHERE rm.room_id = ?
        `, [roomId], callback);
    }

    // Message methods
    createMessage(messageData, callback) {
        const { room_id, sender_id, recipient_id, content, message_type, file_url, file_name, file_size, is_private } = messageData;
        this.db.run(
            `INSERT INTO messages (room_id, sender_id, recipient_id, content, message_type, file_url, file_name, file_size, is_private) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [room_id, sender_id, recipient_id, content, message_type, file_url, file_name, file_size, is_private],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    }

    getRoomMessages(roomId, limit = 50, offset = 0, callback) {
        this.db.all(`
            SELECT m.*, u.username, u.avatar_url
            FROM messages m
            JOIN users u ON m.sender_id = u.id
            WHERE m.room_id = ? AND m.is_private = 0
            ORDER BY m.created_at DESC
            LIMIT ? OFFSET ?
        `, [roomId, limit, offset], callback);
    }

    getPrivateMessages(userId1, userId2, limit = 50, offset = 0, callback) {
        this.db.all(`
            SELECT m.*, u.username, u.avatar_url
            FROM messages m
            JOIN users u ON m.sender_id = u.id
            WHERE ((m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?))
            AND m.is_private = 1
            ORDER BY m.created_at DESC
            LIMIT ? OFFSET ?
        `, [userId1, userId2, userId2, userId1, limit, offset], callback);
    }

    // Session methods
    addSession(userId, socketId, callback) {
        this.db.run(
            'INSERT INTO user_sessions (user_id, socket_id) VALUES (?, ?)',
            [userId, socketId],
            callback
        );
    }

    removeSession(socketId, callback) {
        this.db.run('DELETE FROM user_sessions WHERE socket_id = ?', [socketId], callback);
    }

    getUserBySocketId(socketId, callback) {
        this.db.get(`
            SELECT u.* FROM users u
            JOIN user_sessions s ON u.id = s.user_id
            WHERE s.socket_id = ?
        `, [socketId], callback);
    }

    getOnlineUsers(callback) {
        this.db.all(`
            SELECT DISTINCT u.id, u.username, u.avatar_url, u.status
            FROM users u
            JOIN user_sessions s ON u.id = s.user_id
        `, callback);
    }

    close() {
        this.db.close();
    }
}

module.exports = Database;