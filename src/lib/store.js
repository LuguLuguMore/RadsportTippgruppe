import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  GoogleAuthProvider,
  OAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { getDb, getFirebaseAuth, isFirebaseConfigured } from './firebase';
import { INITIAL_DEMO_DATA } from '../data/demoData';

const DEMO_STORAGE_KEY = 'radsport_tippgruppe_demo_v1';
const SESSION_STORAGE_KEY = 'radsport_tippgruppe_session_v1';
const EMAIL_LINK_STORAGE_KEY = 'radsport_email_for_signin';

function loadDemoState() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted local storage
  }
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_DATA));
  return INITIAL_DEMO_DATA;
}

function saveDemoState(state) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
}

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(user) {
  if (user) {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }
}

/**
 * Signs in with Google via Firebase Auth.
 */
export async function signInWithGoogle() {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase ist nicht konfiguriert.');
  const provider = new GoogleAuthProvider();
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

/**
 * Signs in with Apple via Firebase Auth (requires Apple provider enabled in Firebase).
 */
export async function signInWithApple() {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase ist nicht konfiguriert.');
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  const res = await signInWithPopup(auth, provider);
  return res.user;
}

/**
 * Sends a passwordless Magic Link to the user's email.
 */
export async function sendMagicLink(email) {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase ist nicht konfiguriert.');
  const clean = email.trim();
  if (!clean) throw new Error('Bitte E-Mail-Adresse eingeben.');
  const actionCodeSettings = {
    url: window.location.origin + window.location.pathname,
    handleCodeInApp: true,
  };
  await sendSignInLinkToEmail(auth, clean, actionCodeSettings);
  localStorage.setItem(EMAIL_LINK_STORAGE_KEY, clean);
}

/**
 * Completes Magic Link sign-in if the URL contains an email sign-in link.
 */
export async function completeMagicLinkIfPresent() {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  if (!isSignInWithEmailLink(auth, window.location.href)) return null;

  let email = localStorage.getItem(EMAIL_LINK_STORAGE_KEY);
  if (!email) {
    email = window.prompt('Bitte bestätige deine E-Mail-Adresse für den Login:');
  }
  if (!email) return null;

  const res = await signInWithEmailLink(auth, email, window.location.href);
  localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
  window.history.replaceState({}, document.title, window.location.pathname);
  return res.user;
}

/**
 * Looks up whether the currently signed-in Firebase Auth user already claimed a player invite.
 */
export async function resolveLinkedUser(authUser) {
  if (!authUser || !isFirebaseConfigured) return null;
  const db = getDb();
  const linkSnap = await getDoc(doc(db, 'authLinks', authUser.uid));
  if (!linkSnap.exists()) return null;

  const { userId } = linkSnap.data();
  const userSnap = await getDoc(doc(db, 'users', userId));
  if (!userSnap.exists()) return null;

  const user = { id: userSnap.id, ...userSnap.data() };
  saveSession(user);
  return user;
}

/**
 * Subscribes to Firebase Auth state changes.
 */
export function subscribeAuthState(callback) {
  if (!isFirebaseConfigured) return () => {};
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, callback);
}

export async function logoutAll() {
  saveSession(null);
  if (isFirebaseConfigured) {
    const auth = getFirebaseAuth();
    await signOut(auth);
  }
}

/**
 * Demo-mode login OR Firebase invite-claiming for an authenticated Firebase user.
 */
export async function loginWithInvite(userName, inviteCode) {
  const cleanName = userName.trim().toLowerCase();
  const cleanCode = inviteCode.trim().toUpperCase();
  if (!cleanName || !cleanCode) {
    throw new Error('Bitte Benutzername und Einladungscode eingeben.');
  }

  if (!isFirebaseConfigured) {
    const state = loadDemoState();
    const found = state.users.find(
      (u) =>
        u.userName.toLowerCase() === cleanName &&
        u.inviteCode.toUpperCase() === cleanCode
    );
    if (!found) {
      throw new Error('Benutzername oder Einladungscode ungültig.');
    }
    saveSession(found);
    return found;
  }

  const auth = getFirebaseAuth();
  const authUser = auth.currentUser;
  if (!authUser) {
    throw new Error('Bitte zuerst mit Google oder E-Mail-Link anmelden.');
  }

  const db = getDb();
  const usersSnap = await getDocs(collection(db, 'users'));
  let matched = null;
  usersSnap.forEach((d) => {
    const data = { id: d.id, ...d.data() };
    if (
      (data.userName || '').toLowerCase() === cleanName &&
      (data.inviteCode || '').toUpperCase() === cleanCode
    ) {
      matched = data;
    }
  });

  if (!matched) {
    throw new Error('Benutzername oder Einladungscode ungültig.');
  }
  if (matched.authUid && matched.authUid !== authUser.uid) {
    throw new Error('Dieser Einladungscode wurde bereits von einem anderen Konto eingelöst.');
  }

  if (!matched.authUid) {
    await updateDoc(doc(db, 'users', matched.id), {
      authUid: authUser.uid,
      email: authUser.email || null,
      joinedAt: matched.joinedAt || new Date().toISOString(),
    });
  }

  const linkRef = doc(db, 'authLinks', authUser.uid);
  const linkSnap = await getDoc(linkRef);
  if (!linkSnap.exists()) {
    await setDoc(linkRef, {
      userId: matched.id,
      role: matched.role || 'player',
      linkedAt: new Date().toISOString(),
    });
  }

  const linkedUser = { ...matched, authUid: authUser.uid, email: authUser.email || null };
  saveSession(linkedUser);
  return linkedUser;
}

