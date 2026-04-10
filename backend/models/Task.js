const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  id: { 
    type: String, 
    required: true, 
    unique: true 
  },
  title: { 
    type: String, 
    required: true,
    trim: true 
  },
  description: { 
    type: String,
    default: '' 
  },
  status: { 
    type: String, 
    enum: ['todo', 'inprogress', 'done'],
    default: 'todo',
    required: true
  },
  order: { 
    type: Number, 
    required: true 
  },
  version: { 
    type: Number, 
    default: 0 
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
}, {
  timestamps: true
});

// Index for better query performance
taskSchema.index({ status: 1, order: 1 });


module.exports = mongoose.model('Task', taskSchema);