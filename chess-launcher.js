// OMNI GAMES Chess launcher
const style = document.createElement('style');
style.textContent = `
.omni-chess-card {
  background: #12121b;
  border: 1px solid rgba(255,255,255,.1);
  border-radius: 11px;
  overflow: hidden;
  cursor: pointer;
  transition: .2s;
}
.omni-chess-card:hover {
  transform: translateY(-4px);
  border-color: #9b72ff;
}
.omni-chess-cover {
  height: 145px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 45%,#7354a6,#211832 68%,#11111a);
  font-size: 76px;
  color: #f5e8c8;
}
.omni-chess-details { padding: 13px; }
.omni-chess-details strong {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 14px;
}
.omni-chess-details p {
  font-size: 10px;
  color: #9291a4;
  line-height: 1.6;
}
.omni-chess-modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: #000c;
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 18px;
}
.omni-chess-panel {
  width: min(500px,100%);
  background: #12121d;
  border: 1px solid #4b3767;
  border-radius: 16px;
  padding: 25px;
  position: relative;
}
.omni-chess-panel h2 {
  font-family: 'Space Grotesk', sans-serif;
  margin: 5px 0 8px;
}
.omni-chess-panel p {
  color: #aaa8b8;
  font-size: 12px;
  line-height: 1.6;
}
.omni-chess-options {
  display: grid;
  gap: 10px;
  margin-top: 18px;
}
.omni-chess-option {
  background: #211b30;
  border: 1px solid #39304c;
  border-radius: 10px;
  padding: 15px;
  text-align: left;
  color: #fff;
  cursor: pointer;
}
.omni-chess-option:hover {
  border-color: #9b72ff;
  background: #2a2040;
}
.omni-chess-option b {
  display: block;
  margin-bottom: 5px;
}
.omni-chess-option small { color: #aaa8b8; }
.omni-chess-close {
  position: absolute;
  right: 13px;
  top: 10px;
  border: 0;
  background: transparent;
  color: white;
  font-size: 25px;
  cursor: pointer;
}
.omni-chess-levels {
  display: flex;
  gap: 9px;
  margin-top: 15px;
  flex-wrap: wrap;
}
.omni-chess-levels button,
.omni-chess-back {
  border: 1px solid #55436f;
  background: #211b30;
  color: white;
  padding: 11px 16px;
  border-radius: 8px;
  cursor: pointer;
}
`;

document.head.append(style);

function openChess(mode, level = '') {
  const url = new URL('chess.html', window.location.href);

  url.searchParams.set('mode', mode);

  if (level) {
    url.searchParams.set('level', level);
  }

  const tab = window.open(url.href, '_blank');

  if (!tab) {
    alert('Please allow pop-ups for OMNI GAMES to open Chess in a new tab.');
  }
}

function showModes() {
  document.querySelector('.omni-chess-modal')?.remove();

  const modal = document.createElement('div');
  modal.className = 'omni-chess-modal';

  modal.innerHTML = `
    <section class="omni-chess-panel" role="dialog" aria-modal="true">
      <button class="omni-chess-close" aria-label="Close">×</button>

      <div style="color:#c5aaff;font-size:10px;letter-spacing:2px;font-weight:bold">
        OMNI GAMES · 2D CLASSICS
      </div>

      <h2>♟ Choose your game mode</h2>
      <p>How would you like to play chess today?</p>

      <div class="omni-chess-options">
        <button class="omni-chess-option" data-mode="bot">
          <b>🤖 Play with Bot</b>
          <small>Choose Easy, Medium or Hard.</small>
        </button>

        <button class="omni-chess-option" data-mode="local">
          <b>👥 Pass and Play</b>
          <small>Two players, one device.</small>
        </button>

        <button class="omni-chess-option" data-mode="online">
          <b>🌐 Play Online · Coming Soon</b>
          <small>Online matchmaking and cross-device games are under development.</small>
        </button>
      </div>

      <div class="omni-chess-levels" hidden></div>
    </section>
  `;

  document.body.append(modal);

  modal.querySelector('.omni-chess-close').onclick = () => modal.remove();

  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.remove();
  });

  modal.querySelectorAll('[data-mode]').forEach((button) => {
    button.onclick = () => {
      const mode = button.dataset.mode;

      if (mode === 'bot') {
        const levels = modal.querySelector('.omni-chess-levels');

        levels.hidden = false;

        levels.innerHTML = `
          <span style="width:100%;font-size:12px;color:#c5aaff">
            SELECT DIFFICULTY
          </span>

          <button data-level="easy">Easy</button>
          <button data-level="medium">Medium</button>
          <button data-level="hard">Hard</button>
        `;

        levels.querySelectorAll('[data-level]').forEach((levelButton) => {
          levelButton.onclick = () => {
            modal.remove();
            openChess('bot', levelButton.dataset.level);
          };
        });
      } else {
        modal.remove();
        openChess(mode);
      }
    };
  });
}

window.addEventListener('omni:open-chess-modes', showModes);
