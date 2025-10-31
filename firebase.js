// firebase.js — FINAL & SAFE
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import { getAuth, setPersistence, browserLocalPersistence, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";
import { getDatabase, ref, get, set, onValue, update } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-firestore.js";
import { getMessaging, getToken } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-messaging.js"; // ← NO onMessage

export const firebaseConfig = {
  apiKey: "AIzaSyDPuCWQ-ZE69I2rQkKaiA0WID81M-EfW4M",
  authDomain: "anonconnectgame.firebaseapp.com",
  databaseURL: "https://anonconnectgame-default-rtdb.firebaseio.com",
  projectId: "anonconnectgame",
  storageBucket: "anonconnectgame.appspot.com",
  messagingSenderId: "233637645711",
  appId: "1:233637645711:web:75f60a8af956338bdf8ffa"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(err => console.warn("Persistence failed:", err));

export const rtdb = getDatabase(app);
export const db = getFirestore(app);
export const messaging = getMessaging(app);

// === EXPORT ONLY WHAT IS DECLARED ===
export {
  onAuthStateChanged,
  signOut,
  ref,
  get,
  set,
  onValue,
  update,
  doc,
  getDoc,
  setDoc,
  getToken
  // ← DO NOT export onMessage here
};