let socket = null;
let lastPayloadString = '';

function detectTimeMode(timeString) {
  if (!timeString) return 'Live Match';
  const parts = timeString.split(':');
  if (parts.length < 2) return 'Live Match';

  const minutes = parseInt(parts[0], 10);
  if (minutes < 3) return 'Bullet';
  if (minutes < 10) return 'Blitz';
  return 'Rapid';
}

function extractPlayerDetails(container, fallbackName) {
  let username = fallbackName;
  let rating = '';
  let avatar = '';

  if (container) {
    const nameEl =
      container.querySelector('[data-test-element="user-tagline-username"]') ||
      container.querySelector('.user-username-component');

    const ratingEl =
      container.querySelector('[class*="cc-user-rating"]') ||
      container.querySelector('[data-test-element="user-tagline-rating"]');

    const avatarEl = container.querySelector('.cc-avatar-img');

    if (nameEl) username = nameEl.innerText.trim();
    if (ratingEl) {
      // Strip parentheses so "(1450)" becomes "1450" for server.js
      rating = ratingEl.innerText.replace(/[()]/g, '').trim();
    }
    if (avatarEl && avatarEl.src) avatar = avatarEl.src;
  }

  return { username, rating, avatar };
}

function scrapeGameData() {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;

  const board = document.querySelector('wc-chess-board');
  if (!board) return;

  const gameOverModal = document.querySelector('.game-over-modal-shell-container');
  let isGameOver = false;
  let gameResult = '';

  if (gameOverModal) {
    isGameOver = true;
    const titleEl = gameOverModal.querySelector('.game-over-modal-title-component');
    const subtitleEl = gameOverModal.querySelector('.game-over-modal-subtitle-component');

    const title = titleEl ? titleEl.innerText.trim() : '';
    const subtitle = subtitleEl ? subtitleEl.innerText.trim() : '';
    gameResult = subtitle ? `${title} (${subtitle})` : title;
  }

  const topPlayer =
    document.querySelector('.board-layout-top') ||
    document.querySelector('#board-layout-player-top');

  const bottomPlayer =
    document.querySelector('.board-layout-bottom') ||
    document.querySelector('#board-layout-player-bottom');

  const opponentInfo = extractPlayerDetails(topPlayer, 'Opponent');
  const myInfo = extractPlayerDetails(bottomPlayer, '');

  const isBlack = board.classList.contains('flipped');
  const myColor = isBlack ? 'Black' : 'White';

  const myClock = document.querySelector('.clock-bottom');
  let myTime = '';
  let isMyTurn = false;

  if (myClock) {
    const timeEl = myClock.querySelector('.clock-time-monospace');
    if (timeEl) myTime = timeEl.innerText.trim();
    isMyTurn = myClock.classList.contains('clock-player-turn');
  }

  const opponentClock = document.querySelector('.clock-top');
  let opponentTime = '';

  if (opponentClock) {
    const timeEl = opponentClock.querySelector('.clock-time-monospace');
    if (timeEl) opponentTime = timeEl.innerText.trim();
  }

  const isBot = window.location.pathname.includes('/computer');
  const mode = isBot ? 'vs Computer' : detectTimeMode(myTime);

  const payload = {
    isGameOver,
    gameResult,
    isBot,
    mode,
    myUsername: myInfo.username,
    myRating: myInfo.rating,
    opponent: opponentInfo.username,
    opponentRating: opponentInfo.rating,
    opponentAvatar: opponentInfo.avatar,
    color: myColor,
    myTime,
    opponentTime,
    isMyTurn,
    gameUrl: window.location.href,
  };

  const currentPayloadString = JSON.stringify(payload);
  if (currentPayloadString !== lastPayloadString) {
    lastPayloadString = currentPayloadString;
    socket.send(currentPayloadString);
  }
}

function connect() {
  socket = new WebSocket('ws://localhost:3020');

  socket.onopen = () => {
    lastPayloadString = '';
  };

  socket.onclose = () => {
    setTimeout(connect, 3000);
  };

  socket.onerror = () => {
    socket.close();
  };
}

connect();
setInterval(scrapeGameData, 1000);
