import React, { useState, useEffect } from 'react';
import { Trophy, Check, Lock } from 'lucide-react';
import { scoreMonumentEntry } from '../lib/scoring';
import { saveMonumentPick } from '../lib/store';
import { formatBerlinDateTime, hasRaceStarted } from '../lib/time';

export default function MonumentsView({ state, currentUser, ridersById }) {
  const monuments = [...(state.monuments || [])].sort((a, b) =>
    (a.date || '').localeCompare(b.date || '')
  );
  const { monumentPicks, users } = state;
  const [selectedId, setSelectedId] = useState(
    () => monuments.find((m) => m.status === 'open')?.id || monuments[0]?.id
  );
  const monument = monuments.find((m) => m.id === selectedId) || monuments[0];

  const existingPicks = monumentPicks[monument?.id]?.[currentUser.id] || [];
  const [pick1, setPick1] = useState(existingPicks[0] || '');
  const [pick2, setPick2] = useState(existingPicks[1] || '');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    const p = monumentPicks[monument?.id]?.[currentUser.id] || [];
    setPick1(p[0] || '');
    setPick2(p[1] || '');
    setSavedMsg('');
  }, [monument?.id, currentUser.id, monumentPicks]);

  if (!monument) return null;

  const isStarted = hasRaceStarted(monument.startTime, monument.status);
  const isLocked = isStarted;
  const startlistSet = new Set(monument.startlist || []);
  const startlistRiders = (monument.startlist || [])
    .map((id) => ridersById[id])
    .filter(Boolean);
  const otherRiders = (state.riders || [])
    .filter((r) => !startlistSet.has(r.id))
    .sort((a, b) => (b.uciPoints || 0) - (a.uciPoints || 0));

  const handleSave = async (e) => {
    e.preventDefault();
    if (!pick1 || !pick2 || pick1 === pick2) return;
    await saveMonumentPick(monument.id, currentUser.id, [pick1, pick2]);
    setSavedMsg('Tipps gespeichert!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const raceStandings = users
    .map((u) => {
      const picks = monumentPicks[monument.id]?.[u.id] || [];
      const scored = scoreMonumentEntry(picks, monument.results || {});
      return { user: u, picks, ...scored };
    })
    .sort((a, b) => a.total - b.total);

  return (
    <div className="space-y-6">
      {/* Monument Tabs */}
      <div className="flex flex-wrap gap-2">
        {monuments.map((m) => (
          <button
            key={m.id}
            onClick={() => setSelectedId(m.id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition ${
              m.id === monument.id
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {m.name}
            <span className="ml-2 text-xs opacity-75">
              {m.status === 'finished' ? '✓' : m.status === 'open' ? '• Offen' : 'Bald'}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pick Form */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Deine 2 Tipps
            </h3>
            <span className="text-xs text-slate-400">
              {monument.startTime
                ? `${formatBerlinDateTime(monument.startTime)} MEZ/MESZ`
                : monument.date}
            </span>
          </div>

          {isLocked ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-400 flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-500" />
              <span>
                {monument.status === 'finished'
                  ? 'Dieses Monument ist bereits ausgewertet.'
                  : 'Das Rennen hat begonnen — Tipps sind gesperrt.'}
              </span>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tipp 1</label>
                <select
                  value={pick1}
                  onChange={(e) => setPick1(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                  required
                >
                  <option value="">Fahrer wählen...</option>
                  {startlistRiders.length > 0 && (
                    <optgroup label="Auf der Startliste">
                      {startlistRiders.map((r) => (
                        <option key={r.id} value={r.id} disabled={r.id === pick2}>
                          {r.name} ({r.team})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherRiders.length > 0 && (
                    <optgroup label="Weitere Fahrer">
                      {otherRiders.map((r) => (
                        <option key={r.id} value={r.id} disabled={r.id === pick2}>
                          {r.name} ({r.team})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Tipp 2</label>
                <select
                  value={pick2}
                  onChange={(e) => setPick2(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                  required
                >
                  <option value="">Fahrer wählen...</option>
                  {startlistRiders.length > 0 && (
                    <optgroup label="Auf der Startliste">
                      {startlistRiders.map((r) => (
                        <option key={r.id} value={r.id} disabled={r.id === pick1}>
                          {r.name} ({r.team})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherRiders.length > 0 && (
                    <optgroup label="Weitere Fahrer">
                      {otherRiders.map((r) => (
                        <option key={r.id} value={r.id} disabled={r.id === pick1}>
                          {r.name} ({r.team})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
              <button
                type="submit"
                disabled={!pick1 || !pick2 || pick1 === pick2}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold py-2 rounded-lg text-sm transition"
              >
                Tipps speichern
              </button>
              {savedMsg && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span>{savedMsg}</span>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Standings Table */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white">
              Wertung: {monument.name}
            </h3>
            <span className="text-xs text-slate-400">
              DNF / DNS / Rang ≥ 40 = 40 Pkt
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs text-slate-400 border-b border-slate-800">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Spieler</th>
                  <th className="pb-2">Tipp 1</th>
                  <th className="pb-2">Tipp 2</th>
                  <th className="pb-2 text-right">Summe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {raceStandings.map((row, idx) => {
                  const canSeePicks = isStarted || row.user.id === currentUser.id;
                  const hasSubmitted =
                    Boolean(state.submissions?.[row.user.id]?.monuments?.[monument.id]) ||
                    (row.picks || []).length === 2;
                  return (
                    <tr key={row.user.id}>
                      <td className="py-2.5 text-slate-500">{idx + 1}.</td>
                      <td className="py-2.5 font-medium text-white">
                        {row.user.userName}
                      </td>
                      {canSeePicks ? (
                        row.breakdown.map((b, i) => (
                          <td key={i} className="py-2.5 text-slate-300">
                            {b.riderId ? (
                              <span>
                                {ridersById[b.riderId]?.name || b.riderId}{' '}
                                {monument.status === 'finished' && (
                                  <span className="text-xs text-slate-400">
                                    ({b.rawRank} → {b.points})
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-slate-600">Kein Tipp</span>
                            )}
                          </td>
                        ))
                      ) : (
                        <td colSpan={2} className="py-2.5 text-xs">
                          {hasSubmitted ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                              ✓ Tipp abgegeben (versteckt)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400 bg-slate-950 border border-slate-800 px-2 py-0.5 rounded-full">
                              ⏳ Noch offen
                            </span>
                          )}
                        </td>
                      )}
                      <td className="py-2.5 text-right font-semibold text-amber-400">
                        {monument.status === 'finished' ? `${row.total} Pkt` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
