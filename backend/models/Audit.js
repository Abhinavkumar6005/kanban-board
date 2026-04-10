const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema({
  taskId: { 
    type: String, 
    required: true 
  },
  taskTitle: { 
    type: String, 
    required: true 
  },
  action: { 
    type: String, 
    enum: ['create', 'move', 'update', 'delete', 'reorder'],
    required: true 
  },
  previousStatus: { 
    type: String 
  },
  newStatus: { 
    type: String 
  },
  previousOrder: { 
    type: Number 
  },
  newOrder: { 
    type: Number 
  },
  userId: { 
    type: String, 
    default: 'anonymous',
    required: true 
  },
  timestamp: { 
    type: Date, 
    default: Date.now,
    required: true 
  }
});

// Index for efficient querying
auditSchema.index({ timestamp: -1 });
auditSchema.index({ taskId: 1, timestamp: -1 });

module.exports = mongoose.model('Audit', auditSchema);