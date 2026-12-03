export const MONUMENT_MAX_RANK = 40;

export const STAGE_TOP20_POINTS = [
  30, 25, 21, 18, 16, 14, 13, 12, 11, 10,
  9, 8, 7, 6, 5, 4, 3, 2, 2, 1,
];

export const GC_TOP15_POINTS = [
  120, 95, 80, 65, 55, 45, 38, 32, 26, 22, 18, 14, 10, 7, 5,
];

export const JERSEY_TOP5_POINTS = [40, 25, 15, 10, 5];
export const YOUTH_TOP3_POINTS = [30, 18, 10];

/**
 * Computes rank points for a single Monument rider pick.
 * Ranks >= 40, DNF, DNS, OTL, DSQ or missing results all receive 40 points.
 */
export function getMonumentRiderPoints(rankValue) {
  if (rankValue === null || rankValue === undefined) {
    return MONUMENT_MAX_RANK;
  }
  const numeric = Number(rankValue);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric >= MONUMENT_MAX_RANK) {
    return MONUMENT_MAX_RANK;
  }
  return Math.floor(numeric);
}

/**
 * Scores a user's 2-rider pick for a single Monument.
 * Lower total points is better.
 */
export function scoreMonumentEntry(picks = [], resultsByRiderId = {}) {
  const normalized = [picks[0] || null, picks[1] || null];
  const breakdown = normalized.map((riderId) => {
    if (!riderId) {
      return { riderId: null, rawRank: '—', points: MONUMENT_MAX_RANK };
    }
    const rawRank = resultsByRiderId[riderId] ?? 'DNF';
    return {
      riderId,
      rawRank,
      points: getMonumentRiderPoints(rawRank),
    };
  });
  const total = breakdown.reduce((sum, item) => sum + item.points, 0);
  return { total, breakdown };
}

/**
 * Computes active 7-rider roster for a given stage number (1-indexed)
 * after applying transfers whose effectiveFromStage <= stageNumber.
 */
export function getActiveRosterForStage(initialRoster = [], transfers = [], stageNumber = 99) {
  let active = [...initialRoster];
  const sortedTransfers = [...transfers]
    .filter((t) => Number(t.effectiveFromStage) <= stageNumber)
    .sort((a, b) => Number(a.effectiveFromStage) - Number(b.effectiveFromStage));

  for (const t of sortedTransfers) {
    const idx = active.indexOf(t.outRiderId);
    if (idx !== -1 && t.inRiderId) {
      active[idx] = t.inRiderId;
    }
  }
  return active;
}

/**
 * Scores a user's Grand Tour team across all completed stages + final classification.
 */
export function scoreGrandTourTeam(team, grandTour) {
  if (!team || !Array.isArray(team.roster) || team.roster.length === 0) {
    return { total: 0, stagePoints: 0, finalPoints: 0, perStage: [] };
  }

  let stagePoints = 0;
  const perStage = [];

  for (const stage of grandTour.stages || []) {
    const activeRoster = getActiveRosterForStage(
      team.roster,
      team.transfers || [],
      stage.stageNumber
    );
    let pts = 0;
    const top20 = stage.top20 || [];
    for (const riderId of activeRoster) {
      const idx = top20.indexOf(riderId);
      if (idx !== -1 && idx < STAGE_TOP20_POINTS.length) {
        pts += STAGE_TOP20_POINTS[idx];
      }
    }
    stagePoints += pts;
    perStage.push({ stageNumber: stage.stageNumber, name: stage.name, points: pts });
  }

  let finalPoints = 0;
  const finalRoster = getActiveRosterForStage(team.roster, team.transfers || [], 999);
  const fc = grandTour.finalClassification || {};

  for (const riderId of finalRoster) {
    const gcIdx = (fc.gc || []).indexOf(riderId);
    if (gcIdx !== -1 && gcIdx < GC_TOP15_POINTS.length) {
      finalPoints += GC_TOP15_POINTS[gcIdx];
    }
    const ptsIdx = (fc.points || []).indexOf(riderId);
    if (ptsIdx !== -1 && ptsIdx < JERSEY_TOP5_POINTS.length) {
      finalPoints += JERSEY_TOP5_POINTS[ptsIdx];
    }
    const komIdx = (fc.kom || []).indexOf(riderId);
    if (komIdx !== -1 && komIdx < JERSEY_TOP5_POINTS.length) {
      finalPoints += JERSEY_TOP5_POINTS[komIdx];
    }
    const youthIdx = (fc.youth || []).indexOf(riderId);
    if (youthIdx !== -1 && youthIdx < YOUTH_TOP3_POINTS.length) {
      finalPoints += YOUTH_TOP3_POINTS[youthIdx];
    }
  }

  return {
    total: stagePoints + finalPoints,
    stagePoints,
    finalPoints,
    perStage,
  };
}

/**
 * Scores a user's Season Fantasy (Jahreswertung) 7-rider team by total UCI points.
 */
export function scoreSeasonTeam(roster = [], ridersById = {}) {
  let total = 0;
  for (const riderId of roster) {
    const rider = ridersById[riderId];
    if (rider) {
      total += Number(rider.uciPoints || 0);
    }
  }
  return total;
}

/**
 * Calculates total price of a roster.
 */
export function getRosterCost(roster = [], ridersById = {}) {
  return roster.reduce((sum, id) => sum + Number(ridersById[id]?.price || 0), 0);
}
