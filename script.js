import {
  auth,
  signOutUser,
  db,
  onAuthStateChanged,
} from './firebase-auth.js';
import { doc, getDoc, getDocs, collection, query, where, onSnapshot, setDoc, updateDoc, deleteDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// DEMO GAME LIBRARY
// Add your real game URLs when your games are ready.

const games = [
  {
    id: 1,
    title: 'Neon Drift',
    category: 'arcade',
    tag: 'COMING SOON',
    rating: '',
    symbol: '✦',
    color: 'linear-gradient(135deg,#5b2e89,#e36dbd)',
    description: 'Race through a glowing cyber-city.',
    url: '',
  },
  {
    id: 2,
    title: 'Shadow Strike',
    category: 'action',
    tag: 'COMING SOON',
    rating: '',
    symbol: '⚔',
    color: 'linear-gradient(135deg,#243b69,#4f8bb7)',
    description: 'Test your reflexes in an action challenge.',
    url: '',
  },
  {
    id: 3,
    title: 'Mind Maze',
    category: 'puzzle',
    tag: 'COMING SOON',
    rating: '',
    symbol: '⌘',
    color: 'linear-gradient(135deg,#17645d,#5ec6a0)',
    description: 'Solve puzzles and escape the maze.',
    url: '',
  },
  {
    id: 4,
    title: 'Orbit Runner',
    category: 'arcade',
    tag: 'COMING SOON',
    rating: '',
    symbol: '◉',
    color: 'linear-gradient(135deg,#874c31,#e9a65c)',
    description: 'Dash between planets in a cosmic adventure.',
    url: '',
  },
  {
    id: 5,
    title: 'Kingdom Tactics',
    category: 'strategy',
    tag: 'COMING SOON',
    rating: '',
    symbol: '♟',
    color: 'linear-gradient(135deg,#59462b,#c6a35d)',
    description: 'Build your plan and claim victory.',
    url: '',
  },
  {
    id: 6,
    title: 'Pixel Panic',
    category: 'action',
    tag: 'COMING SOON',
    rating: '',
    symbol: '▣',
    color: 'linear-gradient(135deg,#6b3150,#d56d82)',
    description: 'A retro-inspired arcade challenge.',
    url: '',
  },
  {
    id: 7,
    title: 'OMNI Chess',
    category: 'strategy',
    tag: 'PLAYABLE',
    rating: '',
    symbol: '♟',
    color: 'radial-gradient(circle at 50% 45%,#7354a6,#211832 68%,#11111a)',
    description: 'Play chess against the computer or pass and play locally.',
    url: '',
    isChess: true,
  },
];

const grid = document.getElementById('gamesGrid');

let activeCategory = 'all';
let searchTerm = '';
let selectedGame = null;

// Render games

function renderGames() {
  const filtered = games.filter((game) => {
    const categoryMatch =
      activeCategory === 'all' ||
      (activeCategory === 'popular' &&
        ['TRENDING', 'POPULAR', 'CLASSIC'].includes(game.tag)) ||
      (activeCategory === 'new' && game.tag === 'NEW') ||
      (activeCategory === 'coming' && !game.isChess) ||
      game.category === activeCategory;

    const searchMatch = (
      game.title +
      ' ' +
      game.category +
      ' ' +
      game.description
    )
      .toLowerCase()
      .includes(searchTerm);

    return categoryMatch && searchMatch;
  });

  grid.innerHTML = filtered
    .map(
      (game) => `
    <article class="game-card" data-id="${game.id}" tabindex="0">
      <div class="game-cover" style="background:${game.color}">
        <span class="game-tag">${game.tag}</span>
        <span class="game-symbol">${game.symbol}</span>
      </div>

      <div class="game-details">
        <div class="game-title-row">
          <span class="game-title">${escapeHTML(game.title)}</span>
          ${game.rating ? `<span class="game-rating">★ ${game.rating}</span>` : ''}
        </div>

        <p class="game-description">
          ${escapeHTML(game.description)}
        </p>

        <div class="game-meta">
          <span>${game.category.toUpperCase()}</span>
          <span>${game.url || game.isChess ? 'PLAY NOW ↗' : 'COMING SOON'}</span>
        </div>
      </div>
    </article>
  `
    )
    .join('');

  document.getElementById('gameCount').textContent =
    String(filtered.length).padStart(2, '0') + ' GAMES';

  document
    .getElementById('emptyState')
    .classList.toggle('hidden', filtered.length > 0);

  grid.classList.toggle('hidden', filtered.length === 0);
}

// Escape user-controlled text before showing it in HTML

function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[character])
  );
}

