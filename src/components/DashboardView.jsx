import React from 'react';
import { Trophy, Mountain, Award, Clock, Info } from 'lucide-react';
import {
  scoreMonumentEntry,
  scoreGrandTourTeam,
  scoreSeasonTeam,
} from '../lib/scoring';
import FanZone3D from './FanZone3D';

export default function DashboardView({ state, currentUser, ridersById, onNavigate }) {
  const { users, monuments, monumentPicks, grandTours, grandTourTeams, seasonTeams, config } = state;

  // 1. Monumente overall (sum across finished monuments, lowest wins)
  const finishedMonuments = monuments.filter((m) => m.status === 'finished');
  const monumentStandings = users
    .map((u) => {
      let total = 0;
      for (const m of finishedMonuments) {
        const picks = monumentPicks[m.id]?.[u.id] || [];
        total += scoreMonumentEntry(picks, m.results).total;
      }
      return { user: u, total };
    })
    .sort((a, b) => a.total - b.total);

  // 2. Active Grand Tour standings
  const activeGt = grandTours.find((g) => g.status === 'active') || grandTours[0];
  const gtStandings = activeGt
    ? users
        .map((u) => {
          const team = grandTourTeams[activeGt.id]?.[u.id];
          const res = scoreGrandTourTeam(team, activeGt);
          return { user: u, total: res.total };
        })
        .sort((a, b) => b.total - a.total)
    : [];

  // 3. Season standings
  const seasonStandings = users
    .map((u) => ({
      user: u,
      total: scoreSeasonTeam(seasonTeams[u.id] || [], ridersById),
    }))
    .sort((a, b) => b.total - a.total);

  // Determine logged-in user's mood based on average rank across the 3 competitions
  const getRank = (list) => {
    const idx = list.findIndex((r) => r.user.id === currentUser?.id);
    return idx === -1 ? list.length : idx + 1;
  };
  const avgRank =
    (getRank(monumentStandings) +
      (gtStandings.length ? getRank(gtStandings) : 1) +
      getRank(seasonStandings)) /
    3;
  const totalPlayers = Math.max(users.length, 1);
  const liveMood =
    avgRank <= 1.5
      ? 'winning'
      : avgRank >= totalPlayers - 1
      ? 'losing'
      : 'neutral';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div>
          <h2 className="text-xl font-bold text-white">{config.groupName}</h2>
          <p className="text-sm text-slate-400">
            {users.length} Teilnehmer · Automatische Resultate Fr & So (18:00 & 21:00)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
          <Clock className="w-4 h-4 text-amber-400" />
          <span>
            Letztes Update:{' '}
            {config.lastUpdated
              ? new Date(config.lastUpdated).toLocaleString('de-DE')
              : '—'}
          </span>
        </div>
      </div>

      <FanZone3D liveMood={liveMood} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Monumente Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h3 className="font-semibold text-white">Monumente & Klassiker</h3>
            </div>
            <span className="text-xs text-slate-400">
              {finishedMonuments.length}/{monuments.length} gewertet
            </span>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            2 Tipps pro Rennen · Niedrigste Rangpunkte gewinnen (DNF/40+ = 40 Pkt)
          </p>
          <div className="space-y-2 flex-1">
            {monumentStandings.map((row, idx) => (
              <div
                key={row.user.id}
                className="flex items-center justify-between bg-slate-950/70 rounded-lg px-3 py-2 text-sm"
              >
                <span className="text-slate-200">
                  <span className="text-slate-500 mr-2">{idx + 1}.</span>
                  {row.user.userName}
                </span>
                <span className="font-semibold text-amber-400">{row.total} Pkt</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => onNavigate('monuments')}
            className="mt-4 w-full text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 rounded-lg transition"
          >
            Zu den Monumenten →
          </button>
        </div>

        {/* Grand Tour Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <Mountain className="w-5 h-5 text-emerald-400" />
              <h3 className="font-semibold text-white">
                {activeGt ? activeGt.name : 'Grand Tours'}
              </h3>
            </div>
            {activeGt && (
              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                Etappe {activeGt.currentStage}/{activeGt.totalStages}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mb-4">
            7 Fahrer · Budget {config.grandTourBudget} · 2 Transfers · Top 20 Etappe + Endwertung
          </p>
          <div className="space-y-2 flex-1">
            {gtStandings.map((row, idx) => (
              <div
                key={row.user.id}
                className="flex items-center justify-between bg-slate-950/70 rounded-lg px-3 py-2 text-sm"
              >
                <span className="text-slate-200">
                  <span className="text-slate-500 mr-2">{idx + 1}.</span>
                  {row.user.userName}
                </span>
                <span className="font-semibold text-emerald-400">{row.total} Pkt</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => onNavigate('grandtour')}
            className="mt-4 w-full text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 rounded-lg transition"
          >
            Zur Grand Tour →
          </button>
        </div>

        {/* Jahreswertung Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <Award className="w-5 h-5 text-sky-400" />
              <h3 className="font-semibold text-white">Jahreswertung</h3>
            </div>
            <span className="text-xs text-slate-400">UCI-Punkte</span>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            7 Fahrer · Budget {config.seasonBudget} · Höchste UCI-Punkte gewinnen · Frist:{' '}
            {config.seasonDeadline
              ? new Date(config.seasonDeadline).toLocaleDateString('de-DE')
              : '06.03.2027'}
          </p>
          <div className="space-y-2 flex-1">
            {seasonStandings.map((row, idx) => (
              <div
                key={row.user.id}
                className="flex items-center justify-between bg-slate-950/70 rounded-lg px-3 py-2 text-sm"
              >
                <span className="text-slate-200">
                  <span className="text-slate-500 mr-2">{idx + 1}.</span>
                  {row.user.userName}
                </span>
                <span className="font-semibold text-sky-400">
                  {row.total.toLocaleString('de-DE')}
                </span>
              </div>
            ))}
          </div>
          <button
            onClick={() => onNavigate('season')}
            className="mt-4 w-full text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 rounded-lg transition"
          >
            Zur Jahreswertung →
          </button>
        </div>
      </div>

      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-400">
        <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-200">Regel-Kurzüberblick:</span>{' '}
          Bei den Monumenten zählen pro Rennen 2 Fahrer-Tipps; jeder Rang ab 40 sowie DNF/DNS/OTL/DSQ erhält exakt 40 Rangpunkte. Bei Grand Tours punkten die besten 20 jeder Etappe (30 bis 1 Pkt) sowie die Endwertung (Top 15 GC + Trikots).
        </div>
      </div>
    </div>
  );
}
