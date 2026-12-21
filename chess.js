import { Chess } from 'https://esm.sh/chess.js@1.0.0';

const params = new URLSearchParams(location.search);
const mode = params.get('mode') || 'local';
const level = params.get('level') || 'easy';

const game = new Chess();

let selected = null;
let legal = [];
let flipped = false;
let thinking = false;
let lastMove = null;
let resultShown = false;
let promotionPending = null;
let captureSquare = null;
let animationsEnabled = true;

/* Sliding animation state */
let slidingDestination = null;
let activeSlide = null;

const boardEl = document.getElementById('board');
const message = document.getElementById('gameMessage');

const symbols = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const files = 'abcdefgh';
const rankOrder = [8, 7, 6, 5, 4, 3, 2, 1];

document.getElementById('modeLabel').textContent =
  mode === 'bot'
    ? `VS BOT · ${level.toUpperCase()}`
    : mode === 'online'
    ? 'ONLINE · UNDER DEVELOPMENT'
    : 'PASS AND PLAY';

document.getElementById('playerLabel').textContent =
  mode === 'bot'
    ? 'YOU VS COMPUTER'
    : mode === 'online'
    ? 'WAITING FOR MATCH'
    : 'LOCAL TWO PLAYER';

document.getElementById('roomDescription').textContent =
  mode === 'bot'
    ? `Playing against the ${level} computer opponent.`
    : mode === 'online'
    ? 'Real-time online chess is under development.'
    : 'Two players share this device.';

document.getElementById('roomCode').textContent =
  mode === 'online' ? 'COMING SOON' : 'LOCAL MATCH';

document.getElementById('topName').textContent =
  mode === 'bot' ? 'Computer · Black' : 'Black';

document.getElementById('bottomName').textContent =
  mode === 'bot' ? 'You · White' : 'White';

/* =========================
   SMOOTH SLIDING ANIMATION
========================= */

function prepareSlide(from, to) {
  finishActiveSlide();

  const sourceSquare = boardEl.querySelector(`[data-square="${from}"]`);
  const destinationSquare = boardEl.querySelector(`[data-square="${to}"]`);
  const sourcePiece = sourceSquare?.querySelector('span');

  if (!sourcePiece || !destinationSquare) return null;

  const sourceRect = sourcePiece.getBoundingClientRect();
  const destinationRect = destinationSquare.getBoundingClientRect();

  const clone = sourcePiece.cloneNode(true);
  clone.classList.remove('piece-arrive');
  clone.classList.add('piece-slide-clone');

  clone.style.left = `${sourceRect.left}px`;
  clone.style.top = `${sourceRect.top}px`;
  clone.style.width = `${sourceRect.width}px`;
  clone.style.height = `${sourceRect.height}px`;
  clone.style.fontSize = getComputedStyle(sourcePiece).fontSize;

  const dx =
    destinationRect.left +
    destinationRect.width / 2 -
    (sourceRect.left + sourceRect.width / 2);
  const dy =
    destinationRect.top +
    destinationRect.height / 2 -
    (sourceRect.top + sourceRect.height / 2);

  document.body.append(clone);

  const slide = {
    clone,
    dx,
    dy,
    destination: to,
    finished: false,
    animation: null,
    timer: null,
    onFinish: null,
  };

  activeSlide = slide;
  slidingDestination = to;
  return slide;
}

function playSlide(slide, onFinish = null) {
  if (!slide) {
    onFinish?.();
    return;
  }

  slide.onFinish = onFinish;

  requestAnimationFrame(() => {
    if (slide.finished || !slide.clone.isConnected) return;

    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const duration = reduceMotion || !animationsEnabled ? 1 : 420;

    try {
      slide.animation = slide.clone.animate(
        [
          { transform: 'translate3d(0, 0, 0)' },
          { transform: `translate3d(${slide.dx}px, ${slide.dy}px, 0)` },
        ],
        {
          duration,
          easing: 'cubic-bezier(0.22, 0.72, 0.18, 1)',
          fill: 'forwards',
        }
      );

      slide.animation.onfinish = () => finishSlide(slide);
      slide.animation.oncancel = () => finishSlide(slide);
    } catch (error) {
      console.warn('Piece animation unavailable:', error);
      finishSlide(slide);
    }
  });

  slide.timer = setTimeout(() => finishSlide(slide), 650);
}

