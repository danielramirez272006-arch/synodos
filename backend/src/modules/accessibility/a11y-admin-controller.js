const a11yService = require('./a11y-service');
const { success, badRequest, notFound } = require('../../shared/utils/http-response');

class AccessibilityAdminController {
  async listBarrierReports(req, res, next) {
    try {
      const reports = await a11yService.listBarrierReports({
        status: req.query?.status || 'pending',
        limit: req.query?.limit,
      });
      return success(res, reports);
    } catch (err) {
      next(err);
    }
  }

  async updateBarrierReportStatus(req, res, next) {
    try {
      const status = String(req.body?.status || '').trim();
      if (!['reviewed', 'rejected'].includes(status)) {
        return badRequest(res, "status debe ser 'reviewed' o 'rejected'.");
      }
      const report = await a11yService.updateBarrierReportStatus(req.params.id, status, req.user?.id);
      if (!report) return notFound(res, 'Reporte de accesibilidad no encontrado.');
      return success(res, report);
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AccessibilityAdminController();
