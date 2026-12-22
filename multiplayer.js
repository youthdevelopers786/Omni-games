import { auth, db, onAuthStateChanged } from './firebase-auth.js';
import { doc, getDoc, runTransaction, serverTimestamp, setDoc, updateDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = (id) => document.getElementById(id);
const message = (text) => { $('mpMessage').textContent = text; };
let player = null;
let authResolved = false;
let busy = false;
let presenceTimer = null;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

function showLobby(profile) {
  $('mpAccount').textContent = `@${profile.username}`;
  $('mpLoading').hidden = true;
  $('multiplayerApp').hidden = false;
}

function goToLogin() {
  const next = encodeURIComponent('multiplayer.html');
  location.replace(`signin.html?mode=login&next=${next}`);
}

async function getPlayerProfile(user) {
  const snap = await getDoc(doc(db, 'users', user.uid));
  if (!snap.exists()) {
    throw new Error('Your OMNI GAMES player profile is not ready. Please finish setting up your account.');
  }
  const data = snap.data();
  if (!data.username) throw new Error('Your player profile is incomplete. Please finish account setup.');
  return {
    uid: user.uid,
    username: data.username,
    displayName: data.displayName || data.username || user.displayName || 'Player',
    avatar: data.avatar || 'avatar-01',
    ageGroup: data.ageGroup || null
  };
}

function setBusy(value, buttonId) {
  busy = value;
  $('createRoom').disabled = value;
  $('joinRoom').disabled = value;
  if (buttonId) $(buttonId).setAttribute('aria-busy', String(value));
}

async function createRoom() {
  if (!player || busy) return;
  setBusy(true, 'createRoom');
  message('Creating your private room…');
  try {
    let createdCode = null;
    for (let attempt = 0; attempt < 5 && !createdCode; attempt++) {
      const code = makeCode();
      const ref = doc(db, 'multiplayerRooms', code);
      try {
        await setDoc(ref, {
          game: 'chess', code, hostUid: player.uid, guestUid: null,
          whiteUid: player.uid, blackUid: null,
          hostName: player.displayName, guestName: null,
          status: 'waiting', fen: 'start', moves: [], turn: 'w',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        createdCode = code;
      } catch (error) {
        if (error.code !== 'permission-denied') throw error;
      }
    }
    if (!createdCode) throw new Error('Could not create a room. Please check the Firestore multiplayer rules.');
    location.href = `online-chess.html?room=${createdCode}`;
  } catch (error) {
    message(error.message || 'Could not create your room. Please try again.');
    setBusy(false, 'createRoom');
  }
}

async function joinRoom() {
  if (!player || busy) return;
  const code = $('roomInput').value.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    message('Enter a valid six-character room code.');
    $('roomInput').focus();
    return;
  }
  setBusy(true, 'joinRoom');
  message('Checking room availability…');
  try {
    const ref = doc(db, 'multiplayerRooms', code);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Room not found. Double-check the invite code.');
      const room = snap.data();
      if (room.hostUid === player.uid) return;
      if (room.status !== 'waiting' || room.guestUid) throw new Error('This room is already full or the game has started.');
      tx.update(ref, {
        guestUid: player.uid, blackUid: player.uid,
        guestName: player.displayName, status: 'playing',
        updatedAt: serverTimestamp()
      });
    });
    location.href = `online-chess.html?room=${code}`;
  } catch (error) {
    message(error.message || 'Could not join this room. Please try again.');
    setBusy(false, 'joinRoom');
  }
}

$('createRoom').addEventListener('click', createRoom);
$('joinRoom').addEventListener('click', joinRoom);
$('roomInput').addEventListener('input', (event) => {
  event.target.value = event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6);
});
$('roomInput').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') joinRoom();
});

// Firebase invokes this observer after it restores the persisted sign-in state.
// The room controls remain hidden until that check and the profile lookup finish.
onAuthStateChanged(auth, async (user) => {
  if (authResolved && !user) return;
  authResolved = true;
  if (!user) {
    goToLogin();
    return;
  }
  try {
    player = await getPlayerProfile(user);
    await setDoc(doc(db, 'publicProfiles', user.uid), {
      uid: user.uid, username: player.username, displayName: player.displayName,
      avatar: player.avatar, ageGroup: player.ageGroup, online: true, lastSeen: serverTimestamp(), currentGame: null
    }, { merge: true });
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = setInterval(() => updateDoc(doc(db, 'publicProfiles', user.uid), {
      online: true, lastSeen: serverTimestamp(), currentGame: null
    }).catch(() => {}), 60000);
    showLobby(player);
    message(`Welcome back, @${player.username}. Create a room or join a friend's match.`);
  } catch (error) {
    $('mpLoading').hidden = false;
    $('mpLoading').querySelector('strong').textContent = 'Player profile unavailable';
    $('mpLoading').querySelector('small').textContent = error.message || 'Please sign in again.';
    console.error('Multiplayer profile check failed:', error);
    setTimeout(() => {
      if (auth.currentUser) location.replace('profile.html');
      else goToLogin();
    }, 1800);
  }
});

window.addEventListener('beforeunload', () => { if (presenceTimer) clearInterval(presenceTimer); if (auth.currentUser) updateDoc(doc(db, 'publicProfiles', auth.currentUser.uid), { online: false, lastSeen: serverTimestamp(), currentGame: null }).catch(() => {}); });
