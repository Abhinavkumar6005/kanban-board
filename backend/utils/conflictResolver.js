class ConflictResolver {
  constructor() {
    this.pendingUpdates = new Map(); // Track pending updates
    this.updateQueue = new Map(); // Queue for sequential processing
  }

  // Optimistic locking with version check
  async resolveConflict(currentTask, incomingUpdate, saveFunction) {
    // Check if the task has pending updates
    if (this.pendingUpdates.has(currentTask.id)) {
      const pending = this.pendingUpdates.get(currentTask.id);
      
      // Queue this update if there's already a pending one
      if (!this.updateQueue.has(currentTask.id)) {
        this.updateQueue.set(currentTask.id, []);
      }
      
      return new Promise((resolve, reject) => {
        this.updateQueue.get(currentTask.id).push({
          update: incomingUpdate,
          resolve,
          reject,
          timestamp: Date.now()
        });
        
        // Process queue after current update completes
        setTimeout(() => this.processQueue(currentTask.id, saveFunction), 100);
      });
    }
    
    // Mark as pending
    this.pendingUpdates.set(currentTask.id, {
      startTime: Date.now(),
      version: currentTask.version
    });
    
    try {
      // Check version conflict
      if (incomingUpdate.version && incomingUpdate.version < currentTask.version) {
        throw new Error('CONFLICT_DETECTED');
      }
      
      // Apply the update
      const result = await saveFunction();
      
      // Clear pending and process next in queue
      this.pendingUpdates.delete(currentTask.id);
      this.processQueue(currentTask.id, saveFunction);
      
      return result;
    } catch (error) {
      this.pendingUpdates.delete(currentTask.id);
      throw error;
    }
  }
  
  async processQueue(taskId, saveFunction) {
    const queue = this.updateQueue.get(taskId);
    if (!queue || queue.length === 0) {
      this.updateQueue.delete(taskId);
      return;
    }
    
    const nextUpdate = queue.shift();
    try {
      const result = await this.resolveConflict(
        await saveFunction.getCurrentTask(),
        nextUpdate.update,
        saveFunction
      );
      nextUpdate.resolve(result);
    } catch (error) {
      nextUpdate.reject(error);
    }
  }
  
  // Merge concurrent updates when possible
  mergeUpdates(update1, update2) {
    // If updates are compatible, merge them
    if (update1.status === update2.status && 
        update1.order === update2.order) {
      return update1;
    }
    
    // Take the latest update based on timestamp
    return update2.timestamp > update1.timestamp ? update2 : update1;
  }
}

module.exports = new ConflictResolver();