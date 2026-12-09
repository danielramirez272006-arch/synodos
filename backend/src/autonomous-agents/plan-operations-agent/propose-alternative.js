const { execute, getDialect } = require('../../shared/config/database');
const placesRepository = require('../../modules/places/places-repository');
const deepSeekClient = require('../../shared/config/deepseek-config');

class ProposeAlternative {
  async generateAndRegisterProposal(planId, currentRevision, reason) {
    // Consultar lugares alternativos en el catálogo compartido
    const backupPlaces = await placesRepository.findAll({ category: 'cafe', limit: 3 });
    const selectedPlace = (Array.isArray(backupPlaces) ? backupPlaces : [])
      .find((place) => place?.id && (place.name || place.nombre));
    if (!selectedPlace) return null;
    const selectedPlaceName = String(selectedPlace.name || selectedPlace.nombre).trim();
    const selectedPlaceAddress = String(selectedPlace.address || selectedPlace.direccion || 'GAM').trim();

    let title = 'Plan B: Recorrido Gastronómico Resguardado';
    let notes = 'Refugio bajo techo con menú de repostería artesanal';
    let estimatedCostCrc = 9000;

    if (deepSeekClient.isConfigured()) {
      const aiProposal = await deepSeekClient.generateJson({
        prompt: `Motivo de afectación del plan: "${String(reason || 'Cambio de clima o evento cancelado')}". Lugar alternativo disponible: "${selectedPlaceName}" (${selectedPlaceAddress}). Devuelve JSON con { "title": string, "notes": string, "estimated_cost_crc": number }.`,
        systemInstruction: 'Eres el agente de operaciones de Synodos Costa Rica. Propón un Plan B breve, realista y bajo techo en español.'
      }).catch(() => null);

      if (aiProposal && typeof aiProposal === 'object') {
        if (typeof aiProposal.title === 'string' && aiProposal.title.trim()) title = aiProposal.title.trim().slice(0, 120);
        if (typeof aiProposal.notes === 'string' && aiProposal.notes.trim()) notes = aiProposal.notes.trim().slice(0, 240);
        if (Number.isFinite(Number(aiProposal.estimated_cost_crc)) &&
            Number(aiProposal.estimated_cost_crc) > 0 && Number(aiProposal.estimated_cost_crc) <= 500000) {
          estimatedCostCrc = Math.round(Number(aiProposal.estimated_cost_crc));
        }
      }
    }

    const proposalId = `prp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const parsedRevision = Number(currentRevision);
    const rev = Number.isSafeInteger(parsedRevision) && parsedRevision >= 0 ? parsedRevision : 1;
    const alternativeData = {
      title,
      estimated_cost_crc: estimatedCostCrc,
      stops: [
        {
          place_id: selectedPlace.id,
          event_id: null,
          start_time: new Date(Date.now() + 3600000).toISOString(),
          end_time: new Date(Date.now() + 7200000).toISOString(),
          notes
        }
      ]
    };
    const serialized = JSON.stringify(alternativeData);

    if (getDialect() === 'postgres') {
      await execute(
        `INSERT INTO plan_proposals (id, plan_id, base_revision, plan_revision, reason, suggested_changes, alternative_data, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [proposalId, planId, rev, rev, reason, serialized, serialized]
      );
    } else {
      await execute(
        `INSERT INTO plan_proposals (id, plan_id, plan_revision, reason, alternative_data, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
        [proposalId, planId, rev, reason, serialized]
      );
    }

    return { id: proposalId, planId, currentRevision: rev, reason, alternativeData };
  }
}

module.exports = new ProposeAlternative();
