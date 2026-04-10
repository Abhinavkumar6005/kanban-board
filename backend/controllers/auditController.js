const Audit = require('../models/Audit');

class AuditController {
  async getAuditLogs(req, res) {
    try {
      const { limit = 100, taskId } = req.query;
      
      let query = {};
      if (taskId) {
        query.taskId = taskId;
      }
      
      const audits = await Audit.find(query)
        .sort({ timestamp: -1 })
        .limit(parseInt(limit));
      
      res.json({
        success: true,
        data: audits
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
  
  async getTaskAudit(req, res) {
    try {
      const { taskId } = req.params;
      
      const audits = await Audit.find({ taskId })
        .sort({ timestamp: -1 });
      
      res.json({
        success: true,
        data: audits
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }
}

module.exports = new AuditController();