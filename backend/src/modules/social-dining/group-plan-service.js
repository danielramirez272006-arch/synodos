const groupPlanRepository = require('./group-plan-repository');
const sseBroadcaster = require('../../shared/realtime/sse-broadcaster');

class GroupPlanService {
  async getPlan(code, currentActor = null, guestToken = null) {
    const plan = await groupPlanRepository.findByCode(code, {
      guestToken,
      actorEmail: currentActor?.email || null,
    });
    if (!plan) return null;

    // Mascarar información sensible para visitantes generales
    const isOrganizer = Boolean(
      currentActor &&
      (String(currentActor.id) === String(plan.organizer_id) || currentActor.role === 'admin')
    );

    const sanitizedGuests = plan.guests.map(g => ({
      id: g.id,
      name: g.name,
      attendance_status: g.attendance_status,
      // Solo el organizador o el propio invitado ve el email/teléfono
      email: isOrganizer ? g.email : undefined,
    }));

    return {
      ...plan,
      guests: sanitizedGuests,
      user_permissions: {
        can_edit: Boolean(isOrganizer),
        can_confirm: Boolean(isOrganizer),
        can_vote: true,
      }
    };
  }

  async createPlan(data, organizerId) {
    const result = await groupPlanRepository.createPlan({
      title: data.title,
      organizerId,
      budgetCrc: data.budget_crc,
      options: data.options || [],
    });
    return result;
  }

  async joinAsGuest(planCode, name, email = null, phone = null) {
    const plan = await groupPlanRepository.findByCode(planCode);
    if (!plan) throw new Error('PLAN_NOT_FOUND');

    const guest = await groupPlanRepository.addGuest(plan.id, name, email, phone);
    sseBroadcaster.broadcast(`plan:${planCode}`, 'GUEST_JOINED', { name: guest.name });
    return guest;
  }

  async castVote(planCode, guestToken, optionId, voteType, currentActor = null) {
    if (!['can', 'prefer', 'cannot'].includes(voteType)) {
      throw new Error('INVALID_VOTE_TYPE');
    }

    const plan = await groupPlanRepository.findByCode(planCode);
    if (!plan) throw new Error('PLAN_NOT_FOUND');

    let guest = guestToken ? await groupPlanRepository.findGuestByToken(plan.id, guestToken) : null;
    if (!guest && currentActor?.id) {
      const actorName = String(currentActor.name || currentActor.email?.split('@')[0] || 'Participante').trim();
      guest = await groupPlanRepository.addGuest(plan.id, actorName, currentActor.email || null, null);
    }
    if (!guest) throw new Error('INVALID_GUEST_TOKEN');

    const result = await groupPlanRepository.voteOption(plan.id, guest.id, optionId, voteType);
    sseBroadcaster.broadcast(`plan:${planCode}`, 'VOTE_UPDATED', { optionId, voteType, guestName: guest.name });
    return { ...result, guest_token: guest.guest_token };
  }

  async confirmPlan(planCode, organizerId, selectedOptionId, actorRole = 'client') {
    const plan = await groupPlanRepository.findByCode(planCode);
    if (!plan) throw new Error('PLAN_NOT_FOUND');

    const result = await groupPlanRepository.confirmPlan(plan.id, organizerId, selectedOptionId, actorRole);
    sseBroadcaster.broadcast(`plan:${planCode}`, 'PLAN_CONFIRMED', { selectedOptionId, revision: result.revision });
    return result;
  }

  async handleProposalDecision(planCode, proposalId, decision, expectedRevision, actorId) {
    const plan = await groupPlanRepository.findByCode(planCode);
    if (!plan) throw new Error('PLAN_NOT_FOUND');
    if (String(plan.organizer_id) !== String(actorId)) {
      throw new Error('UNAUTHORIZED_ORGANIZER');
    }

    if (decision === 'accept') {
      const result = await groupPlanRepository.applyProposal(plan.id, proposalId, expectedRevision, actorId);
      sseBroadcaster.broadcast(`plan:${planCode}`, 'PROPOSAL_ACCEPTED', {
        new_revision: result.new_revision,
        new_option_id: result.new_option_id,
      });
      return result;
    } else {
      await groupPlanRepository.rejectProposal(plan.id, proposalId, actorId);
      sseBroadcaster.broadcast(`plan:${planCode}`, 'PROPOSAL_REJECTED', { proposalId });
      return { ok: true, status: 'rejected' };
    }
  }

  async editPlan(planCode, organizerId, updates) {
    const plan = await groupPlanRepository.findByCode(planCode);
    if (!plan) throw new Error('PLAN_NOT_FOUND');

    const result = await groupPlanRepository.updatePlanManual(plan.id, organizerId, updates);
    sseBroadcaster.broadcast(`plan:${planCode}`, 'PLAN_UPDATED', { revision: result.revision });
    return result;
  }
}

module.exports = new GroupPlanService();
