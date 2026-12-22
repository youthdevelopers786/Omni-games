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
    document.body.classList.remove('mobile-nav-open');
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
  document.body.classList.toggle('mobile-nav-open', document.getElementById('sidebar').classList.contains('open'));
});
document.addEventListener('click', (event) => {
  const nav = document.getElementById('sidebar');
  const menu = document.getElementById('menuBtn');
  if (document.body.classList.contains('mobile-nav-open') &&
      !nav.contains(event.target) && !menu.contains(event.target)) {
    nav.classList.remove('open');
    document.body.classList.remove('mobile-nav-open');
  }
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
  area.innerHTML = '';
  return;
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
const sidebarMobile = window.matchMedia('(max-width: 900px)');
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
