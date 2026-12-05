import React, { useState, useEffect, useMemo } from 'react';
import {
  Bike,
  LayoutDashboard,
  Trophy,
  Mountain,
  Award,
  Activity,
  Shield,
  LogOut,
} from 'lucide-react';
import {
  completeMagicLinkIfPresent,
  getSavedSession,
  logoutAll,
  resolveLinkedUser,
  subscribeAppState,
  subscribeAuthState,
} from './lib/store';
import { isFirebaseConfigured } from './lib/firebase';
import LoginView from './components/LoginView';
import DashboardView from './components/DashboardView';
import MonumentsView from './components/MonumentsView';
import GrandTourView from './components/GrandTourView';
import SeasonView from './components/SeasonView';
import FormView from './components/FormView';
import AdminView from './components/AdminView';
import LauiFMPlayer from './components/LauiFMPlayer';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Übersicht', icon: LayoutDashboard },
  { id: 'monuments', label: 'Monumente', icon: Trophy },
  { id: 'grandtour', label: 'Grand Tours', icon: Mountain },
  { id: 'season', label: 'Jahreswertung', icon: Award },
  { id: 'form', label: 'Fahrer-Form', icon: Activity },
  { id: 'admin', label: 'Admin', icon: Shield, adminOnly: true },
];

export default function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [currentUser, setCurrentUser] = useState(() =>
    isFirebaseConfigured ? null : getSavedSession()
  );
  const [appState, setAppState] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    completeMagicLinkIfPresent().catch(() => {});
    const unsub = subscribeAuthState(async (fbUser) => {
      setAuthUser(fbUser || null);
      if (fbUser) {
        try {
          const linked = await resolveLinkedUser(fbUser);
          setCurrentUser(linked);
        } catch {
          setCurrentUser(null);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (isFirebaseConfigured && !currentUser) {
      setAppState(null);
      return undefined;
    }
    const unsub = subscribeAppState((nextState) => {
      setAppState(nextState);
    }, currentUser);
    return unsub;
  }, [currentUser]);

  const ridersById = useMemo(() => {
    if (!appState?.riders) return {};
    const map = {};
    for (const r of appState.riders) {
      map[r.id] = r;
    }
    return map;
  }, [appState?.riders]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Prüfe Anmeldung...
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView authUser={authUser} onLogin={setCurrentUser} />;
  }

  if (!appState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Lade Radsport-Tippgruppe...
      </div>
    );
  }

  const handleLogout = async () => {
    await logoutAll();
    setCurrentUser(null);
    setActiveTab('dashboard');
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || currentUser.role === 'admin'
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="./assets/logo_crest.png"
              alt="Laui Logo"
              className="w-8 h-10 object-contain rounded"
            />
            <span className="font-bold text-white text-sm sm:text-base">
              Radsport Tippgruppe
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <LauiFMPlayer />
            <span className="text-xs text-slate-400 hidden lg:inline">
              Angemeldet als{' '}
              <strong className="text-white">{currentUser.userName}</strong>
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 px-2.5 py-1.5 rounded-lg transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="md:hidden flex overflow-x-auto gap-1 px-4 pb-2.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            state={appState}
            currentUser={currentUser}
            ridersById={ridersById}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'monuments' && (
          <MonumentsView
            state={appState}
            currentUser={currentUser}
            ridersById={ridersById}
          />
        )}
        {activeTab === 'grandtour' && (
          <GrandTourView
            state={appState}
            currentUser={currentUser}
            ridersById={ridersById}
          />
        )}
        {activeTab === 'season' && (
          <SeasonView
            state={appState}
            currentUser={currentUser}
            ridersById={ridersById}
          />
        )}
        {activeTab === 'form' && (
          <FormView state={appState} ridersById={ridersById} />
        )}
        {activeTab === 'admin' && currentUser.role === 'admin' && (
          <AdminView state={appState} />
        )}
      </main>
    </div>
  );
}
