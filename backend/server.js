require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const taskController = require('./controllers/taskController');
const auditController = require('./controllers/auditController');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost:3001"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Make io available in routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
app.get('/api/tasks', (req, res) => taskController.getAllTasks(req, res));
app.post('/api/tasks', (req, res) => taskController.createTask(req, res, io));
app.put('/api/tasks/:id', (req, res) => taskController.moveTask(req, res, io));
app.put('/api/tasks/reorder', (req, res) => taskController.reorderTasks(req, res, io));
app.delete('/api/tasks/:id', (req, res) => taskController.deleteTask(req, res, io));
app.get('/api/audit', (req, res) => auditController.getAuditLogs(req, res));
app.get('/api/audit/:taskId', (req, res) => auditController.getTaskAudit(req, res));

// Error handling
app.use(errorHandler);

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/kanban';

mongoose.connect(MONGODB_URI)
.then(async () => {
  console.log('✅ Connected to MongoDB');
  
  // Initialize sample data if needed
  const Task = require('./models/Task');
  const count = await Task.countDocuments();
  
  if (count === 0) {
    const sampleTasks = [
      { id: '1', title: 'Design Database Schema', description: 'Create MongoDB schema for tasks and audit logs', status: 'todo', order: 0, version: 0 },
      { id: '2', title: 'Setup WebSocket Server', description: 'Configure Socket.io for real-time updates', status: 'todo', order: 1, version: 0 },
      { id: '3', title: 'Build API Endpoints', description: 'Create REST APIs for task management', status: 'inprogress', order: 0, version: 0 },
      { id: '4', title: 'Create React Components', description: 'Build column and task components', status: 'inprogress', order: 1, version: 0 },
      { id: '5', title: 'Implement Drag and Drop', description: 'Add drag-and-drop functionality', status: 'done', order: 0, version: 0 },
      { id: '6', title: 'Add Real-time Sync', description: 'Implement WebSocket for live updates', status: 'done', order: 1, version: 0 }
    ];
    await Task.insertMany(sampleTasks);
    console.log('📝 Sample tasks created');
  }
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err);
  process.exit(1);
});

// WebSocket Connection Handling
io.on('connection', (socket) => {
  console.log(`🟢 Client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`🔴 Client disconnected: ${socket.id}`);
  });
  
  // Handle manual sync request
  socket.on('request:sync', async () => {
    const Task = require('./models/Task');
    const tasks = await Task.find().sort({ status: 1, order: 1 });
    socket.emit('sync:complete', tasks);
  });
  
  // Handle ping for connection testing
  socket.on('ping', () => {
    socket.emit('pong');
  });
});

// Start server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`📍 API: http://localhost:${PORT}/api/tasks`);
});