const { haversineDistanceKm } = require('../../shared/utils/geo-math');
const deepSeekClient = require('../../shared/config/deepseek-config');

class ReportConsensusJob {
  calculateConsensus(reports = [], minVotes = 2, maxDistanceKm = 0.5) {
    const verifiedAlerts = [];
    for (let i = 0; i < reports.length; i++) {
      let cluster = [reports[i]];
      for (let j = i + 1; j < reports.length; j++) {
        const d = haversineDistanceKm(reports[i].lat, reports[i].lng, reports[j].lat, reports[j].lng);
        if (d <= maxDistanceKm && reports[i].type === reports[j].type) {
          cluster.push(reports[j]);
        }
      }
      if (cluster.length >= minVotes) {
        verifiedAlerts.push({
          type: reports[i].type,
          lat: reports[i].lat,
          lng: reports[i].lng,
          confidence_score: Math.min(100, cluster.length * 35),
          confirmations: cluster.length,
        });
      }
    }
    return verifiedAlerts;
  }

  async evaluateConsensus(reports = []) {
    const safeReports = Array.isArray(reports) ? reports : [];
    const verified = this.calculateConsensus(safeReports);
    let aiSummary = null;
    let provider = 'deterministic_geo';

    if (deepSeekClient.isConfigured() && safeReports.length > 0) {
      const sample = safeReports.slice(0, 10).map((r) => ({ type: r.type, lat: r.lat, lng: r.lng }));
      const aiRes = await deepSeekClient.generateJson({
        prompt: `Reportes urbanos recibidos: ${JSON.stringify(sample)}. Clústeres verificados: ${verified.length}. Resume el consenso en JSON: { "summary": string, "priority": "low"|"medium"|"high" }.`,
        systemInstruction: 'Eres el moderador de consenso urbano de Synodos. Evalúa si hay convergencia de reportes ciudadanos sin incluir datos personales.'
      }).catch(() => null);
      if (aiRes && typeof aiRes === 'object' && typeof aiRes.summary === 'string') {
        aiSummary = aiRes.summary.trim().slice(0, 300);
        provider = 'deepseek';
      }
    }

    return {
      evaluated_at: new Date().toISOString(),
      reports_analyzed: safeReports.length,
      verified_clusters: verified.length,
      alerts: verified,
      ai_summary: aiSummary,
      provider
    };
  }
}

module.exports = new ReportConsensusJob();