// Category filtering

function setCategory(category) {
  activeCategory = category;

  document.querySelectorAll('.nav-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.category === category);
  });

  document.querySelectorAll('.filter').forEach((button) => {
    button.classList.toggle('active', button.dataset.category === category);
  });

  const labels = {
    all: 'Discover',
    popular: 'Popular',
    coming: 'Coming soon',
    new: 'New releases',
    action: 'Action',
    arcade: 'Arcade',
    puzzle: 'Puzzle',
    strategy: 'Strategy',
  };

  document.getElementById('sectionName').textContent = labels[category];
  document.getElementById('gamesHeading').textContent =
    category === 'all' ? 'Featured games' : labels[category] + ' games';

  renderGames();
}

// Connect navigation buttons

document.querySelectorAll('[data-category]').forEach((button) => {
  button.addEventListener('click', () => {
    setCategory(button.dataset.category);
    document.getElementById('sidebar').classList.remove('open');
  });
});

// Search games

document.getElementById('searchInput').addEventListener('input', (event) => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderGames();
});

// Open game popup

function openGame(game) {
  selectedGame = game;

  document.getElementById('modalTitle').textContent = game.title;
  document.getElementById('modalCategory').textContent =
    game.category.toUpperCase();

  document.getElementById('modalDescription').textContent = game.description;

  const art = document.getElementById('modalArt');
  art.textContent = game.symbol;
  art.style.background = game.color;

  document.getElementById('playBtn').textContent = game.url
    ? 'Launch game ↗'
    : 'Coming soon';

  document.getElementById('gameModal').classList.remove('hidden');
}

// Game card click

grid.addEventListener('click', (event) => {
  const card = event.target.closest('.game-card');

  if (!card) return;

  const game = games.find((item) => item.id === Number(card.dataset.id));

  if (!game) return;
  if (game.isChess) {
    window.dispatchEvent(new Event('omni:open-chess-modes'));
    return;
  }
  openGame(game);
});

grid.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;

  const card = event.target.closest('.game-card');
  if (!card) return;

  event.preventDefault();

  const game = games.find((item) => item.id === Number(card.dataset.id));

  if (!game) return;
  if (game.isChess) {
    window.dispatchEvent(new Event('omni:open-chess-modes'));
    return;
  }
  openGame(game);
});

// Close game popup

document.getElementById('closeModal').addEventListener('click', () => {
  document.getElementById('gameModal').classList.add('hidden');
});

document.getElementById('gameModal').addEventListener('click', (event) => {
  if (event.target.id === 'gameModal') {
    event.currentTarget.classList.add('hidden');
  }
});

// Launch selected game

document.getElementById('playBtn').addEventListener('click', () => {
  if (!selectedGame) return;

  if (!selectedGame.url) {
    showToast('This game is coming soon!');
    return;
  }

  window.open(selectedGame.url, '_blank', 'noopener,noreferrer');
});

// Explore button

document.getElementById('exploreBtn').addEventListener('click', () => {
  document.getElementById('gamesSection').scrollIntoView({
    behavior: 'smooth',
  });
});

// Mobile menu

