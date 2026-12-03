import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

let dbInstance = null;
let authInstance = null;

function ensureApp() {
  return getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
}

export function getDb() {
  if (!isFirebaseConfigured) return null;
  if (!dbInstance) {
    dbInstance = getFirestore(ensureApp());
  }
  return dbInstance;
}

export function getFirebaseAuth() {
  if (!isFirebaseConfigured) return null;
  if (!authInstance) {
    authInstance = getAuth(ensureApp());
  }
  return authInstance;
}
