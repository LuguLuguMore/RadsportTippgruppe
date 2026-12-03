import React, { useMemo, useState } from 'react';
import {
  Activity,
  Flame,
  TrendingUp,
  TrendingDown,
  Minus,
  Search,
  Flag,
} from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai'];
const LINE_COLORS = ['#f59e0b', '#10b981', '#38bdf8', '#f43f5e', '#a855f7'];

const FORM_BADGE = {
  hot: {
    label: 'Topform',
    cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    icon: Flame,
  },
  up: {
    label: 'Steigend',
    cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    icon: TrendingUp,
  },
  steady: {
    label: 'Stabil',
    cls: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
    icon: Minus,
  },
  down: {
    label: 'Formtief',
    cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    icon: TrendingDown,
  },
};

function MiniSparkline({ values = [], color = '#f59e0b' }) {
  if (!values || values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const w = 72;
  const h = 24;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export default function FormView({ state, ridersById }) {
  const { riders = [], monuments = [], grandTours = [] } = state;
  const [trendFilter, setTrendFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState(() =>
    [...riders]
      .sort((a, b) => (b.uciYtd || 0) - (a.uciYtd || 0))
      .slice(0, 5)
      .map((r) => r.id)
  );

  const enriched = useMemo(() => {
    return riders.map((r) => {
      const ytd = Number(r.uciYtd ?? Math.round((r.uciPoints || 0) * 0.35));
      const formScore = Number(r.formScore ?? 70);
      const formTrend = r.formTrend || (formScore >= 85 ? 'hot' : formScore >= 72 ? 'up' : formScore >= 60 ? 'steady' : 'down');
      const monthlyUci = r.monthlyUci || [0, Math.round(ytd * 0.2), Math.round(ytd * 0.45), Math.round(ytd * 0.75), ytd];
      const valueRatio = r.price ? Math.round(ytd / r.price) : 0;
      return {
        ...r,
        uciYtd: ytd,
        formScore,
        formTrend,
        monthlyUci,
        valueRatio,
        recentResults: r.recentResults || [],
      };
    });
  }, [riders]);

  const topYtd = useMemo(
    () => [...enriched].sort((a, b) => b.uciYtd - a.uciYtd).slice(0, 10),
    [enriched]
  );

  const ytdLeader = topYtd[0];
  const hottestRider = [...enriched].sort((a, b) => b.formScore - a.formScore)[0];
  const bestValue = [...enriched].sort((a, b) => b.valueRatio - a.valueRatio)[0];
  const coldCount = enriched.filter((r) => r.formTrend === 'down').length;

  const filteredRiders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...enriched]
      .filter((r) => (trendFilter === 'all' ? true : r.formTrend === trendFilter))
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          (r.team || '').toLowerCase().includes(q)
      )
      .sort((a, b) => b.formScore - a.formScore || b.uciYtd - a.uciYtd);
  }, [enriched, trendFilter, search]);

  // Collect ongoing / latest race results from Monuments & Grand Tours
  const ongoingEvents = useMemo(() => {
    const list = [];
    for (const m of monuments) {
      if (m.status === 'finished' && m.results) {
        const top3 = Object.entries(m.results)
          .filter(([, rk]) => typeof rk === 'number' && rk <= 3)
          .sort((a, b) => a[1] - b[1])
          .map(([id, rk]) => `${rk}. ${ridersById[id]?.name || id}`);
        list.push({
          id: m.id,
          title: m.name,
          date: m.date,
          type: 'Monument',
          summary: top3.join(' · ') || 'Ausgewertet',
        });
      }
    }
    for (const gt of grandTours) {
      for (const st of gt.stages || []) {
        const top3 = (st.top20 || [])
          .slice(0, 3)
          .map((id, i) => `${i + 1}. ${ridersById[id]?.name || id}`);
        list.push({
          id: `${gt.id}-${st.stageNumber}`,
          title: `${gt.name} – ${st.name}`,
          date: `Etappe ${st.stageNumber}`,
          type: 'Grand Tour',
          summary: top3.join(' · '),
        });
      }
    }
    return list;
  }, [monuments, grandTours, ridersById]);

  // Multi-line chart data
  const chartRiders = useMemo(() => {
    const map = new Map(enriched.map((r) => [r.id, r]));
    return selectedIds.map((id) => map.get(id)).filter(Boolean);
  }, [enriched, selectedIds]);

  const maxLineY = Math.max(
    1000,
    ...chartRiders.flatMap((r) => r.monthlyUci || [0])
  );
  const maxBarYtd = Math.max(1, topYtd[0]?.uciYtd || 1);

  const toggleChartRider = (id) => {
    if (selectedIds.includes(id)) {
      if (selectedIds.length > 1) {
        setSelectedIds(selectedIds.filter((x) => x !== id));
      }
    } else if (selectedIds.length < 5) {
      setSelectedIds([...selectedIds, id]);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">YTD UCI-Leader</div>
          <div className="font-bold text-white truncate">{ytdLeader?.name || '—'}</div>
          <div className="text-sm font-semibold text-amber-400 mt-1">
            {(ytdLeader?.uciYtd || 0).toLocaleString('de-DE')} UCI-Pkt YTD
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Stärkste aktuelle Form</div>
          <div className="font-bold text-white truncate">{hottestRider?.name || '—'}</div>
          <div className="text-sm font-semibold text-emerald-400 mt-1">
            Form-Index {hottestRider?.formScore || 0}/100
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Bestes Preis-Leistungs-Verhältnis</div>
          <div className="font-bold text-white truncate">{bestValue?.name || '—'}</div>
          <div className="text-sm font-semibold text-sky-400 mt-1">
            {bestValue?.valueRatio || 0} UCI-Pkt / Mio ({bestValue?.price || 0} Mio)
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Formtief-Signale</div>
          <div className="font-bold text-white">{coldCount} Fahrer</div>
          <div className="text-xs text-rose-400 mt-1">
            Unter Erwartung / Sturz / Pause
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart: YTD UCI Top 10 */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-white text-sm flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" />
              YTD UCI-Punkte (Top 10)
            </h3>
            <span className="text-xs text-slate-400">Saison 2027 bisher</span>
          </div>
          <div className="space-y-2.5">
            {topYtd.map((r) => {
              const pct = Math.max(4, Math.round((r.uciYtd / maxBarYtd) * 100));
              const badge = FORM_BADGE[r.formTrend] || FORM_BADGE.steady;
              return (
                <div key={r.id} className="text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-200 font-medium truncate pr-2">
                      {r.name}{' '}
                      <span className="text-slate-500">({r.price} Mio)</span>
                    </span>
                    <span className="text-amber-400 font-semibold shrink-0">
                      {r.uciYtd.toLocaleString('de-DE')}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800/80">
                    <div
                      className={`h-full rounded-full ${
                        r.formTrend === 'hot'
                          ? 'bg-emerald-500'
                          : r.formTrend === 'down'
                          ? 'bg-rose-500'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${pct}%` }}
                      title={`${r.name}: ${r.uciYtd} UCI YTD (${badge.label})`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Multi-Line Chart: Monthly YTD Curve */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold text-white text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              YTD-Punkteverlauf (Monate)
            </h3>
            <span className="text-xs text-slate-400">Max 5 Fahrer wählbar</span>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {topYtd.slice(0, 8).map((r) => {
              const activeIdx = selectedIds.indexOf(r.id);
              const isSelected = activeIdx !== -1;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleChartRider(r.id)}
                  className={`text-[11px] px-2 py-0.5 rounded-md border transition ${
                    isSelected
                      ? 'bg-slate-800 text-white border-slate-600'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {isSelected && (
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5"
                      style={{ backgroundColor: LINE_COLORS[activeIdx % LINE_COLORS.length] }}
                    />
                  )}
                  {r.name.split(' ').slice(-1)[0]}
                </button>
              );
            })}
          </div>

          <div className="flex-1 flex items-center justify-center">
            <svg viewBox="0 0 420 200" className="w-full h-52">
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 170 - t * 145;
                const val = Math.round(t * maxLineY);
                return (
                  <g key={t}>
                    <line x1="42" y1={y} x2="405" y2={y} stroke="#1e293b" strokeWidth="1" />
                    <text x="36" y={y + 4} textAnchor="end" fill="#64748b" fontSize="9">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* X-axis month labels */}
              {MONTHS.map((m, idx) => {
                const x = 48 + (idx / (MONTHS.length - 1)) * 350;
                return (
                  <text key={m} x={x} y="190" textAnchor="middle" fill="#94a3b8" fontSize="10">
                    {m}
                  </text>
                );
              })}

              {/* Rider lines */}
              {chartRiders.map((r, rIdx) => {
                const color = LINE_COLORS[rIdx % LINE_COLORS.length];
                const pts = (r.monthlyUci || []).map((val, mIdx) => {
                  const x = 48 + (mIdx / (MONTHS.length - 1)) * 350;
                  const y = 170 - (val / maxLineY) * 145;
                  return { x, y, val };
                });
                const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
                return (
                  <g key={r.id}>
                    <polyline
                      fill="none"
                      stroke={color}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={poly}
                    />
                    {pts.map((p, i) => (
                      <circle key={i} cx={p.x} cy={p.y} r="3" fill={color}>
                        <title>{`${r.name} (${MONTHS[i]}): ${p.val} UCI`}</title>
                      </circle>
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Ongoing Race Results */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="font-semibold text-white text-sm flex items-center gap-2 mb-3">
          <Flag className="w-4 h-4 text-emerald-400" />
          Laufende & aktuelle Rennergebnisse
        </h3>
        {ongoingEvents.length === 0 ? (
          <p className="text-xs text-slate-400">Noch keine Ergebnisse vorhanden.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ongoingEvents.map((ev) => (
              <div
                key={ev.id}
                className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-semibold text-white">{ev.title}</span>
                  <span className="text-[11px] text-slate-400">{ev.date}</span>
                </div>
                <div className="text-slate-300">{ev.summary}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rider Form Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="font-semibold text-white text-sm">
            Form-Check & letzte Resultate ({filteredRiders.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Fahrer / Team..."
                className="bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            {[
              { id: 'all', label: 'Alle' },
              { id: 'hot', label: 'Topform' },
              { id: 'up', label: 'Steigend' },
              { id: 'steady', label: 'Stabil' },
              { id: 'down', label: 'Formtief' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTrendFilter(f.id)}
                className={`text-xs px-2.5 py-1.5 rounded-lg transition ${
                  trendFilter === f.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-slate-400 border-b border-slate-800">
                <th className="pb-2.5">Fahrer</th>
                <th className="pb-2.5">Form</th>
                <th className="pb-2.5">Verlauf</th>
                <th className="pb-2.5 text-right">UCI YTD</th>
                <th className="pb-2.5 text-right">UCI Gesamt</th>
                <th className="pb-2.5 pl-4">Letzte Ergebnisse</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredRiders.map((r) => {
                const badge = FORM_BADGE[r.formTrend] || FORM_BADGE.steady;
                const Icon = badge.icon;
                const lineColor =
                  r.formTrend === 'hot'
                    ? '#10b981'
                    : r.formTrend === 'down'
                    ? '#f43f5e'
                    : '#f59e0b';
                return (
                  <tr key={r.id}>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-white">{r.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {r.team} · {r.price} Mio
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${badge.cls}`}
                      >
                        <Icon className="w-3 h-3" />
                        {badge.label} ({r.formScore})
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <MiniSparkline values={r.monthlyUci} color={lineColor} />
                    </td>
                    <td className="py-3 text-right font-semibold text-amber-400">
                      {r.uciYtd.toLocaleString('de-DE')}
                    </td>
                    <td className="py-3 text-right text-slate-300">
                      {(r.uciPoints || 0).toLocaleString('de-DE')}
                    </td>
                    <td className="py-3 pl-4">
                      <div className="flex flex-wrap gap-1.5">
                        {r.recentResults.length === 0 ? (
                          <span className="text-slate-500">—</span>
                        ) : (
                          r.recentResults.slice(0, 3).map((res, idx) => (
                            <span
                              key={idx}
                              className="bg-slate-950 border border-slate-800 rounded-md px-2 py-0.5 text-[11px] text-slate-300"
                            >
                              <strong
                                className={
                                  res.rank === 1
                                    ? 'text-amber-400'
                                    : res.rank <= 3
                                    ? 'text-emerald-400'
                                    : res.rank === 'DNF'
                                    ? 'text-rose-400'
                                    : 'text-slate-200'
                                }
                              >
                                {typeof res.rank === 'number' ? `${res.rank}.` : res.rank}
                              </strong>{' '}
                              {res.race}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