/**
 * Subscribes to the full group state.
 */
export function subscribeAppState(onChange) {
  if (!isFirebaseConfigured) {
    onChange(loadDemoState());
    const handler = () => onChange(loadDemoState());
    window.addEventListener('radsport-demo-update', handler);
    return () => window.removeEventListener('radsport-demo-update', handler);
  }

  const db = getDb();
  const state = structuredClone(INITIAL_DEMO_DATA);
  const emit = () => onChange({ ...state });

  const unsubs = [
    onSnapshot(doc(db, 'meta', 'config'), (snap) => {
      if (snap.exists()) {
        state.config = { ...state.config, ...snap.data() };
        emit();
      }
    }),
    onSnapshot(collection(db, 'users'), (snap) => {
      state.users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      emit();
    }),
    onSnapshot(collection(db, 'riders'), (snap) => {
      if (!snap.empty) {
        state.riders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        emit();
      }
    }),
    onSnapshot(collection(db, 'monuments'), (snap) => {
      if (!snap.empty) {
        state.monuments = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        emit();
      }
    }),
    onSnapshot(collection(db, 'monumentPicks'), (snap) => {
      const picks = {};
      snap.docs.forEach((d) => {
        picks[d.id] = d.data();
      });
      state.monumentPicks = picks;
      emit();
    }),
    onSnapshot(collection(db, 'grandTours'), (snap) => {
      if (!snap.empty) {
        state.grandTours = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        emit();
      }
    }),
    onSnapshot(collection(db, 'grandTourTeams'), (snap) => {
      const gtTeams = {};
      snap.docs.forEach((d) => {
        gtTeams[d.id] = d.data();
      });
      state.grandTourTeams = gtTeams;
      emit();
    }),
    onSnapshot(collection(db, 'seasonTeams'), (snap) => {
      const sTeams = {};
      snap.docs.forEach((d) => {
        sTeams[d.id] = d.data().roster || [];
      });
      state.seasonTeams = sTeams;
      emit();
    }),
  ];

  return () => unsubs.forEach((u) => u());
}

function notifyDemo() {
  window.dispatchEvent(new Event('radsport-demo-update'));
}

export async function saveMonumentPick(monumentId, userId, picks) {
  if (!isFirebaseConfigured) {
    const state = loadDemoState();
    state.monumentPicks[monumentId] = {
      ...(state.monumentPicks[monumentId] || {}),
      [userId]: picks,
    };
    saveDemoState(state);
    notifyDemo();
    return;
  }
  const db = getDb();
  await setDoc(
    doc(db, 'monumentPicks', monumentId),
    { [userId]: picks },
    { merge: true }
  );
}

export async function saveGrandTourTeam(tourId, userId, teamData) {
  if (!isFirebaseConfigured) {
    const state = loadDemoState();
    state.grandTourTeams[tourId] = {
      ...(state.grandTourTeams[tourId] || {}),
      [userId]: teamData,
    };
    saveDemoState(state);
    notifyDemo();
    return;
  }
  const db = getDb();
  await setDoc(
    doc(db, 'grandTourTeams', tourId),
    { [userId]: teamData },
    { merge: true }
  );
}

export async function saveSeasonTeam(userId, roster) {
  if (!isFirebaseConfigured) {
    const state = loadDemoState();
    state.seasonTeams[userId] = roster;
    saveDemoState(state);
    notifyDemo();
    return;
  }
  const db = getDb();
  await setDoc(doc(db, 'seasonTeams', userId), { roster });
}

export async function createInvitedUser(userName, inviteCode, role = 'player') {
  const newUser = {
    id: `u-${Date.now().toString(36)}`,
    userName: userName.trim(),
    inviteCode: inviteCode.trim().toUpperCase(),
    role,
    authUid: null,
    joinedAt: null,
  };

  if (!isFirebaseConfigured) {
    const state = loadDemoState();
    if (state.users.some((u) => u.userName.toLowerCase() === newUser.userName.toLowerCase())) {
      throw new Error('Dieser Benutzername existiert bereits.');
    }
    state.users.push(newUser);
    saveDemoState(state);
    notifyDemo();
    return newUser;
  }

  const db = getDb();
  const ref = doc(db, 'users', newUser.id);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    await setDoc(ref, newUser);
  }
  return newUser;
}

export function resetDemoData() {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_DATA));
  notifyDemo();
}
