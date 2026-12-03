import React, { useState } from 'react';
import { UserPlus, Copy, Check, RefreshCw, Database } from 'lucide-react';
import { createInvitedUser, resetDemoData } from '../lib/store';
import { isFirebaseConfigured } from '../lib/firebase';

function generateInviteCode(name) {
  const prefix = (name || 'TIPP')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

export default function AdminView({ state }) {
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState('');

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const code = newCode.trim() || generateInviteCode(newName);
      await createInvitedUser(newName, code, 'player');
      setNewName('');
      setNewCode('');
    } catch (err) {
      setError(err.message);
    }
  };

  const copyInviteMessage = (user) => {
    const appUrl = window.location.origin + window.location.pathname;
    const msg = `Hey ${user.userName}! Du bist in unsere Radsport-Tippgruppe eingeladen 🚴‍♂️\nLink: ${appUrl}\nBenutzername: ${user.userName}\nEinladungscode: ${user.inviteCode}`;
    navigator.clipboard.writeText(msg);
    setCopiedId(user.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Firebase / Mode Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-amber-400 mt-0.5" />
          <div>
            <h3 className="font-semibold text-white">
              Datenbank-Status:{' '}
              {isFirebaseConfigured ? 'Firebase Firestore verbunden' : 'Lokaler Demo-Modus'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isFirebaseConfigured
                ? 'Alle Tipps und Resultate werden live mit Firebase synchronisiert.'
                : 'Daten werden lokal im Browser gespeichert. Sobald du deine .env mit Firebase-Keys füllst, schaltet die App automatisch um.'}
            </p>
          </div>
        </div>
        {!isFirebaseConfigured && (
          <button
            type="button"
            onClick={resetDemoData}
            className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-2 rounded-lg shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Demo-Daten zurücksetzen
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Invite Creator */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h3 className="font-semibold text-white flex items-center gap-2 mb-4">
            <UserPlus className="w-4 h-4 text-amber-400" />
            Spieler einladen (6–10 Leute)
          </h3>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">UserName</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="z.B. Sarah"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Einladungscode (optional – sonst automatisch)
              </label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="z.B. SARA-4821"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white uppercase"
              />
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold py-2 rounded-lg text-sm transition"
            >
              Einladung erstellen
            </button>
          </form>
        </div>

        {/* Invite List */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h3 className="font-semibold text-white mb-4">
            Eingeladene Teilnehmer ({state.users.length})
          </h3>
          <div className="space-y-2">
            {state.users.map((u) => (
              <div
                key={u.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3"
              >
                <div>
                  <div className="font-medium text-sm text-white">
                    {u.userName}{' '}
                    <span className="text-xs text-slate-500">({u.role})</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    Code: {u.inviteCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyInviteMessage(u)}
                  className="flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg self-start sm:self-auto transition"
                >
                  {copiedId === u.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Kopiert!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Einladungs-Nachricht kopieren</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
