import React, { useState, useEffect } from 'react';
import { Award, Check, AlertCircle, Lock, Clock } from 'lucide-react';
import { getRosterCost, scoreSeasonTeam } from '../lib/scoring';
import { saveSeasonTeam } from '../lib/store';
import { formatBerlinDateTime, hasRaceStarted } from '../lib/time';

export default function SeasonView({ state, currentUser, ridersById }) {
  const { riders, seasonTeams, users, config } = state;
  const budget = config.seasonBudget || 100;
  const deadlineIso = config.seasonDeadline || '2027-03-06T09:00:00Z';
  const isLocked = hasRaceStarted(deadlineIso);
  const savedRoster = seasonTeams[currentUser.id] || [];

  const [draft, setDraft] = useState(savedRoster);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setDraft(seasonTeams[currentUser.id] || []);
  }, [seasonTeams, currentUser.id]);

  const sortedRiders = [...riders].sort((a, b) => b.uciPoints - a.uciPoints);
  const currentCost = getRosterCost(draft, ridersById);

  const toggleRider = (id) => {
    if (isLocked) return;
    setErrorMsg('');
    if (draft.includes(id)) {
      setDraft(draft.filter((r) => r !== id));
    } else {
      if (draft.length >= 7) {
        setErrorMsg('Maximal 7 Fahrer in der Jahreswertung.');
        return;
      }
      const nextCost = getRosterCost([...draft, id], ridersById);
      if (nextCost > budget) {
        setErrorMsg(`Budget von ${budget} Mio überschritten (${nextCost} Mio).`);
        return;
      }
      setDraft([...draft, id]);
    }
  };

  const handleSave = async () => {
    if (isLocked) {
      setErrorMsg('Die Abgabefrist für die Jahreswertung ist abgelaufen.');
      return;
    }
    if (draft.length !== 7) {
      setErrorMsg('Bitte genau 7 Fahrer auswählen.');
      return;
    }
    await saveSeasonTeam(currentUser.id, draft);
    setSavedMsg('Jahresteam gespeichert!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const standings = users
    .map((u) => {
      const roster = seasonTeams[u.id] || [];
      return {
        user: u,
        roster,
        totalUci: scoreSeasonTeam(roster, ridersById),
        cost: getRosterCost(roster, ridersById),
      };
    })
    .sort((a, b) => b.totalUci - a.totalUci);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Builder */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-sky-400" />
            Dein Jahresteam ({draft.length}/7)
          </h3>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
              currentCost > budget
                ? 'bg-rose-500/15 text-rose-400'
                : 'bg-sky-500/15 text-sky-400'
            }`}
          >
            {currentCost} / {budget} Mio
          </span>
        </div>

        <div
          className={`flex items-center gap-2 text-xs rounded-xl px-3 py-2 border ${
            isLocked
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
              : 'bg-slate-950 border-slate-800 text-slate-300'
          }`}
        >
          {isLocked ? (
            <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          )}
          <span>
            {isLocked
              ? 'Abgabefrist abgelaufen — das Jahresteam ist für 2027 fixiert.'
              : `Abgabefrist: ${formatBerlinDateTime(deadlineIso)} Uhr MEZ (Strade-Bianche-Start)`}
          </span>
        </div>

        <div className="max-h-96 overflow-y-auto space-y-1.5 pr-1">
          {sortedRiders.map((r) => {
            const selected = draft.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                disabled={isLocked}
                onClick={() => toggleRider(r.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition disabled:opacity-60 disabled:cursor-not-allowed ${
                  selected
                    ? 'bg-sky-500/15 border-sky-500/50 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-left truncate">
                  <div className="font-medium">{r.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.team} · {r.uciPoints.toLocaleString('de-DE')} UCI
                  </div>
                </div>
                <span className="font-semibold text-sky-400 ml-2 shrink-0">
                  {r.price} Mio
                </span>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
        {savedMsg && (
          <div className="flex items-center gap-1.5 text-xs text-emerald-400">
            <Check className="w-4 h-4" />
            <span>{savedMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleSave}
          disabled={isLocked || draft.length !== 7}
          className="w-full bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold py-2 rounded-lg text-sm transition"
        >
          {isLocked ? 'Auswahl geschlossen' : 'Jahresteam speichern'}
        </button>
      </div>

      {/* Leaderboard */}
      <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="font-semibold text-white mb-4">
          Jahreswertung – UCI-Punkte Stand
        </h3>
        <div className="space-y-3">
          {standings.map((row, idx) => {
            const canSee = isLocked || row.user.id === currentUser.id;
            const hasSubmitted =
              Boolean(state.submissions?.[row.user.id]?.season) ||
              (row.roster || []).length === 7;
            return (
              <div
                key={row.user.id}
                className="bg-slate-950 border border-slate-800 rounded-xl p-4"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="font-semibold text-white">
                    <span className="text-slate-500 mr-2">{idx + 1}.</span>
                    {row.user.userName}
                  </div>
                  <div className="text-sm font-bold text-sky-400">
                    {canSee ? (
                      `${row.totalUci.toLocaleString('de-DE')} UCI-Pkt`
                    ) : hasSubmitted ? (
                      <span className="text-xs text-emerald-400">✓ Kader gewählt</span>
                    ) : (
                      <span className="text-xs text-slate-500">⏳ Noch offen</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {!canSee ? (
                    <span className="text-xs text-slate-500">
                      Kader erst ab Abgabefrist ({formatBerlinDateTime(deadlineIso)} Uhr) sichtbar
                    </span>
                  ) : row.roster.length === 0 ? (
                    <span className="text-xs text-slate-500">Noch kein Kader gewählt</span>
                  ) : (
                    row.roster.map((id) => {
                      const r = ridersById[id];
                      return (
                        <span
                          key={id}
                          className="text-[11px] bg-slate-900 border border-slate-800 text-slate-300 px-2 py-0.5 rounded-md"
                        >
                          {r?.name || id} ({r?.uciPoints?.toLocaleString('de-DE') || 0})
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
