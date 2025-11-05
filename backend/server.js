const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const SECRET = process.env.JWT_SECRET || 'devsecret';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(bodyParser.json());

// Simple JWT middleware
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Auth routes
app.post('/api/auth/register', async (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing fields' });
  const hashed = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.user.create({ data: { email, password: hashed, name } });
    const token = jwt.sign({ id: user.id, email: user.email }, SECRET);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    res.status(400).json({ error: 'User exists or invalid' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ error: 'Invalid creds' });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(400).json({ error: 'Invalid creds' });
  const token = jwt.sign({ id: user.id, email: user.email }, SECRET);
  res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

// Projects CRUD
app.post('/api/projects', authMiddleware, async (req, res) => {
  const { name, description } = req.body;
  const ownerId = req.user.id;
  const project = await prisma.project.create({
    data: {
      name, description, ownerId,
      members: { create: [{ userId: ownerId, role: 'admin' }] }
    },
    include: { members: true, boards: true }
  });
  res.json(project);
});

app.get('/api/projects', authMiddleware, async (req, res) => {
  const userId = req.user.id;
  const memberships = await prisma.projectMember.findMany({ where: { userId }, include: { project: true } });
  const projects = memberships.map(m => m.project);
  res.json(projects);
});

app.get('/api/projects/:id', authMiddleware, async (req, res) => {
  const id = req.params.id;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { boards: { include: { lists: { include: { tasks: { include: { comments: true } } } } } }, members: { include: { user: true } } }
  });
  res.json(project);
});

// Boards / Lists / Tasks minimal endpoints
app.post('/api/projects/:projectId/boards', authMiddleware, async (req, res) => {
  const { projectId } = req.params;
  const { name } = req.body;
  const board = await prisma.board.create({ data: { name, projectId } });
  res.json(board);
});

app.post('/api/boards/:boardId/lists', authMiddleware, async (req, res) => {
  const { boardId } = req.params;
  const { name } = req.body;
  const list = await prisma.list.create({ data: { name, boardId } });
  res.json(list);
});

app.post('/api/lists/:listId/tasks', authMiddleware, async (req, res) => {
  const { listId } = req.params;
  const { title, description } = req.body;
  const task = await prisma.task.create({ data: { title, description, listId } });
  io.to('project_'+listId).emit('task:created', task);
  res.json(task);
});

app.post('/api/tasks/:taskId/comments', authMiddleware, async (req, res) => {
  const { taskId } = req.params;
  const { content } = req.body;
  const comment = await prisma.comment.create({ data: { content, taskId, authorId: req.user.id } });
  // Create notification for task assigned user (if any)
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { assignedTo: true } });
  if (task.assignedToId) {
    await prisma.notification.create({ data: { userId: task.assignedToId, type: 'comment', data: { taskId, commentId: comment.id } } });
    io.to(task.assignedToId).emit('notification', { type: 'comment', taskId, comment });
  }
  io.emit('comment:created', comment);
  res.json(comment);
});

app.post('/api/tasks/:taskId/assign', authMiddleware, async (req, res) => {
  const { taskId } = req.params;
  const { userId } = req.body;
  const task = await prisma.task.update({ where: { id: taskId }, data: { assignedToId: userId } });
  await prisma.notification.create({ data: { userId, type: 'assigned', data: { taskId } } });
  io.to(userId).emit('notification', { type: 'assigned', taskId });
  io.emit('task:updated', task);
  res.json(task);
});

app.get('/api/notifications', authMiddleware, async (req, res) => {
  const notes = await prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } });
  res.json(notes);
});

// Socket.io basic usage
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  // client can join rooms: project_<projectId> or userId for personal notifications
  socket.on('join', (room) => {
    socket.join(room);
  });
  socket.on('leave', (room) => socket.leave(room));
  socket.on('disconnect', () => {
    console.log('socket disconnected', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log('Server listening on', PORT);
});