function finishSlide(slide, runCallback = true, shouldRender = true) {
  if (!slide || slide.finished) return;

  slide.finished = true;
  clearTimeout(slide.timer);

  if (slide.animation) {
    slide.animation.onfinish = null;
    slide.animation.oncancel = null;
    try {
      slide.animation.cancel();
    } catch {}
  }

  slide.clone.remove();

  if (activeSlide === slide) {
    activeSlide = null;
    slidingDestination = null;

    if (shouldRender) render();
  }

  const callback = slide.onFinish;
  slide.onFinish = null;

  if (runCallback) callback?.();
}

function finishActiveSlide() {
  if (activeSlide) {
    finishSlide(activeSlide, false, false);
  }
}

/* =========================
   BOARD RENDERING
========================= */

function render() {
  boardEl.innerHTML = '';

  if (mode === 'online') {
    message.textContent = 'Online multiplayer is under development. Play with the bot or choose Pass and Play for now.';
    document.getElementById('topStatus').textContent = 'Coming soon';
    document.getElementById('bottomStatus').textContent = 'Coming soon';
    renderHistory();
    return;
  }

  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : rankOrder;
  const cols = flipped ? [...files].reverse() : [...files];
  const captureToRender = captureSquare;

  let checkedKing = null;

  if (game.isCheck()) {
    const board = game.board();

    for (let row = 0; row < board.length; row++) {
      for (let col = 0; col < board[row].length; col++) {
        const piece = board[row][col];

        if (piece && piece.type === 'k' && piece.color === game.turn()) {
          checkedKing = files[col] + (8 - row);
        }
      }
    }
  }

  for (const rank of ranks) {
    for (const file of cols) {
      const square = file + rank;
      const piece = game.get(square);

      const button = document.createElement('button');

      button.className = `square ${
        (files.indexOf(file) + rank) % 2 === 0 ? 'dark' : 'light'
      }`;

      button.dataset.square = square;
      button.setAttribute('aria-label', square);

      if (selected === square) {
        button.classList.add('selected');
      }

      if (lastMove && (square === lastMove.from || square === lastMove.to)) {
        button.classList.add('last-move');
      }

      if (square === captureToRender) {
        button.classList.add('captured');
      }

      if (square === checkedKing) {
        button.classList.add('in-check');
      }

      if (legal.some((move) => move.to === square)) {
        button.classList.add(piece ? 'capture' : 'legal');
      }

      if (square === slidingDestination) {
        button.classList.add('slide-destination');
      }

      if (piece) {
        const pieceElement = document.createElement('span');

        pieceElement.className =
          piece.color === 'w' ? 'piece-white' : 'piece-black';

        pieceElement.textContent = symbols[piece.color][piece.type];

        button.append(pieceElement);
      }

      button.addEventListener('click', () => {
        squareClick(square);
      });

      boardEl.append(button);
    }
  }

  renderHistory();
  captureSquare = null;

  const turn = game.turn() === 'w' ? 'White' : 'Black';

  if (game.isCheckmate()) {
    message.textContent = `Checkmate! ${
      turn === 'White' ? 'Black' : 'White'
    } wins!`;
  } else if (game.isDraw()) {
    message.textContent = 'The game is a draw!';
  } else {
    message.textContent = `${turn} to move${game.isCheck() ? ' · CHECK!' : ''}`;
  }

  document.getElementById('topStatus').textContent =
    game.turn() === 'b' ? 'Black to move' : 'Waiting for Black';

  document.getElementById('bottomStatus').textContent =
    game.turn() === 'w' ? 'White to move' : 'Waiting for White';

  if (game.isGameOver()) {
    showResult();
  }
}

