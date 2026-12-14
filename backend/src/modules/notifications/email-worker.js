const notificationService = require('./notification-service');
const outboxRepository = require('./outbox-repository');

const ALERT_CHECK_EVERY_MS = 10 * 60 * 1000;

class EmailWorker {
  constructor() {
    this.timer = null;
    this.isRunning = false;
    this.isProcessing = false;
    this.intervalMs = 5000;
    this.lastAlertCheck = 0;
  }

  // Cada 10 minutos avisa en los logs si hay correos atascados o fallidos en la cola.
  async _checkQueueHealth() {
    const now = Date.now();
    if (now - this.lastAlertCheck < ALERT_CHECK_EVERY_MS) return;
    this.lastAlertCheck = now;
    const stats = await outboxRepository.getQueueStats();
    if (stats.failed > 0 || stats.pending > 20) {
      console.warn(
        `[EmailWorker] ALERTA cola de correos: failed=${stats.failed} pending=${stats.pending} processing=${stats.processing} sent=${stats.sent}. Revisa Panel Admin > Notificaciones (reintentar).`
      );
    }
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.timer = setInterval(async () => {
      if (this.isProcessing) return;
      this.isProcessing = true;
      try {
        await notificationService.processPendingOutbox();
        await this._checkQueueHealth();
      } catch (err) {
        console.error('[EmailWorker] Error procesando cola outbox:', err.message);
      } finally {
        this.isProcessing = false;
      }
    }, this.intervalMs);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
  }
}

module.exports = new EmailWorker();
