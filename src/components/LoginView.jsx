import React, { useState } from 'react';
import {
  Bike,
  KeyRound,
  User,
  AlertCircle,
  Mail,
  Check,
  ShieldCheck,
} from 'lucide-react';
import {
  loginWithInvite,
  logoutAll,
  sendMagicLink,
  signInWithApple,
  signInWithGoogle,
} from '../lib/store';
import { isFirebaseConfigured } from '../lib/firebase';

export default function LoginView({ authUser, onLogin, lang = 'de', onChangeLang, t }) {
  const [userName, setUserName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [email, setEmail] = useState('');
  const [magicSent, setMagicSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const needsAuthStep = isFirebaseConfigured && !authUser;

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Google-Anmeldung fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  const handleApple = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithApple();
    } catch (err) {
      setError(err.message || 'Apple-Anmeldung fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await sendMagicLink(email);
      setMagicSent(true);
    } catch (err) {
      setError(err.message || 'Magic-Link konnte nicht gesendet werden.');
    } finally {
      setLoading(false);
    }
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await loginWithInvite(userName, inviteCode);
      onLogin(user);
    } catch (err) {
      setError(err.message || 'Einladungscode ungültig.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (name, code) => {
    setUserName(name);
    setInviteCode(code);
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <img
              src="./assets/logo_crest.png"
              alt="Laui Logo"
              className="w-10 h-12 object-contain shrink-0"
            />
            <div>
              <h1 className="text-xl font-bold text-white">{t ? t('appTitle') : 'Radsport Tippgruppe'}</h1>
              <p className="text-sm text-slate-400">
                {t ? t('appSubtitle') : 'Monumente · Grand Tours · Jahreswertung'}
              </p>
            </div>
          </div>
          {onChangeLang && (
            <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[11px] font-semibold shrink-0">
              <button
                type="button"
                onClick={() => onChangeLang('de')}
                className={`px-2 py-1 rounded-md transition ${
                  lang === 'de' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                DE
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('nl')}
                className={`px-2 py-1 rounded-md transition ${
                  lang === 'nl' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                NL
              </button>
            </div>
          )}
        </div>

        {needsAuthStep ? (
          <div className="space-y-4">
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Melde dich zuerst mit Google oder per E-Mail-Link an. Beim ersten Mal verknüpfst du anschließend deinen Einladungscode.
              </span>
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-950 font-semibold rounded-lg py-2.5 text-sm transition"
            >
              Mit Google anmelden
            </button>

            <button
              type="button"
              onClick={handleApple}
              disabled={loading}
              className="w-full bg-slate-950 hover:bg-slate-800 border border-slate-700 disabled:opacity-50 text-white font-semibold rounded-lg py-2.5 text-sm transition"
            >
              Mit Apple anmelden
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-800" />
              <span className="shrink mx-3 text-xs text-slate-500">oder per E-Mail-Link</span>
              <div className="flex-grow border-t border-slate-800" />
            </div>

            <form onSubmit={handleMagicLink} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="deine@email.de"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold rounded-lg py-2.5 text-sm transition"
              >
                Magic-Link senden
              </button>
            </form>

            {magicSent && (
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>Login-Link gesendet! Öffne den Link in deinem Postfach.</span>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            {isFirebaseConfigured && authUser && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 flex items-center justify-between gap-2">
                <span className="truncate">
                  Konto: <strong className="text-white">{authUser.email || authUser.uid}</strong>
                </span>
                <button
                  type="button"
                  onClick={logoutAll}
                  className="text-amber-400 hover:underline shrink-0"
                >
                  Wechseln
                </button>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Benutzername
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="z.B. Lukas (Admin)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Einladungscode
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="z.B. ADMIN-2026"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 uppercase focus:outline-none focus:border-amber-500"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold rounded-lg py-2.5 text-sm transition"
            >
              {loading ? 'Prüfe Code...' : isFirebaseConfigured ? 'Konto verknüpfen & starten' : 'Einloggen'}
            </button>
          </form>
        )}

        {!isFirebaseConfigured && (
          <div className="mt-6 pt-5 border-t border-slate-800">
            <p className="text-xs text-slate-400 mb-2.5">
              <span className="font-semibold text-amber-400">Demo-Modus aktiv</span>{' '}
              (Firebase noch nicht konfiguriert). Schnell-Login testen:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemo('Lukas (Admin)', 'ADMIN-2026')}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-md transition"
              >
                Lukas (Admin)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('Anna', 'ANNA-7412')}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-md transition"
              >
                Anna
              </button>
              <button
                type="button"
                onClick={() => fillDemo('Marc', 'MARC-8831')}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 rounded-md transition"
              >
                Marc
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
