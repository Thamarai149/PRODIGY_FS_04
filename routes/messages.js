const express = require('express');
const Database = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const db = new Database();

// Get room messages
router.get('/room/:roomId', authenticateToken, (req, res) => {
    const roomId = req.params.roomId;
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;

    db.getRoomMessages(roomId, limit, offset, (err, messages) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        // Reverse to get chronological order (oldest first)
        messages.reverse();
        res.json({ messages });
    });
});

// Get private messages between two users
router.get('/private/:userId', authenticateToken, (req, res) => {
    const otherUserId = req.params.userId;
    const currentUserId = req.user.userId;
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;

    db.getPrivateMessages(currentUserId, otherUserId, limit, offset, (err, messages) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        // Reverse to get chronological order (oldest first)
        messages.reverse();
        res.json({ messages });
    });
});

// Send a message (alternative to WebSocket)
router.post('/send', authenticateToken, (req, res) => {
    const { roomId, recipientId, content, messageType, fileUrl, fileName, fileSize } = req.body;

    if (!content && !fileUrl) {
        return res.status(400).json({ error: 'Message content or file is required' });
    }

    const messageData = {
        room_id: roomId || null,
        sender_id: req.user.userId,
        recipient_id: recipientId || null,
        content: content || '',
        message_type: messageType || 'text',
        file_url: fileUrl || null,
        file_name: fileName || null,
        file_size: fileSize || null,
        is_private: recipientId ? 1 : 0
    };

    db.createMessage(messageData, (err, messageId) => {
        if (err) {
            console.error('Error creating message:', err);
            return res.status(500).json({ error: 'Failed to send message' });
        }

        res.status(201).json({
            message: 'Message sent successfully',
            messageId
        });
    });
});

// Edit a message
router.put('/:messageId', authenticateToken, (req, res) => {
    const messageId = req.params.messageId;
    const { content } = req.body;
    const userId = req.user.userId;

    if (!content) {
        return res.status(400).json({ error: 'Content is required' });
    }

    // First check if the message exists and belongs to the user
    db.db.get('SELECT * FROM messages WHERE id = ? AND sender_id = ?', [messageId, userId], (err, message) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!message) {
            return res.status(404).json({ error: 'Message not found or unauthorized' });
        }

        // Update the message
        db.db.run(
            'UPDATE messages SET content = ?, edited = 1 WHERE id = ?',
            [content, messageId],
            function(err) {
                if (err) {
                    return res.status(500).json({ error: 'Failed to update message' });
                }

                res.json({ message: 'Message updated successfully' });
            }
        );
    });
});

// Delete a message
router.delete('/:messageId', authenticateToken, (req, res) => {
    const messageId = req.params.messageId;
    const userId = req.user.userId;

    // First check if the message exists and belongs to the user
    db.db.get('SELECT * FROM messages WHERE id = ? AND sender_id = ?', [messageId, userId], (err, message) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!message) {
            return res.status(404).json({ error: 'Message not found or unauthorized' });
        }

        // Delete the message
        db.db.run('DELETE FROM messages WHERE id = ?', [messageId], function(err) {
            if (err) {
                return res.status(500).json({ error: 'Failed to delete message' });
            }

            res.json({ message: 'Message deleted successfully' });
        });
    });
});

// Search messages
router.get('/search', authenticateToken, (req, res) => {
    const { query, roomId, limit = 50 } = req.query;

    if (!query) {
        return res.status(400).json({ error: 'Search query is required' });
    }

    let sql = `
        SELECT m.*, u.username, u.avatar_url
        FROM messages m
        JOIN users u ON m.sender_id = u.id
        WHERE m.content LIKE ?
    `;
    let params = [`%${query}%`];

    if (roomId) {
        sql += ' AND m.room_id = ?';
        params.push(roomId);
    }

    sql += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(parseInt(limit));

    db.db.all(sql, params, (err, messages) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        res.json({ messages });
    });
});

module.exports = router;