/**
 * Timezone-safe helpers for Europe/Berlin (MEZ/MESZ) display and UTC comparisons.
 */

export function hasRaceStarted(startTimeIso, status) {
  if (status === 'finished' || status === 'active') return true;
  if (!startTimeIso) return false;
  return Date.now() >= new Date(startTimeIso).getTime();
}

export function formatBerlinDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBerlinDate(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('de-DE', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
