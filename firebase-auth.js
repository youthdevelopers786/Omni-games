import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, GithubAuthProvider, signInWithPopup, signInAnonymously, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signInWithPhoneNumber, RecaptchaVerifier, signOut, onAuthStateChanged, updateProfile, linkWithCredential, EmailAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA6GIp5HnA5AxE9aECI81W3-q96vPMbVZw",
  authDomain: "omni-verse-net-yd.firebaseapp.com",
  projectId: "omni-verse-net-yd",
  storageBucket: "omni-verse-net-yd.firebasestorage.app",
  messagingSenderId: "995287687136",
  appId: "1:995287687136:web:1f6890497e98baca721585",
  measurementId: "G-0RC126WJDC"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
const githubProvider = new GithubAuthProvider();
githubProvider.addScope("read:user");

export const signInWithGoogle = async () => (await signInWithPopup(auth, googleProvider)).user;
export const signInWithGitHub = async () => (await signInWithPopup(auth, githubProvider)).user;
export const signInAsGuest = async () => (await signInAnonymously(auth)).user;
export const createEmailAccount = async (email, password) => (await createUserWithEmailAndPassword(auth, email, password)).user;
export const loginWithEmail = async (email, password) => (await signInWithEmailAndPassword(auth, email, password)).user;
export const sendPasswordReset = (email) => sendPasswordResetEmail(auth, email);
export const signOutUser = () => signOut(auth);
export const changeAuthDisplayName = (user, displayName) => updateProfile(user, { displayName });
export { onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber, linkWithCredential, EmailAuthProvider };
