const { haversineDistanceKm } = require('../../shared/utils/geo-math');
const deepSeekClient = require('../../shared/config/deepseek-config');

function esReporteValido(report) {
  return Boolean(
    report && typeof report.type === 'string' && report.type.trim() &&
    Number.isFinite(Number(report.lat)) && Number.isFinite(Number(report.lng)) &&
    Number(report.lat) >= -90 && Number(report.lat) <= 90 &&
    Number(report.lng) >= -180 && Number(report.lng) <= 180
  );
}

class ReportConsensusJob {
  constructor() {
    this.aiSummaries = new Map();
  }

  calculateConsensus(reports = [], minVotes = 2, maxDistanceKm = 0.5) {
    const safeReports = Array.isArray(reports) ? reports.filter(esReporteValido) : [];
    const verifiedAlerts = [];
    const clustered = new Set();
    for (let i = 0; i < safeReports.length; i++) {
      if (clustered.has(i)) continue;
      let cluster = [safeReports[i]];
      const clusterIndices = [i];
      for (let j = i + 1; j < safeReports.length; j++) {
        if (clustered.has(j)) continue;
        const d = haversineDistanceKm(safeReports[i].lat, safeReports[i].lng, safeReports[j].lat, safeReports[j].lng);
        if (d <= maxDistanceKm && safeReports[i].type === safeReports[j].type) {
          cluster.push(safeReports[j]);
          clusterIndices.push(j);
        }
      }
      if (cluster.length >= minVotes) {
        clusterIndices.forEach((index) => clustered.add(index));
        verifiedAlerts.push({
          type: safeReports[i].type,
          lat: safeReports[i].lat,
          lng: safeReports[i].lng,
          confidence_score: Math.min(100, cluster.length * 35),
          confirmations: cluster.length,
        });
      }
    }
    return verifiedAlerts;
  }

  async evaluateConsensus(reports = []) {
    const safeReports = Array.isArray(reports) ? reports.filter(esReporteValido) : [];
    const verified = this.calculateConsensus(safeReports);
    let aiSummary = null;
    let provider = 'deterministic_geo';

    if (deepSeekClient.isConfigured() && safeReports.length > 0) {
      const typeCounts = safeReports.reduce((counts, report) => {
        const rawType = String(report?.type || '').toLowerCase();
        const type = /^[a-z0-9_-]{1,40}$/.test(rawType) ? rawType : 'other';
        counts[type] = (counts[type] || 0) + 1;
        return counts;
      }, {});
      const cacheKey = JSON.stringify({ typeCounts, verifiedClusters: verified.length });
      if (this.aiSummaries.has(cacheKey)) {
        aiSummary = this.aiSummaries.get(cacheKey);
        provider = 'deepseek_cached';
      } else {
        const aiRes = await deepSeekClient.generateJson({
          prompt: `Cantidad de reportes por categoría: ${JSON.stringify(typeCounts)}. Clústeres geográficos verificados localmente: ${verified.length}. Resume solo estas métricas en JSON: { "summary": string, "priority": "low"|"medium"|"high" }.`,
          systemInstruction: 'Eres el moderador de consenso urbano de Synodos. Resume métricas agregadas. No solicites ni infieras ubicaciones, notas o identidades de quienes reportan.'
        }).catch(() => null);
        if (aiRes && typeof aiRes === 'object' && typeof aiRes.summary === 'string' && aiRes.summary.trim()) {
          aiSummary = aiRes.summary.trim().slice(0, 300);
          provider = 'deepseek';
          this.aiSummaries.set(cacheKey, aiSummary);
          if (this.aiSummaries.size > 20) this.aiSummaries.delete(this.aiSummaries.keys().next().value);
        }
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