document.getElementById('menuBtn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// Toast notification

function showToast(message) {
  const toast = document.getElementById('toast');

  toast.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

// Display player profile or login button

async function renderAuth(user) {
  const area = document.getElementById('authArea');
  if (!user) { area.innerHTML = '<a class="login-btn" href="signin.html">Sign in</a><a class="register-btn" href="signin.html?mode=login">Log in</a>'; return; }
  let profile = {};
  try { const snap = await getDoc(doc(db, 'users', user.uid)); if (snap.exists()) profile = snap.data(); } catch (error) { console.warn('Profile lookup unavailable:', error); }
  const display = profile.displayName || user.displayName || (user.isAnonymous ? 'Guest player' : 'Player');
  const avatar = profile.avatar ? `avatars/${escapeHTML(profile.avatar)}.svg` : null;
  const photo = avatar ? `<img src="${avatar}" alt="Player avatar">` : (user.photoURL ? `<img src="${escapeHTML(user.photoURL)}" alt="Player avatar">` : '<span class="avatar-fallback">P</span>');
  area.innerHTML = `<div class="user-menu"><button class="profile-trigger" id="profileTrigger" aria-label="Open profile settings">${photo}<span>${escapeHTML(display)}</span></button><button id="signOutBtn" class="signout-btn">Sign out</button></div>`;
  document.getElementById('profileTrigger').addEventListener('click', () => { window.location.href = 'profile.html'; });
  document.getElementById('signOutBtn').addEventListener('click', async () => { try { await signOutUser(); showToast('Successfully signed out!'); } catch (error) { console.error(error); showToast('Could not sign out.'); } });
}

// Sidebar profile shortcut: signed-in players go to profile settings;
// signed-out visitors go to the dedicated sign-in / login page.
const sidebarProfileButton = document.getElementById('sidebarProfileButton');
const sidebarProfileAvatar = document.getElementById('sidebarProfileAvatar');

sidebarProfileButton?.addEventListener('click', () => {
  window.location.href = auth.currentUser ? 'profile.html' : 'signin.html';
});

async function renderSidebarProfile(user) {
  if (!sidebarProfileButton || !sidebarProfileAvatar) return;
  if (!user) {
    sidebarProfileAvatar.classList.add('hidden');
    sidebarProfileAvatar.removeAttribute('src');
    sidebarProfileButton.classList.remove('has-avatar');
    sidebarProfileButton.title = 'Sign in or log in';
    sidebarProfileButton.setAttribute('aria-label', 'Sign in or log in');
    return;
  }

  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    const profile = snap.exists() ? snap.data() : {};
    const avatarName = profile.avatar;
    const avatarUrl = avatarName ? `avatars/${encodeURIComponent(avatarName)}.svg`
      : (user.photoURL || '');
    if (avatarUrl) {
      sidebarProfileAvatar.src = avatarUrl;
      sidebarProfileAvatar.classList.remove('hidden');
      sidebarProfileButton.classList.add('has-avatar');
    } else {
      sidebarProfileAvatar.classList.add('hidden');
      sidebarProfileButton.classList.remove('has-avatar');
    }
    sidebarProfileButton.title = 'Open profile settings';
    sidebarProfileButton.setAttribute('aria-label', 'Open profile settings');
  } catch (error) {
    console.warn('Could not load sidebar profile avatar:', error);
  }
}

// Monitor Firebase login status
onAuthStateChanged(auth, (user) => {
  renderAuth(user);
  renderSidebarProfile(user);
});

// Start website

renderGames();


// Desktop sidebar collapse; mobile retains the slide-in drawer.
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebarMobile = window.matchMedia('(max-width: 760px)');
// Use a fresh preference key so older icon-only defaults do not force the new sidebar closed.
if (sidebarMobile.matches) document.body.classList.add('sidebar-collapsed');
else if (localStorage.getItem('omni-sidebar-collapsed-v2') === 'true') document.body.classList.add('sidebar-collapsed');
sidebarToggle?.addEventListener('click', () => {
  document.body.classList.toggle('sidebar-collapsed');
  localStorage.setItem('omni-sidebar-collapsed-v2', document.body.classList.contains('sidebar-collapsed'));
});
window.addEventListener('resize', () => {
  if (sidebarMobile.matches) document.body.classList.add('sidebar-collapsed');
  else if (!sidebarMobile.matches && !localStorage.getItem('omni-sidebar-collapsed-v2')) document.body.classList.remove('sidebar-collapsed');
});


// OMNI Social: username discovery, friend requests and private chess challenges.
const friendsOverlay = document.getElementById('friendsOverlay');
let socialUser = null, socialProfile = null, socialUnsubs = [], socialUsers = [], socialFriends = [], socialOutgoing = [], socialIncoming = [], socialInvites = [];
const social = (id) => document.getElementById(id);
const socialMessage = (text) => { social('friendsMessage').textContent = text || ''; };
function updateSocialBadge() {
  const count = socialIncoming.length + socialInvites.length;
  const badge = social('socialBadge');
  if (!badge) return;
  badge.textContent = count > 99 ? '99+' : String(count);
  badge.classList.toggle('hidden', count === 0);
  badge.setAttribute('aria-label', `${count} new friend requests or game invitations`);
}
function openFriendsPanel() {
  if (!auth.currentUser) { location.href = 'signin.html?mode=login&next=index.html'; return; }
  friendsOverlay.classList.remove('hidden'); friendsOverlay.setAttribute('aria-hidden','false');
  social('playerSearch').focus();
  if (!socialUnsubs.length) loadSocial();
}
function closeFriendsPanel() { friendsOverlay.classList.add('hidden'); friendsOverlay.setAttribute('aria-hidden','true'); }
social('openFriends')?.addEventListener('click', openFriendsPanel);
social('closeFriends')?.addEventListener('click', closeFriendsPanel);
friendsOverlay?.addEventListener('click', e => { if(e.target===friendsOverlay) closeFriendsPanel(); });
document.addEventListener('keydown', e => { if(e.key==='Escape' && !friendsOverlay.classList.contains('hidden')) closeFriendsPanel(); });
function socialRow(title, subtitle, actions=[]) {
  const row=document.createElement('div'); row.className='friend-row';
  const info=document.createElement('div'); info.className='friend-info';
  const name=document.createElement('strong'); name.textContent=title;
  const sub=document.createElement('small'); sub.textContent=subtitle;
  info.append(name,sub); row.append(info);
  const controls=document.createElement('div'); controls.className='friend-actions';
  actions.forEach(({label,run,kind=''})=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className=kind;b.addEventListener('click',run);controls.append(b);});
  if(actions.length) row.append(controls); return row;
}
async function loadSocial() {
  const user=auth.currentUser; if(!user) return;
  socialUser=user; socialMessage('Loading your player network…');
  socialUnsubs.forEach(fn=>fn()); socialUnsubs=[];
  try {
    const me=await getDoc(doc(db,'users',user.uid)); socialProfile=me.exists()?me.data():{};
    const names=await getDocs(collection(db,'usernames'));
    socialUsers=names.docs.map(d=>({uid:d.data().uid,username:d.data().username||d.id})).filter(x=>x.uid&&x.uid!==user.uid);
    renderSearch();
    const incoming=query(collection(db,'friendRequests'),where('toUid','==',user.uid),where('status','==','pending'));
    const outgoing=query(collection(db,'friendRequests'),where('fromUid','==',user.uid),where('status','==','pending'));
    const friendQuery=query(collection(db,'friendships'),where('memberUids','array-contains',user.uid));
    const inviteQuery=query(collection(db,'multiplayerRooms'),where('invitedUid','==',user.uid),where('status','==','waiting'));
    socialUnsubs.push(onSnapshot(incoming,s=>{socialIncoming=s.docs.map(d=>({id:d.id,...d.data()}));renderRequests(socialIncoming);updateSocialBadge();},e=>socialMessage(e.message)));
    socialUnsubs.push(onSnapshot(outgoing,s=>{socialOutgoing=s.docs.map(d=>({id:d.id,...d.data()}));renderOutgoing();renderSearch();},e=>socialMessage(e.message)));
    socialUnsubs.push(onSnapshot(friendQuery,s=>{socialFriends=s.docs.map(d=>({id:d.id,...d.data()}));renderFriends();renderSearch();},e=>socialMessage(e.message)));
    socialUnsubs.push(onSnapshot(inviteQuery,s=>{socialInvites=s.docs.map(d=>({id:d.id,...d.data()}));renderInvitations(socialInvites);updateSocialBadge();},e=>socialMessage(e.message)));
    socialMessage('Search players by their OMNI username.');
  } catch(e) { console.error(e); socialMessage(e.message||'Could not load the social panel.'); }
}
function renderSearch() {
 const term=social('playerSearch').value.trim().toLowerCase(), box=social('playerResults'); box.innerHTML='';
 if(!term){box.innerHTML='<p class="friends-empty">Type a username to search for players.</p>';return;}
 const results=socialUsers.filter(x=>x.username.toLowerCase().includes(term)).slice(0,12);
 if(!results.length){box.innerHTML='<p class="friends-empty">No players found.</p>';return;}
 results.forEach(person=>{
   const already=socialFriends.some(f=>(f.memberUids||[]).includes(person.uid));
   const reqId=`${socialUser.uid}_${person.uid}`;
   const pending=socialOutgoing.some(r=>r.id===reqId);
   let actions=[];
   if(!already && pending) actions=[{label:'Cancel request',run:async()=>{try{await deleteDoc(doc(db,'friendRequests',reqId));socialMessage('Friend request cancelled.');}catch(e){socialMessage(e.message);}}}];
   else if(!already) actions=[{label:'Add friend',kind:'friend-primary',run:async()=>{try{await setDoc(doc(db,'friendRequests',reqId),{fromUid:socialUser.uid,toUid:person.uid,fromUsername:socialProfile.username||'player',toUsername:person.username,status:'pending',createdAt:serverTimestamp()});socialMessage('Friend request sent to @'+person.username+'.');}catch(e){socialMessage(e.code==='permission-denied'?'Friend request blocked by Firestore rules. Publish the updated rules file.':e.message);}}}];
   box.append(socialRow('@'+person.username,already?'Already friends':pending?'Friend request pending':'OMNI GAMES player',actions));
 });
}
social('playerSearch')?.addEventListener('input',renderSearch);
function renderRequests(items){const box=social('friendRequests');box.innerHTML='';social('requestCount').textContent=items.length?`(${items.length})`:'';if(!items.length){box.innerHTML='<p class="friends-empty">No incoming requests.</p>';return;}items.forEach(r=>{const row=socialRow('@'+(r.fromUsername||'player'),'Wants to connect',[{label:'Accept',kind:'friend-primary',run:()=>acceptFriend(r)},{label:'Decline',run:()=>updateDoc(doc(db,'friendRequests',r.id),{status:'rejected',updatedAt:serverTimestamp()}).catch(e=>socialMessage(e.message))}]);box.append(row);});}
function renderOutgoing(){const box=social('outgoingRequests');if(!box)return;box.innerHTML='';if(!socialOutgoing.length){box.innerHTML='<p class="friends-empty">No outgoing requests.</p>';return;}socialOutgoing.forEach(r=>box.append(socialRow('@'+(r.toUsername||'player'),'Request sent · waiting for reply',[{label:'Cancel',run:()=>deleteDoc(doc(db,'friendRequests',r.id)).catch(e=>socialMessage(e.message))}])));}
async function acceptFriend(r){try{await runTransaction(db,async tx=>{const req=doc(db,'friendRequests',r.id);const snap=await tx.get(req);if(!snap.exists()||snap.data().status!=='pending'||snap.data().toUid!==socialUser.uid)throw new Error('This request is no longer available.');tx.update(req,{status:'accepted',updatedAt:serverTimestamp()});tx.set(doc(db,'friendships',r.id),{memberUids:[r.fromUid,r.toUid],usernames:[r.fromUsername||'player',r.toUsername||socialProfile.username||'player'],createdAt:serverTimestamp()});});socialMessage('Friend request accepted! You can now challenge this player.');}catch(e){socialMessage(e.code==='permission-denied'?'Friendship rules need to be published in Firestore.':e.message);}}
function renderFriends(){const box=social('friendList');box.innerHTML='';if(!socialFriends.length){box.innerHTML='<p class="friends-empty">No friends yet. Search above to add someone.</p>';return;}socialFriends.forEach(f=>{const idx=(f.memberUids||[]).indexOf(socialUser.uid),other=(f.memberUids||[])[idx===0?1:0],name=(f.usernames||[])[idx===0?1:0]||'friend';box.append(socialRow('@'+name,'Connected player',[{label:'Challenge',kind:'friend-primary',run:()=>challengeFriend(other,name)}]));});}
async function challengeFriend(uid,name){try{const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code='';for(let i=0;i<6;i++)code+=alphabet[Math.floor(Math.random()*alphabet.length)];await setDoc(doc(db,'multiplayerRooms',code),{game:'chess',code,hostUid:socialUser.uid,guestUid:null,invitedUid:uid,whiteUid:socialUser.uid,blackUid:null,hostName:socialProfile.displayName||socialProfile.username,guestName:null,status:'waiting',fen:'start',moves:[],turn:'w',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});socialMessage(`Chess invitation sent to @${name}. Opening your game…`);location.href=`online-chess.html?room=${code}`;}catch(e){socialMessage(e.code==='permission-denied'?'Challenge blocked by Firestore rules. Publish the updated rules file.':e.message);}}
function renderInvitations(items){const box=social('gameInvitations');box.innerHTML='';if(!items.length){box.innerHTML='<p class="friends-empty">No pending challenges.</p>';return;}items.forEach(r=>box.append(socialRow('Chess challenge',`From ${r.hostName||'a friend'}`,[{label:'Accept & play',kind:'friend-primary',run:async()=>{try{await runTransaction(db,async tx=>{const ref=doc(db,'multiplayerRooms',r.id),snap=await tx.get(ref);if(!snap.exists()||snap.data().status!=='waiting'||snap.data().invitedUid!==socialUser.uid)throw new Error('This invitation is no longer available.');tx.update(ref,{guestUid:socialUser.uid,blackUid:socialUser.uid,guestName:socialProfile.displayName||socialProfile.username,status:'playing',updatedAt:serverTimestamp()});});location.href=`online-chess.html?room=${r.id}`;}catch(e){socialMessage(e.message);}}},{label:'Decline',run:async()=>{try{await updateDoc(doc(db,'multiplayerRooms',r.id),{status:'declined',updatedAt:serverTimestamp()});socialMessage('Invitation declined.');}catch(e){socialMessage(e.message);}}}])));}
onAuthStateChanged(auth,user=>{socialUser=user;if(!user){socialUnsubs.forEach(fn=>fn());socialUnsubs=[];socialIncoming=[];socialOutgoing=[];socialInvites=[];socialFriends=[];updateSocialBadge();}else if(!socialUnsubs.length)loadSocial();});
