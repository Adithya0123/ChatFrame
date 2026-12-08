/**
 * Firebase initialization, Authentication, and Firestore persistence helpers.
 *
 * Required Firestore Security Rules:
 *   rules_version = '2';
 *   service cloud.firestore {
 *     match /databases/{database}/documents {
 *       match /users/{uid}/{document=**} {
 *         allow read, write: if request.auth != null && request.auth.uid == uid;
 *       }
 *     }
 *   }
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  deleteUser,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { encryptText, decryptText } from './crypto.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCEGjBncxtGQ8g1A_Fc_w-07utwo_yexEc',
  authDomain: 'chatframe-4cde2.firebaseapp.com',
  projectId: 'chatframe-4cde2',
  storageBucket: 'chatframe-4cde2.firebasestorage.app',
  messagingSenderId: '722111064231',
  appId: '1:722111064231:web:8d17a1874dbe94ad9b5382',
  measurementId: 'G-VYP9H017X7',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentFirebaseUser = null;

export function getCurrentUser() {
  return currentFirebaseUser;
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, user => {
    currentFirebaseUser = user || null;
    callback(currentFirebaseUser);
  });
}

export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const signUp = (email, password) => createUserWithEmailAndPassword(auth, email, password);
export const updateUserProfile = (user, data) => updateProfile(user, data);
export const signOutUser = () => signOut(auth);
export const deleteCurrentUser = user => deleteUser(user);
export const googleSignIn = () => signInWithPopup(auth, new GoogleAuthProvider());
export const resetPassword = email => sendPasswordResetEmail(auth, email);

// ── ENCRYPTED API KEY STORAGE ─────────────────────────────────────────
export async function saveApiKey(uid, provider, apiKey, customUrl = '') {
  try {
    const encKey = await encryptText(uid, apiKey);
    const encUrl = customUrl ? await encryptText(uid, customUrl) : '';
    await setDoc(doc(db, 'users', uid, 'keys', provider), {
      encKey,
      encUrl,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (e) {
    console.warn('saveApiKey error:', e.message);
    return false;
  }
}

export async function loadApiKey(uid, provider) {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'keys', provider));
    if (!snap.exists()) return null;
    const { encKey, encUrl } = snap.data();
    const apiKey = encKey ? await decryptText(uid, encKey) : '';
    const customUrl = encUrl ? await decryptText(uid, encUrl) : '';
    return { apiKey, customUrl };
  } catch (e) {
    console.warn('loadApiKey error:', e.message);
    return null;
  }
}

export async function deleteApiKey(uid, provider) {
  try {
    await deleteDoc(doc(db, 'users', uid, 'keys', provider));
    return true;
  } catch {
    return false;
  }
}

// ── CHAT SESSIONS & MESSAGES ──────────────────────────────────────────
async function deleteSessionChunks(uid, sessionId) {
  const snap = await getDocs(collection(db, 'users', uid, 'sessions', sessionId, 'chunks'));
  await Promise.all(
    snap.docs.map(d => deleteDoc(doc(db, 'users', uid, 'sessions', sessionId, 'chunks', d.id)))
  );
}

export async function createSession(uid, label, provider) {
  try {
    const sessionRef = await addDoc(collection(db, 'users', uid, 'sessions'), {
      docName: label || 'Chat',
      provider: provider || 'claude',
      startedAt: serverTimestamp(),
    });
    return sessionRef.id;
  } catch (e) {
    console.warn('createSession error:', e.code, e.message);
    return null;
  }
}

export async function saveMessage(uid, sessionId, role, text) {
  if (!sessionId) return;
  try {
    await addDoc(collection(db, 'users', uid, 'sessions', sessionId, 'messages'), {
      role,
      text,
      ts: serverTimestamp(),
    });
  } catch (e) {
    console.warn('saveMsg error:', e.code, e.message);
  }
}

export async function loadHistory(uid) {
  try {
    const sessSnap = await getDocs(
      query(collection(db, 'users', uid, 'sessions'), orderBy('startedAt', 'desc'))
    );
    const sessions = [];
    for (const sessDoc of sessSnap.docs) {
      const msgSnap = await getDocs(
        query(collection(db, 'users', uid, 'sessions', sessDoc.id, 'messages'), orderBy('ts', 'asc'))
      );
      sessions.push({
        id: sessDoc.id,
        docName: sessDoc.data().docName || 'Chat',
        provider: sessDoc.data().provider || 'claude',
        hasDoc: sessDoc.data().hasDoc || false,
        startedAt: sessDoc.data().startedAt,
        messages: msgSnap.docs.map(d => ({ id: d.id, ...d.data() })),
      });
    }
    return sessions;
  } catch (e) {
    console.warn('loadHistory error:', e.code, e.message);
    return [];
  }
}

export async function clearHistory(uid) {
  try {
    const sessSnap = await getDocs(collection(db, 'users', uid, 'sessions'));
    for (const sessDoc of sessSnap.docs) {
      await deleteSessionChunks(uid, sessDoc.id);
      const msgSnap = await getDocs(collection(db, 'users', uid, 'sessions', sessDoc.id, 'messages'));
      await Promise.all(
        msgSnap.docs.map(d => deleteDoc(doc(db, 'users', uid, 'sessions', sessDoc.id, 'messages', d.id)))
      );
      await deleteDoc(doc(db, 'users', uid, 'sessions', sessDoc.id));
    }
  } catch (e) {
    console.warn('clearHistory error:', e.code, e.message);
  }
}

export async function deleteSession(uid, sessionId) {
  try {
    await deleteSessionChunks(uid, sessionId);
    const msgSnap = await getDocs(
      collection(db, 'users', uid, 'sessions', sessionId, 'messages')
    );
    await Promise.all(
      msgSnap.docs.map(d =>
        deleteDoc(doc(db, 'users', uid, 'sessions', sessionId, 'messages', d.id))
      )
    );
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
    return true;
  } catch (e) {
    console.warn('deleteSession error:', e.code, e.message);
    return false;
  }
}
