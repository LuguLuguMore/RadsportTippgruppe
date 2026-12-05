import React, { useState, useEffect } from 'react';
import { Mountain, ArrowLeftRight, Check, AlertCircle } from 'lucide-react';
import {
  getActiveRosterForStage,
  getRosterCost,
  scoreGrandTourTeam,
} from '../lib/scoring';
import { saveGrandTourTeam } from '../lib/store';
import { formatBerlinDateTime, hasRaceStarted } from '../lib/time';

export default function GrandTourView({ state, currentUser, ridersById, t }) {
  const { grandTours, grandTourTeams, users } = state;
  const [selectedTourId, setSelectedTourId] = useState(
    () => grandTours.find((g) => g.status === 'active')?.id || grandTours[0]?.id
  );
  const tour = grandTours.find((g) => g.id === selectedTourId) || grandTours[0];

  const myTeam = grandTourTeams[tour?.id]?.[currentUser.id] || {
    roster: [],
    transfers: [],
  };

  const [draftRoster, setDraftRoster] = useState(myTeam.roster || []);
  const [transferOut, setTransferOut] = useState('');
  const [transferIn, setTransferIn] = useState('');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showAllRiders, setShowAllRiders] = useState(false);

  useEffect(() => {
    const t = grandTourTeams[tour?.id]?.[currentUser.id] || {
      roster: [],
      transfers: [],
    };
    setDraftRoster(t.roster || []);
    setTransferOut('');
    setTransferIn('');
    setFeedback('');
    setErrorMsg('');
  }, [tour?.id, currentUser.id, grandTourTeams]);

  if (!tour) return null;

  const startlistSet = new Set(tour.startlist || []);
  const availableRiders = (
    showAllRiders || startlistSet.size === 0
      ? state.riders || []
      : (tour.startlist || []).map((id) => ridersById[id]).filter(Boolean)
  ).sort((a, b) => b.price - a.price);

  const hasInitialTeam = (myTeam.roster || []).length === 7;
  const activeRoster = hasInitialTeam
    ? getActiveRosterForStage(myTeam.roster, myTeam.transfers || [], 999)
    : draftRoster;
  const currentCost = getRosterCost(activeRoster, ridersById);
  const remainingTransfers = (tour.maxTransfers || 2) - (myTeam.transfers || []).length;

  const toggleDraftRider = (riderId) => {
    setErrorMsg('');
    if (draftRoster.includes(riderId)) {
      setDraftRoster(draftRoster.filter((id) => id !== riderId));
    } else {
      if (draftRoster.length >= 7) {
        setErrorMsg('Maximal 7 Fahrer erlaubt.');
        return;
      }
      const nextCost = getRosterCost([...draftRoster, riderId], ridersById);
      if (nextCost > tour.budget) {
        setErrorMsg(`Budget von ${tour.budget} Mio überschritten (${nextCost} Mio).`);
        return;
      }
      setDraftRoster([...draftRoster, riderId]);
    }
  };

  const handleSaveInitialTeam = async () => {
    if (draftRoster.length !== 7) {
      setErrorMsg('Bitte genau 7 Fahrer auswählen.');
      return;
    }
    if (getRosterCost(draftRoster, ridersById) > tour.budget) {
      setErrorMsg(`Budget von ${tour.budget} Mio überschritten.`);
      return;
    }
    await saveGrandTourTeam(tour.id, currentUser.id, {
      roster: draftRoster,
      transfers: [],
    });
    setFeedback('Kader gespeichert!');
    setTimeout(() => setFeedback(''), 2500);
  };

  const handleExecuteTransfer = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!transferOut || !transferIn) return;
    if (remainingTransfers <= 0) {
      setErrorMsg('Keine Transfers mehr übrig.');
      return;
    }
    const simulatedRoster = activeRoster.map((id) =>
      id === transferOut ? transferIn : id
    );
    const nextCost = getRosterCost(simulatedRoster, ridersById);
    if (nextCost > tour.budget) {
      setErrorMsg(`Transfer sprengt das Budget (${nextCost}/${tour.budget} Mio).`);
      return;
    }
    const nextTransfers = [
      ...(myTeam.transfers || []),
      {
        outRiderId: transferOut,
        inRiderId: transferIn,
        effectiveFromStage: (tour.currentStage || 0) + 1,
        createdAt: new Date().toISOString(),
      },
    ];
    await saveGrandTourTeam(tour.id, currentUser.id, {
      roster: myTeam.roster,
      transfers: nextTransfers,
    });
    setTransferOut('');
    setTransferIn('');
    setFeedback(`Transfer aktiv ab Etappe ${(tour.currentStage || 0) + 1}!`);
    setTimeout(() => setFeedback(''), 3000);
  };

  const tourStarted = hasRaceStarted(tour.startTime, tour.status);
  const standings = users
    .map((u) => {
      const team = grandTourTeams[tour.id]?.[u.id];
      const scored = scoreGrandTourTeam(team, tour);
      return { user: u, team, ...scored };
    })
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-6">
      {/* Tour Selector */}
      <div className="flex flex-wrap gap-2">
        {grandTours.map((g) => (
          <button
            key={g.id}
            onClick={() => setSelectedTourId(g.id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition ${
              g.id === tour.id
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
          >
            {g.name}
            <span className="ml-2 text-xs opacity-75">
              {g.status === 'active'
                ? `Etappe ${g.currentStage}/${g.totalStages}`
                : g.status === 'finished'
                ? 'Beendet'
                : 'Bald'}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Team / Transfer Builder */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <Mountain className="w-4 h-4 text-emerald-400" />
              {t('yourRoster')} ({activeRoster.length}/7)
            </h3>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                currentCost > tour.budget
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              {currentCost} / {tour.budget} Mio
            </span>
          </div>

          {!hasInitialTeam ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  {t('choose7Riders')}
                </p>
                <button
                  type="button"
                  onClick={() => setShowAllRiders((v) => !v)}
                  className="text-[11px] text-emerald-400 hover:underline shrink-0"
                >
                  {showAllRiders ? t('onlyStartlist') : t('showAllRiders')}
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                {availableRiders.map((r) => {
                  const selected = draftRoster.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => toggleDraftRider(r.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs border transition ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate text-left">
                        <span className="font-medium">{r.name}</span>{' '}
                        <span className="text-slate-500">({r.team})</span>
                      </span>
                      <span className="font-semibold text-emerald-400 ml-2 shrink-0">
                        {r.price} Mio
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleSaveInitialTeam}
                disabled={draftRoster.length !== 7}
                className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold py-2 rounded-lg text-sm transition"
              >
                {t('save7Roster')}
              </button>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                {activeRoster.map((id) => {
                  const r = ridersById[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-200">
                        {r?.name || id}
                      </span>
                      <span className="text-slate-400">{r?.price || 0} Mio</span>
                    </div>
                  );
                })}
              </div>

              {/* Transfer Box */}
              <div className="pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                    Transfers ({remainingTransfers}/{tour.maxTransfers} übrig)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Ab Etappe {(tour.currentStage || 0) + 1}
                  </span>
                </div>

                {remainingTransfers > 0 ? (
                  <form onSubmit={handleExecuteTransfer} className="space-y-2">
                    <select
                      value={transferOut}
                      onChange={(e) => setTransferOut(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
                      required
                    >
                      <option value="">Raus: Fahrer wählen...</option>
                      {activeRoster.map((id) => (
                        <option key={id} value={id}>
                          {ridersById[id]?.name || id} ({ridersById[id]?.price || 0} Mio)
                        </option>
                      ))}
                    </select>
                    <select
                      value={transferIn}
                      onChange={(e) => setTransferIn(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white"
                      required
                    >
                      <option value="">Rein: Neuer Fahrer...</option>
                      {availableRiders
                        .filter((r) => !activeRoster.includes(r.id))
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.price} Mio)
                          </option>
                        ))}
                    </select>
                    <button
                      type="submit"
                      className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold py-2 rounded-lg text-xs transition"
                    >
                      Transfer durchführen
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-500">
                    Alle Transfers für diese Grand Tour wurden genutzt.
                  </p>
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <div className="flex items-center gap-2 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {feedback && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <Check className="w-4 h-4" />
              <span>{feedback}</span>
            </div>
          )}
        </div>

        {/* Standings & Stage Breakdown */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="font-semibold text-white mb-4">
              {t('overallStanding')}: {tour.name}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="text-xs text-slate-400 border-b border-slate-800">
                    <th className="pb-2">#</th>
                    <th className="pb-2">{t('player')}</th>
                    <th className="pb-2 text-right">{t('stagesTop20')}</th>
                    <th className="pb-2 text-right">{t('finalClass')}</th>
                    <th className="pb-2 text-right">{t('total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {standings.map((row, idx) => {
                    const canSee = tourStarted || row.user.id === currentUser.id;
                    const hasSubmitted =
                      Boolean(state.submissions?.[row.user.id]?.grandTours?.[tour.id]) ||
                      (row.team?.roster || []).length === 7;
                    return (
                      <tr key={row.user.id}>
                        <td className="py-2.5 text-slate-500">{idx + 1}.</td>
                        <td className="py-2.5 font-medium text-white">
                          {row.user.userName}
                        </td>
                        <td className="py-2.5 text-right text-slate-300">
                          {canSee ? row.stagePoints : '—'}
                        </td>
                        <td className="py-2.5 text-right text-slate-300">
                          {canSee ? row.finalPoints : '—'}
                        </td>
                        <td className="py-2.5 text-right font-semibold text-emerald-400">
                          {canSee ? (
                            `${row.total} Pkt`
                          ) : hasSubmitted ? (
                            <span className="text-xs text-emerald-400">{t('rosterChosen')}</span>
                          ) : (
                            <span className="text-xs text-slate-500">{t('stillOpen')}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Bisherige Etappen-Ergebnisse (Top-20-Wertung)
            </h4>
            {(tour.stages || []).length === 0 ? (
              <p className="text-xs text-slate-400">
                Noch keine Etappen abgeschlossen.
              </p>
            ) : (
              <div className="space-y-2">
                {tour.stages.map((st) => (
                  <div
                    key={st.stageNumber}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs"
                  >
                    <div className="font-semibold text-slate-200 mb-1">
                      {st.name}
                    </div>
                    <div className="text-slate-400">
                      Top 5:{' '}
                      {(st.top20 || [])
                        .slice(0, 5)
                        .map((id, i) => `${i + 1}. ${ridersById[id]?.name || id}`)
                        .join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
