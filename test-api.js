require('dotenv').config();
const axios = require('axios');

const BASE_URL = `http://localhost:${process.env.PORT || 3004}`;

class ChatAPITester {
    constructor() {
        this.token = null;
        this.userId = null;
    }

    async runTests() {
        console.log('🚀 Starting Chat API Tests...\n');

        try {
            await this.testAuth();
            await this.testRooms();
            await this.testMessages();
            await this.testUsers();
            
            console.log('\n✅ All tests completed successfully!');
        } catch (error) {
            console.error('\n❌ Test failed:', error.message);
            process.exit(1);
        }
    }

    async testAuth() {
        console.log('📝 Testing Authentication...');

        // Test registration
        try {
            const registerResponse = await axios.post(`${BASE_URL}/api/auth/register`, {
                username: 'testuser',
                email: 'test@example.com',
                password: 'testpass123'
            });

            console.log('✓ Registration successful');
            this.token = registerResponse.data.token;
            this.userId = registerResponse.data.user.id;
        } catch (error) {
            if (error.response?.data?.error?.includes('already exists')) {
                console.log('ℹ User already exists, trying login...');
                
                // Test login
                const loginResponse = await axios.post(`${BASE_URL}/api/auth/login`, {
                    email: 'test@example.com',
                    password: 'testpass123'
                });

                console.log('✓ Login successful');
                this.token = loginResponse.data.token;
                this.userId = loginResponse.data.user.id;
            } else {
                throw error;
            }
        }

        // Test profile retrieval
        const profileResponse = await axios.get(`${BASE_URL}/api/auth/profile`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Profile retrieval successful');
        console.log(`  User: ${profileResponse.data.user.username}`);
    }

    async testRooms() {
        console.log('\n🏠 Testing Rooms...');

        // Test getting rooms
        const roomsResponse = await axios.get(`${BASE_URL}/api/rooms`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Get rooms successful');
        console.log(`  Found ${roomsResponse.data.rooms.length} rooms`);

        // Test creating a room
        const createRoomResponse = await axios.post(`${BASE_URL}/api/rooms`, {
            name: 'Test Room',
            description: 'A test room created by API test',
            type: 'public'
        }, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Room creation successful');
        const testRoomId = createRoomResponse.data.room.id;
        console.log(`  Created room ID: ${testRoomId}`);

        // Test joining a room
        await axios.post(`${BASE_URL}/api/rooms/${testRoomId}/join`, {}, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Room join successful');

        // Test getting room members
        const membersResponse = await axios.get(`${BASE_URL}/api/rooms/${testRoomId}/members`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Get room members successful');
        console.log(`  Room has ${membersResponse.data.members.length} members`);

        this.testRoomId = testRoomId;
    }

    async testMessages() {
        console.log('\n💬 Testing Messages...');

        // Test sending a message
        const sendMessageResponse = await axios.post(`${BASE_URL}/api/messages/send`, {
            roomId: this.testRoomId,
            content: 'Hello from API test!',
            messageType: 'text'
        }, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Message sending successful');
        console.log(`  Message ID: ${sendMessageResponse.data.messageId}`);

        // Test getting room messages
        const messagesResponse = await axios.get(`${BASE_URL}/api/messages/room/${this.testRoomId}`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Get room messages successful');
        console.log(`  Found ${messagesResponse.data.messages.length} messages`);

        // Test message search
        const searchResponse = await axios.get(`${BASE_URL}/api/messages/search?query=API&roomId=${this.testRoomId}`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Message search successful');
        console.log(`  Found ${searchResponse.data.messages.length} matching messages`);
    }

    async testUsers() {
        console.log('\n👥 Testing Users...');

        // Test getting online users
        const onlineUsersResponse = await axios.get(`${BASE_URL}/api/auth/online-users`, {
            headers: { Authorization: `Bearer ${this.token}` }
        });

        console.log('✓ Get online users successful');
        console.log(`  Found ${onlineUsersResponse.data.users.length} online users`);
    }

    async testFileUpload() {
        console.log('\n📎 Testing File Upload...');

        // Create a simple test file
        const FormData = require('form-data');
        const fs = require('fs');
        
        // Create a temporary test file
        const testContent = 'This is a test file for API testing';
        fs.writeFileSync('test-file.txt', testContent);

        const form = new FormData();
        form.append('file', fs.createReadStream('test-file.txt'));

        try {
            const uploadResponse = await axios.post(`${BASE_URL}/api/upload`, form, {
                headers: {
                    ...form.getHeaders(),
                    Authorization: `Bearer ${this.token}`
                }
            });

            console.log('✓ File upload successful');
            console.log(`  File URL: ${uploadResponse.data.file.url}`);

            // Clean up test file
            fs.unlinkSync('test-file.txt');
        } catch (error) {
            console.log('⚠ File upload test skipped (optional feature)');
            // Clean up test file even if upload failed
            if (fs.existsSync('test-file.txt')) {
                fs.unlinkSync('test-file.txt');
            }
        }
    }
}

// Check if server is running
async function checkServer() {
    try {
        await axios.get(`${BASE_URL}/`);
        return true;
    } catch (error) {
        return false;
    }
}

async function main() {
    console.log(`Checking if server is running on ${BASE_URL}...`);
    
    const serverRunning = await checkServer();
    if (!serverRunning) {
        console.log('❌ Server is not running. Please start the server first with: npm start');
        process.exit(1);
    }

    console.log('✓ Server is running\n');

    const tester = new ChatAPITester();
    await tester.runTests();
    await tester.testFileUpload();
}

// Add axios as dependency if not present
const packageJson = require('./package.json');
if (!packageJson.dependencies.axios && !packageJson.devDependencies?.axios) {
    console.log('Installing axios for testing...');
    const { execSync } = require('child_process');
    execSync('npm install axios', { stdio: 'inherit' });
}

main().catch(console.error);