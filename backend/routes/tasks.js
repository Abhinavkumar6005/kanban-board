const express = require('express');
const Task = require('../models/Task');
const Audit = require('../models/Audit');
const router = express.Router();

// Get all tasks grouped by status, sorted by order
router.get('/', async (req, res) => {
  try {
    const tasks = await Task.find().sort({ status: 1, order: 1 });
    const grouped = {
      todo: tasks.filter(t => t.status === 'todo').sort((a, b) => a.order - b.order),
      inprogress: tasks.filter(t => t.status === 'inprogress').sort((a, b) => a.order - b.order),
      done: tasks.filter(t => t.status === 'done').sort((a, b) => a.order - b.order)
    };
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new task
router.post('/', async (req, res) => {
  try {
    const { title, status = 'todo' } = req.body;
    const tasksInStatus = await Task.countDocuments({ status });
    const newTask = new Task({ title, status, order: tasksInStatus });
    await newTask.save();

    const audit = new Audit({
      taskId: newTask._id,
      action: 'create',
      userId: req.query.userId || 'anonymous',
      newStatus: status
    });
    await audit.save();

    const io = req.app.get('io');
    io.emit('tasksUpdate');

    res.status(201).json(newTask);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update task (move/reorder) with optimistic concurrency
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, order, version, userId = 'anonymous' } = req.body;

    const task = await Task.findById(id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    if (task.version !== version) {
      return res.status(409).json({ 
        error: 'Conflict: Task modified by another user', 
        currentVersion: task.version 
      });
    }

    const prevStatus = task.status;
    const prevOrder = task.order;

    task.status = status || task.status;
    task.order = order !== undefined ? order : task.order;
    task.version += 1;
    await task.save();

    const audit = new Audit({
      taskId: id,
      action: status ? 'move' : 'reorder',
      prevStatus,
      newStatus: task.status,
      prevOrder,
      newOrder: task.order,
      userId
    });
    await audit.save();

    const io = req.app.get('io');
    io.emit('tasksUpdate');

    res.json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