/* =========================
   MOVE HISTORY
========================= */

function renderHistory() {
  const history = game.history();
  const historyEl = document.getElementById('history');

  historyEl.innerHTML = '';

  if (!history.length) {
    const item = document.createElement('li');
    item.textContent = 'Moves will appear here.';
    historyEl.append(item);
    return;
  }

  for (let i = 0; i < history.length; i += 2) {
    const item = document.createElement('li');

    item.textContent =
      `${Math.floor(i / 2) + 1}. ${history[i]}` +
      (history[i + 1] ? `   ${history[i + 1]}` : '');

    historyEl.append(item);
  }
}

/* =========================
   PROMOTION + PLAYER MOVES
========================= */

function closePromotionChooser() {
  document.querySelector('.promotion-overlay')?.remove();
  promotionPending = null;
}

function showPromotionChooser(choices) {
  if (!choices.length) return;

  promotionPending = { choices };

  const overlay = document.createElement('div');
  overlay.className = 'promotion-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Choose a promotion piece');

  const card = document.createElement('div');
  card.className = 'promotion-card';

  const title = document.createElement('h2');
  title.textContent = 'Promote your pawn';
  card.append(title);

  const description = document.createElement('p');
  description.textContent = 'Choose the piece your pawn will become.';
  card.append(description);

  const options = document.createElement('div');
  options.className = 'promotion-options';

  const names = {
    q: 'Queen',
    r: 'Rook',
    b: 'Bishop',
    n: 'Knight',
  };

  for (const type of ['q', 'r', 'b', 'n']) {
    const move = choices.find((choice) => choice.promotion === type);
    if (!move) continue;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'promotion-choice';

    const piece = document.createElement('span');
    piece.className = `promotion-piece ${
      move.color === 'w' ? 'piece-white' : 'piece-black'
    }`;
    piece.textContent = symbols[move.color][type];

    const label = document.createElement('span');
    label.className = 'promotion-label';
    label.textContent = names[type];

    button.append(piece, label);
    button.addEventListener('click', () => {
      closePromotionChooser();
      completePlayerMove(move);
    });

    options.append(button);
  }

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'promotion-cancel';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', () => {
    closePromotionChooser();
    render();
  });

  card.append(options, cancel);
  overlay.append(card);

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      closePromotionChooser();
      render();
    }
  });

  document.body.append(overlay);
}

function completePlayerMove(chosenMove) {
  const slide = prepareSlide(chosenMove.from, chosenMove.to);

  try {
    const played = game.move(chosenMove.san);

    if (!played) {
      throw new Error('The chess engine rejected this move.');
    }

    lastMove = { from: played.from, to: played.to };
    captureSquare = null;

    if (played.captured) {
      captureSquare = played.to;

      if (played.flags?.includes('e')) {
        const capturedRank =
          Number(played.to[1]) + (played.color === 'w' ? -1 : 1);
        captureSquare = `${played.to[0]}${capturedRank}`;
      }
    }

    selected = null;
    legal = [];

    render();

    playSlide(slide, () => {
      if (mode === 'bot' && game.turn() === 'b' && !game.isGameOver()) {
        thinking = true;
        notify('Computer is thinking...');
        setTimeout(botMove, 180);
      }
    });
  } catch (error) {
    console.error('Move error:', error);

    if (slide) finishSlide(slide, false, false);

    selected = null;
    legal = [];
    render();
    notify('Move failed. Please select your piece again.');
  }
}

function squareClick(square) {
  if (thinking || activeSlide || promotionPending || game.isGameOver()) return;

  if (mode === 'bot' && game.turn() === 'b') return;

  const piece = game.get(square);

  if (selected && legal.some((move) => move.to === square)) {
    const choices = legal.filter((move) => move.to === square);

    if (choices.length > 1 && choices.some((move) => move.promotion)) {
      showPromotionChooser(choices);
      return;
    }

    const chosenMove = choices[0];
    if (!chosenMove) return;

    completePlayerMove(chosenMove);
    return;
  }

  if (piece && piece.color === game.turn()) {
    selected = square;
    legal = game.moves({ square, verbose: true });
  } else {
    selected = null;
    legal = [];
  }

  render();
}

