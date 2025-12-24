const express = require('express');
const Database = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const db = new Database();

// Get all public rooms
router.get('/', authenticateToken, (req, res) => {
    db.getRooms((err, rooms) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }
        res.json({ rooms });
    });
});

// Create a new room
router.post('/', authenticateToken, (req, res) => {
    const { name, description, type } = req.body;

    if (!name) {
        return res.status(400).json({ error: 'Room name is required' });
    }

    const roomData = {
        name,
        description: description || '',
        type: type || 'public',
        created_by: req.user.userId
    };

    db.createRoom(roomData, (err, roomId) => {
        if (err) {
            console.error('Error creating room:', err);
            return res.status(500).json({ error: 'Failed to create room' });
        }

        // Automatically join the creator to the room
        db.joinRoom(roomId, req.user.userId, (err) => {
            if (err) {
                console.error('Error joining room:', err);
            }
        });

        res.status(201).json({
            message: 'Room created successfully',
            room: {
                id: roomId,
                ...roomData
            }
        });
    });
});

// Get room details
router.get('/:roomId', authenticateToken, (req, res) => {
    const roomId = req.params.roomId;

    db.getRoomById(roomId, (err, room) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!room) {
            return res.status(404).json({ error: 'Room not found' });
        }

        res.json({ room });
    });
});

// Join a room
router.post('/:roomId/join', authenticateToken, (req, res) => {
    const roomId = req.params.roomId;
    const userId = req.user.userId;

    // Check if room exists
    db.getRoomById(roomId, (err, room) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        if (!room) {
            return res.status(404).json({ error: 'Room not found' });
        }

        // Join the room
        db.joinRoom(roomId, userId, (err) => {
            if (err) {
                console.error('Error joining room:', err);
                return res.status(500).json({ error: 'Failed to join room' });
            }

            res.json({ message: 'Successfully joined room' });
        });
    });
});

// Get room members
router.get('/:roomId/members', authenticateToken, (req, res) => {
    const roomId = req.params.roomId;

    db.getRoomMembers(roomId, (err, members) => {
        if (err) {
            return res.status(500).json({ error: 'Database error' });
        }

        res.json({ members });
    });
});

module.exports = router;