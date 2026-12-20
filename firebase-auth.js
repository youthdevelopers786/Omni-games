
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// OMNI GAMES FIREBASE CONFIGURATION

const firebaseConfig = {
  apiKey: "AIzaSyA6GIp5HnA5AxE9aECI81W3-q96vPMbVZw",
  authDomain: "omni-verse-net-yd.firebaseapp.com",
  projectId: "omni-verse-net-yd",
  storageBucket: "omni-verse-net-yd.firebasestorage.app",
  messagingSenderId: "995287687136",
  appId: "1:995287687136:web:1f6890497e98baca721585",
  measurementId: "G-0RC126WJDC"
};

// Initialize Firebase

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Google Authentication

const googleProvider = new GoogleAuthProvider();

googleProvider.setCustomParameters({
  prompt: "select_account"
});

// Sign in

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

// Sign out

export async function signOutUser() {
  await signOut(auth);
}

// Listen for login status

export { onAuthStateChanged };