/* =========================
   COMPUTER EVALUATION
========================= */

function evaluateBoard() {
  if (game.isCheckmate()) return game.turn() === 'w' ? -100000 : 100000;
  if (game.isDraw()) return 0;

  const values = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000,
  };

  return game
    .board()
    .flat()
    .reduce((score, piece) => {
      if (!piece) return score;

      return score + (piece.color === 'w' ? 1 : -1) * values[piece.type];
    }, 0);
}

/* =========================
   HARD BOT SEARCH
========================= */

function minimax(depth, alpha, beta, maximizingWhite) {
  if (depth === 0 || game.isGameOver()) {
    return evaluateBoard();
  }

  const moves = game.moves();

  if (maximizingWhite) {
    let best = -Infinity;

    for (const move of moves) {
      game.move(move);

      const score = minimax(depth - 1, alpha, beta, false);

      game.undo();

      best = Math.max(best, score);
      alpha = Math.max(alpha, best);

      if (beta <= alpha) break;
    }

    return best;
  }

  let best = Infinity;

  for (const move of moves) {
    game.move(move);

    const score = minimax(depth - 1, alpha, beta, true);

    game.undo();

    best = Math.min(best, score);
    beta = Math.min(beta, best);

    if (beta <= alpha) break;
  }

  return best;
}

/* =========================
   BOT MOVE
========================= */

function botMove() {
  if (game.isGameOver() || game.turn() !== 'b') {
    thinking = false;
    render();
    return;
  }

  thinking = true;

  let slide = null;

  try {
    const moves = game.moves();
    if (!moves.length) {
      thinking = false;
      render();
      return;
    }

    let chosen;

    if (level === 'easy') {
      chosen = moves[Math.floor(Math.random() * moves.length)];
    } else if (level === 'medium') {
      const captures = moves.filter((move) => move.includes('x'));
      const choices = captures.length ? captures : moves;
      chosen = choices[Math.floor(Math.random() * choices.length)];
    } else {
      let bestScore = Infinity;

      for (const move of moves) {
        game.move(move);
        const score = minimax(2, -Infinity, Infinity, true);
        game.undo();

        if (score < bestScore) {
          bestScore = score;
          chosen = move;
        }
      }
    }

    if (!chosen) {
      throw new Error('Computer could not choose a move.');
    }

    const chosenDetails = game
      .moves({ verbose: true })
      .find((move) => move.san === chosen);

    if (!chosenDetails) {
      throw new Error('Could not identify the computer move coordinates.');
    }

    slide = prepareSlide(chosenDetails.from, chosenDetails.to);

    const played = game.move(chosen);

    if (!played) {
      throw new Error('Computer move was rejected.');
    }

    lastMove = { from: played.from, to: played.to };
    captureSquare = played.captured ? played.to : null;

    if (played.captured && played.flags?.includes('e')) {
      const capturedRank =
        Number(played.to[1]) + (played.color === 'w' ? -1 : 1);
      captureSquare = `${played.to[0]}${capturedRank}`;
    }

    selected = null;
    legal = [];

    render();

    playSlide(slide, () => {
      thinking = false;
      render();
    });
  } catch (error) {
    console.error('Computer move error:', error);

    if (slide) finishSlide(slide, false, false);

    thinking = false;
    render();
    notify('Computer move failed. You can try again.');
  }
}

/* =========================
   GAME RESULT
========================= */

