require('dotenv').config();
const Database = require('./database');
const bcrypt = require('bcryptjs');

async function setupDatabase() {
    console.log('Setting up chat database...');
    
    const db = new Database();
    
    try {
        // Create sample users
        const users = [
            {
                username: 'admin',
                email: 'admin@chat.com',
                password: 'admin123',
                avatar_url: 'https://via.placeholder.com/40/007bff/ffffff?text=A'
            },
            {
                username: 'john_doe',
                email: 'john@example.com',
                password: 'password123',
                avatar_url: 'https://via.placeholder.com/40/28a745/ffffff?text=J'
            },
            {
                username: 'jane_smith',
                email: 'jane@example.com',
                password: 'password123',
                avatar_url: 'https://via.placeholder.com/40/dc3545/ffffff?text=JS'
            }
        ];

        console.log('Creating sample users...');
        for (const user of users) {
            const hashedPassword = await bcrypt.hash(user.password, 10);
            
            db.createUser({
                username: user.username,
                email: user.email,
                password_hash: hashedPassword,
                avatar_url: user.avatar_url
            }, (err, userId) => {
                if (err) {
                    console.error(`Error creating user ${user.username}:`, err);
                } else {
                    console.log(`✓ Created user: ${user.username} (ID: ${userId})`);
                }
            });
        }

        // Create sample rooms
        const rooms = [
            {
                name: 'General',
                description: 'General discussion for everyone',
                type: 'public',
                created_by: 1
            },
            {
                name: 'Tech Talk',
                description: 'Discuss technology and programming',
                type: 'public',
                created_by: 1
            },
            {
                name: 'Random',
                description: 'Random conversations and fun',
                type: 'public',
                created_by: 1
            }
        ];

        console.log('Creating sample rooms...');
        setTimeout(() => {
            rooms.forEach((room, index) => {
                db.createRoom(room, (err, roomId) => {
                    if (err) {
                        console.error(`Error creating room ${room.name}:`, err);
                    } else {
                        console.log(`✓ Created room: ${room.name} (ID: ${roomId})`);
                        
                        // Add users to rooms
                        for (let userId = 1; userId <= 3; userId++) {
                            db.joinRoom(roomId, userId, (err) => {
                                if (err) {
                                    console.error(`Error adding user ${userId} to room ${roomId}:`, err);
                                }
                            });
                        }
                    }
                });
            });

            // Create sample messages
            setTimeout(() => {
                console.log('Creating sample messages...');
                const messages = [
                    {
                        room_id: 1,
                        sender_id: 1,
                        recipient_id: null,
                        content: 'Welcome to the General chat room! 👋',
                        message_type: 'text',
                        file_url: null,
                        file_name: null,
                        file_size: null,
                        is_private: 0
                    },
                    {
                        room_id: 1,
                        sender_id: 2,
                        recipient_id: null,
                        content: 'Hello everyone! Great to be here.',
                        message_type: 'text',
                        file_url: null,
                        file_name: null,
                        file_size: null,
                        is_private: 0
                    },
                    {
                        room_id: 2,
                        sender_id: 1,
                        recipient_id: null,
                        content: 'Let\'s discuss the latest in web development!',
                        message_type: 'text',
                        file_url: null,
                        file_name: null,
                        file_size: null,
                        is_private: 0
                    }
                ];

                messages.forEach(message => {
                    db.createMessage(message, (err, messageId) => {
                        if (err) {
                            console.error('Error creating sample message:', err);
                        } else {
                            console.log(`✓ Created sample message (ID: ${messageId})`);
                        }
                    });
                });

                console.log('\n🎉 Database setup completed successfully!');
                console.log('\nSample accounts created:');
                console.log('- admin@chat.com / admin123');
                console.log('- john@example.com / password123');
                console.log('- jane@example.com / password123');
                console.log('\nYou can now start the server with: npm start');
                
                setTimeout(() => {
                    db.close();
                    process.exit(0);
                }, 1000);
            }, 1000);
        }, 1000);

    } catch (error) {
        console.error('Setup error:', error);
        db.close();
        process.exit(1);
    }
}

// Create uploads directory
const fs = require('fs');
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log(`✓ Created uploads directory: ${uploadDir}`);
}

setupDatabase();