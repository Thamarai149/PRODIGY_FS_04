# Real-Time Chat Application

A comprehensive real-time chat application built with WebSocket technology, featuring instant messaging, file sharing, user presence indicators, and more.

## Features

### Core Features
- **Real-time messaging** with WebSocket (Socket.IO)
- **User authentication** with JWT tokens
- **Public chat rooms** for group conversations
- **Private messaging** between users
- **User presence indicators** (online/offline status)
- **Typing indicators** in real-time
- **Chat history** with message persistence

### Advanced Features
- **File sharing** with support for images, videos, audio, and documents
- **Message search** functionality
- **Room management** (create, join, leave rooms)
- **User avatars** and profiles
- **Responsive design** for mobile and desktop
- **Real-time notifications**
- **Message editing and deletion**

## Technology Stack

### Backend
- **Node.js** with Express.js
- **Socket.IO** for WebSocket communication
- **SQLite** database with sqlite3
- **JWT** for authentication
- **bcryptjs** for password hashing
- **Multer** for file uploads

### Frontend
- **Vanilla JavaScript** (ES6+)
- **HTML5** and **CSS3**
- **Socket.IO Client**
- **Font Awesome** icons
- **Responsive CSS Grid/Flexbox**

## Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd FS/CHAT
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up the database:**
   ```bash
   npm run setup
   ```

4. **Start the server:**
   ```bash
   npm start
   ```

5. **Open your browser and navigate to:**
   ```
   http://localhost:3004
   ```

## Configuration

The application uses environment variables for configuration. Update the `.env` file:

```env
PORT=3004
JWT_SECRET=your_jwt_secret_key_here_change_in_production
DB_NAME=chat_database.sqlite
UPLOAD_DIR=uploads
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,video/mp4,audio/mpeg,application/pdf
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get current user profile
- `GET /api/auth/online-users` - Get list of online users

### Rooms
- `GET /api/rooms` - Get all public rooms
- `POST /api/rooms` - Create a new room
- `GET /api/rooms/:roomId` - Get room details
- `POST /api/rooms/:roomId/join` - Join a room
- `GET /api/rooms/:roomId/members` - Get room members

### Messages
- `GET /api/messages/room/:roomId` - Get room messages
- `GET /api/messages/private/:userId` - Get private messages with user
- `POST /api/messages/send` - Send a message (alternative to WebSocket)
- `PUT /api/messages/:messageId` - Edit a message
- `DELETE /api/messages/:messageId` - Delete a message
- `GET /api/messages/search` - Search messages

### File Upload
- `POST /api/upload` - Upload a single file
- `POST /api/upload/multiple` - Upload multiple files
- `DELETE /api/upload/:filename` - Delete an uploaded file

## WebSocket Events

### Client to Server
- `authenticate` - Authenticate socket connection
- `join_room` - Join a chat room
- `leave_room` - Leave a chat room
- `send_message` - Send message to room
- `send_private_message` - Send private message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator

### Server to Client
- `authenticated` - Authentication successful
- `authentication_error` - Authentication failed
- `new_message` - New room message received
- `new_private_message` - New private message received
- `user_online` - User came online
- `user_offline` - User went offline
- `user_typing` - User started typing
- `user_stopped_typing` - User stopped typing
- `user_joined_room` - User joined room
- `user_left_room` - User left room

## Usage

### Getting Started

1. **Register an account** or use one of the sample accounts:
   - admin@chat.com / admin123
   - john@example.com / password123
   - jane@example.com / password123

2. **Join existing rooms** or create new ones
3. **Start chatting** in real-time!

### Features Guide

#### Sending Messages
- Type in the message input and press Enter or click the send button
- Messages appear instantly for all users in the room

#### File Sharing
- Click the attachment button (📎) to select files
- Preview files before sending
- Supported formats: Images, videos, audio, PDFs

#### Private Messaging
- Click on any online user in the Users tab
- Start a private conversation that only you and the other user can see

#### Room Management
- Create new rooms with the + button
- Join public rooms from the Rooms tab
- See room members and their online status

#### Typing Indicators
- See when other users are typing
- Your typing status is shown to others in real-time

## Testing

Run the API tests to verify all functionality:

```bash
npm test
```

The test suite covers:
- User authentication (register/login)
- Room operations (create/join/list)
- Message operations (send/receive/search)
- File upload functionality
- User presence features

## Development

### Project Structure
```
FS/CHAT/
├── public/           # Frontend files
│   ├── index.html   # Main HTML file
│   ├── styles.css   # CSS styles
│   └── script.js    # Frontend JavaScript
├── routes/          # API routes
│   ├── auth.js      # Authentication routes
│   ├── rooms.js     # Room management routes
│   ├── messages.js  # Message routes
│   └── upload.js    # File upload routes
├── middleware/      # Express middleware
│   └── auth.js      # JWT authentication middleware
├── database.js      # Database operations
├── server.js        # Main server file
├── setup.js         # Database setup script
└── test-api.js      # API testing script
```

### Running in Development Mode

```bash
npm run dev
```

This uses nodemon for automatic server restarts on file changes.

## Security Features

- **JWT Authentication** with secure token handling
- **Password hashing** with bcryptjs
- **File type validation** for uploads
- **File size limits** to prevent abuse
- **SQL injection protection** with parameterized queries
- **CORS configuration** for cross-origin requests

## Browser Support

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - feel free to use this project for learning and development.

## Troubleshooting

### Common Issues

1. **Server won't start**
   - Check if port 3004 is available
   - Verify all dependencies are installed
   - Check the .env file configuration

2. **Database errors**
   - Run `npm run setup` to reinitialize the database
   - Check file permissions in the project directory

3. **File upload issues**
   - Verify the uploads directory exists and is writable
   - Check file size and type restrictions in .env

4. **WebSocket connection issues**
   - Ensure the server is running
   - Check browser console for connection errors
   - Verify JWT token is valid

### Getting Help

If you encounter issues:
1. Check the browser console for errors
2. Review the server logs
3. Verify your configuration matches the requirements
4. Run the test suite to identify specific problems

## Future Enhancements

Potential features for future versions:
- Message reactions and emojis
- Voice and video calling
- Message encryption
- Push notifications
- Mobile app versions
- Advanced moderation tools
- Message threading
- Custom themes and UI customization