function showResult() {
  if (resultShown) return;

  resultShown = true;

  const overlay = document.createElement('div');
  overlay.className = 'result-overlay';

  let icon = '🤝';
  let heading = "It's a Draw!";
  let description = 'A well-played game by both sides.';

  if (game.isCheckmate()) {
    const winner = game.turn() === 'w' ? 'Black' : 'White';

    icon = '🏆';
    heading = `${winner} Wins!`;

    description =
      mode === 'bot' && winner === 'White'
        ? 'Congratulations! You defeated the computer!'
        : mode === 'bot'
        ? 'The computer won this game. Try again!'
        : `${winner} won by checkmate. Brilliant game!`;
  } else if (game.isStalemate()) {
    description = 'Stalemate! Neither side can make a legal move.';
  } else if (game.isThreefoldRepetition()) {
    description = 'The same position occurred three times.';
  } else if (game.isInsufficientMaterial()) {
    description = 'There is not enough material to checkmate.';
  }

  const card = document.createElement('div');
  card.className = 'result-card';

  const iconElement = document.createElement('span');
  iconElement.className = 'result-icon';
  iconElement.textContent = icon;

  const titleElement = document.createElement('h2');
  titleElement.textContent = heading;

  const descriptionElement = document.createElement('p');
  descriptionElement.textContent = description;

  const actions = document.createElement('div');
  actions.className = 'result-actions';
  actions.style.display = 'flex';
  actions.style.justifyContent = 'center';
  actions.style.gap = '12px';
  actions.style.flexWrap = 'wrap';
  actions.style.marginTop = '18px';

  const playAgain = document.createElement('button');
  playAgain.id = 'playAgainBtn';
  playAgain.textContent = 'Play Again';
  playAgain.addEventListener('click', () => {
    overlay.remove();
    resetGame();
  });

  const mainMenu = document.createElement('button');
  mainMenu.id = 'mainMenuBtn';
  mainMenu.textContent = 'Main Menu';
  mainMenu.className = 'main-menu-btn';
  mainMenu.style.background = '#292239';
  mainMenu.style.border = '1px solid #7354a6';
  mainMenu.addEventListener('click', goToMainMenu);

  actions.append(playAgain, mainMenu);
  card.append(iconElement, titleElement, descriptionElement, actions);

  overlay.append(card);
  document.body.append(overlay);
}

/* =========================
   GAME MENU + SETTINGS
========================= */

const gameMenu = document.getElementById('gameMenu');
const settingsModal = document.getElementById('settingsModal');

function goToMainMenu() {
  // Chess is opened from the OMNI GAMES homepage in a separate tab.
  // Return to that original tab and close this chess tab when possible.
  const homeTab = window.opener;

  if (homeTab && !homeTab.closed) {
    try {
      homeTab.focus();
      window.close();
      if (window.closed) return;
    } catch (error) {
      // If the browser blocks closing the tab, use the safe fallback below.
    }
  }

  // Fallback for a chess tab opened directly or when tab closing is blocked.
  window.location.href = new URL('index.html', window.location.href).href;
}

const fullscreenBtn = document.getElementById('fullscreenBtn');

function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenBtn.textContent = isFullscreen ? '⛶ Exit fullscreen' : '⛶ Fullscreen';
  fullscreenBtn.setAttribute(
    'aria-label',
    isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
  );
}

fullscreenBtn.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    message.textContent = 'Fullscreen is not available in this browser or tab.';
  }
});

document.addEventListener('fullscreenchange', updateFullscreenButton);
updateFullscreenButton();

document.getElementById('menuBtn').addEventListener('click', () => {
  gameMenu.hidden = false;
});

document.getElementById('closeMenuBtn').addEventListener('click', () => {
  gameMenu.hidden = true;
});

gameMenu.addEventListener('click', (event) => {
  if (event.target === gameMenu) gameMenu.hidden = true;
});

document.getElementById('menuRestartBtn').addEventListener('click', () => {
  gameMenu.hidden = true;
  if (mode === 'online') return;
  if (window.confirm('Restart this chess game?')) resetGame();
});

document.getElementById('menuSettingsBtn').addEventListener('click', () => {
  gameMenu.hidden = true;
  settingsModal.hidden = false;
});

