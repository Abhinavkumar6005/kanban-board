const Task = require('../models/Task');
const Audit = require('../models/Audit');
const conflictResolver = require('../utils/conflictResolver');
const { v4: uuidv4 } = require('uuid');

class TaskController {
  // Get all tasks
  async getAllTasks(req, res) {
    try {
      const tasks = await Task.find().sort({ status: 1, order: 1 });
      res.json({
        success: true,
        data: tasks
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
  
  // Create new task
  async createTask(req, res, io) {
    try {
      const { title, description, status = 'todo', userId } = req.body;
      
      if (!title || title.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Task title is required'
        });
      }
      
      // Get highest order in the target column
      const lastTask = await Task.findOne({ status }).sort({ order: -1 });
      const order = lastTask ? lastTask.order + 1 : 0;
      
      const task = new Task({
        id: uuidv4(),
        title: title.trim(),
        description: description || '',
        status,
        order,
        version: 0
      });
      
      await task.save();
      
      // Create audit log
      const audit = new Audit({
        taskId: task.id,
        taskTitle: task.title,
        action: 'create',
        newStatus: status,
        userId: userId || 'anonymous'
      });
      await audit.save();
      
      // Emit to all connected clients
      io.emit('task:created', task);
      
      res.status(201).json({
        success: true,
        data: task
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
  
  // Move task
  async moveTask(req, res, io) {
    try {
      const { id } = req.params;
      const { status, order, userId, version } = req.body;
      
      const currentTask = await Task.findOne({ id });
      if (!currentTask) {
        return res.status(404).json({
          success: false,
          error: 'Task not found'
        });
      }
      
      // Conflict resolution with optimistic locking
      const result = await conflictResolver.resolveConflict(
        currentTask,
        { status, order, version, timestamp: Date.now() },
        async () => {
          const previousStatus = currentTask.status;
          const previousOrder = currentTask.order;
          
          // Update task
          currentTask.status = status || currentTask.status;
          currentTask.order = order !== undefined ? order : currentTask.order;
          currentTask.version += 1;
          currentTask.updatedAt = new Date();
          
          await currentTask.save();
          
          // Create audit log if status changed
          if (previousStatus !== currentTask.status) {
            const audit = new Audit({
              taskId: currentTask.id,
              taskTitle: currentTask.title,
              action: 'move',
              previousStatus,
              newStatus: currentTask.status,
              userId: userId || 'anonymous'
            });
            await audit.save();
            
            // Emit move event
            io.emit('task:moved', {
              task: currentTask,
              previousStatus,
              userId: userId || 'anonymous'
            });
          } else if (previousOrder !== currentTask.order) {
            // Reorder within same column
            const audit = new Audit({
              taskId: currentTask.id,
              taskTitle: currentTask.title,
              action: 'reorder',
              previousOrder,
              newOrder: currentTask.order,
              userId: userId || 'anonymous'
            });
            await audit.save();
          }
          
          // Emit update event
          io.emit('task:updated', currentTask);
          
          return currentTask;
        }
      );
      
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      if (error.message === 'CONFLICT_DETECTED') {
        // Send conflict response with current state
        const currentTask = await Task.findOne({ id: req.params.id });
        res.status(409).json({
          success: false,
          error: 'Conflict detected',
          currentTask
        });
      } else {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    }
  }
  
  // Reorder multiple tasks
  async reorderTasks(req, res, io) {
    try {
      const { tasks, userId } = req.body;
      
      // Use transaction for bulk update
      const session = await Task.startSession();
      session.startTransaction();
      
      try {
        for (const task of tasks) {
          await Task.findOneAndUpdate(
            { id: task.id },
            { 
              order: task.order,
              version: { $inc: 1 },
              updatedAt: new Date()
            },
            { session }
          );
        }
        
        await session.commitTransaction();
        
        // Emit reorder event
        io.emit('tasks:reordered', {
          tasks,
          userId: userId || 'anonymous'
        });
        
        res.json({
          success: true,
          message: 'Tasks reordered successfully'
        });
      } catch (error) {
        await session.abortTransaction();
        throw error;
      } finally {
        session.endSession();
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
  
  // Delete task
  async deleteTask(req, res, io) {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      
      const task = await Task.findOne({ id });
      if (!task) {
        return res.status(404).json({
          success: false,
          error: 'Task not found'
        });
      }
      
      await Task.deleteOne({ id });
      
      // Create audit log
      const audit = new Audit({
        taskId: task.id,
        taskTitle: task.title,
        action: 'delete',
        userId: userId || 'anonymous'
      });
      await audit.save();
      
      // Emit delete event
      io.emit('task:deleted', { id });
      
      res.json({
        success: true,
        message: 'Task deleted successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

module.exports = new TaskController();