document.getElementById('menuMainBtn').addEventListener('click', goToMainMenu);
document.getElementById('closeSettingsBtn').addEventListener('click', () => {
  settingsModal.hidden = true;
});

settingsModal.addEventListener('click', (event) => {
  if (event.target === settingsModal) settingsModal.hidden = true;
});

document.getElementById('animationsToggle').addEventListener('change', (event) => {
  animationsEnabled = event.target.checked;
});

document.getElementById('flipFromSettingsBtn').addEventListener('click', () => {
  if (mode === 'online') return;
  finishActiveSlide();
  flipped = !flipped;
  render();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    gameMenu.hidden = true;
    settingsModal.hidden = true;
    if (invite) invite.hidden = true;
  }
});

if (mode === 'online') {
  const board = document.getElementById('board');
  const onlineComingSoon = document.getElementById('onlineComingSoon');
  if (board) board.hidden = true;
  if (onlineComingSoon) onlineComingSoon.hidden = false;
  document.getElementById('undoBtn').disabled = true;
  document.getElementById('flipBtn').disabled = true;
  document.getElementById('newBtn').disabled = true;
  document.getElementById('menuRestartBtn').disabled = true;
  document.getElementById('flipFromSettingsBtn').disabled = true;
}

/* =========================
   RESET GAME
========================= */

function resetGame() {
  finishActiveSlide();
  closePromotionChooser();

  game.reset();

  selected = null;
  legal = [];
  lastMove = null;
  captureSquare = null;
  slidingDestination = null;
  thinking = false;
  resultShown = false;

  document.querySelector('.result-overlay')?.remove();

  render();
}

/* =========================
   BUTTONS
========================= */

document.getElementById('undoBtn').onclick = () => {
  if (thinking || promotionPending || !game.history().length) return;

  finishActiveSlide();
  closePromotionChooser();

  if (mode === 'bot') {
    if (game.turn() === 'w' && game.history().length >= 2) {
      game.undo();
      game.undo();
    } else {
      game.undo();
    }
  } else {
    game.undo();
  }

  selected = null;
  legal = [];
  lastMove = null;
  captureSquare = null;
  slidingDestination = null;
  resultShown = false;

  document.querySelector('.result-overlay')?.remove();

  render();
};

document.getElementById('flipBtn').onclick = () => {
  if (promotionPending) return;
  finishActiveSlide();
  flipped = !flipped;
  render();
};

document.getElementById('newBtn').onclick = resetGame;

/* =========================
   INVITE PANEL
========================= */

const invite = document.getElementById('inviteModal');

document.getElementById('inviteBtn')?.addEventListener('click', () => {
  if (invite) invite.hidden = false;
});

document.getElementById('closeInvite')?.addEventListener('click', () => {
  if (invite) invite.hidden = true;
});

invite.addEventListener('click', (event) => {
  if (event.target === invite) {
    if (invite) invite.hidden = true;
  }
});

document.querySelectorAll('[data-tab]').forEach((button) => {
  button.onclick = () => {
    document.querySelectorAll('[data-tab]').forEach((tab) => {
      tab.classList.toggle('active', tab === button);
    });

    const friendsPanel = document.getElementById('friendsPanel');
    const discoverPanel = document.getElementById('discoverPanel');
    if (friendsPanel) friendsPanel.hidden = button.dataset.tab !== 'friends';
    if (discoverPanel) discoverPanel.hidden = button.dataset.tab !== 'discover';
  };
});

/* =========================
   RANDOM MATCHMAKING
========================= */

document.getElementById('randomBtn').onclick = () => {
  notify(
    'Random matchmaking will be enabled after the multiplayer backend is connected.'
  );
};

/* =========================
   NOTIFICATIONS
========================= */

function notify(text) {
  const notice = document.getElementById('notice');

  if (!notice) return;

  notice.textContent = text;
  notice.hidden = false;

  setTimeout(() => {
    notice.hidden = true;
  }, 3500);
}

/* =========================
   START GAME
========================= */

render();
