const socket = io();
const game = new CheckersGame();

let playerSeat = null;
let myPlayerId = null;
let players = {};

window.playerSeat = playerSeat;
window.players = players;
window.emitMove = (from, to) => {
  socket.emit('move-piece', { from, to });
};

socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('players-updated', (updatedPlayers) => {
  players = {};
  updatedPlayers.forEach((p) => {
    players[p.socketId] = p;
  });
  window.players = players;

  if (myPlayerId) {
    const myPlayer = updatedPlayers.find((p) => p.id === myPlayerId);
    document.getElementById('player-id').textContent = myPlayer?.id || myPlayerId;
    document.getElementById('name-input').value = myPlayer?.name || '';
  }

  updatePlayersList();
  game.updatePlayerInfo();
});

socket.on('game-state', (state) => {
  game.updateGameState(state);
  updateGameUI();
});

socket.on('chat-message', (message) => {
  displayChatMessage(message);
});

socket.on('inactivity-update', (data) => {
  const timer = document.getElementById('inactivity-timer');
  const timeEl = document.getElementById('inactivity-time');

  if (game.player1 || game.player2) {
    timer.style.display = 'block';
    timeEl.textContent = data.inactivityTime;
  } else {
    timer.style.display = 'none';
  }
});

socket.on('game-reset', (state) => {
  game.updateGameState(state);
  updateGameUI();
  showStatus('Game reset due to inactivity!');
});

document.getElementById('join-p1-btn').addEventListener('click', () => {
  socket.emit('join-game', { seat: 'p1' });
});

document.getElementById('join-p2-btn').addEventListener('click', () => {
  socket.emit('join-game', { seat: 'p2' });
});

document.getElementById('leave-btn').addEventListener('click', () => {
  playerSeat = null;
  window.playerSeat = playerSeat;
  location.reload();
});

document.getElementById('send-btn').addEventListener('click', sendMessage);
document.getElementById('chat-input').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});

document.getElementById('name-input').addEventListener('input', (e) => {
  const newName = e.target.value.trim();
  if (newName) {
    socket.emit('update-name', { name: newName });
  }
});

function sendMessage() {
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text) return;

  socket.emit('send-message', { text });
  input.value = '';
}

function displayChatMessage(message) {
  const container = document.getElementById('chat-messages');
  const messageEl = document.createElement('div');
  messageEl.className = 'chat-message';

  const nameEl = document.createElement('div');
  nameEl.innerHTML = `<span class="message-name">${escapeHtml(
    message.playerName
  )}</span> <span class="message-id">#${message.playerId}</span>`;

  const textEl = document.createElement('div');
  textEl.className = 'message-text';
  textEl.textContent = message.text;

  messageEl.appendChild(nameEl);
  messageEl.appendChild(textEl);
  container.appendChild(messageEl);
  container.scrollTop = container.scrollHeight;
}

function updatePlayersList() {
  const list = document.getElementById('players-list');
  list.innerHTML = '';

  const onlinePlayers = Object.values(players);
  document.getElementById('player-count').textContent = `${onlinePlayers.length} online`;

  onlinePlayers.forEach((p) => {
    const itemEl = document.createElement('div');
    itemEl.className = 'player-item';
    if (p.id === myPlayerId) itemEl.classList.add('self');

    const nameEl = document.createElement('span');
    nameEl.textContent = p.name;

    const seatEl = document.createElement('span');
    if (p.seat) {
      const badgeEl = document.createElement('span');
      badgeEl.className = 'player-badge';
      badgeEl.textContent = `Playing ${p.seat}`;
      seatEl.appendChild(badgeEl);
    }

    itemEl.appendChild(nameEl);
    if (p.seat) itemEl.appendChild(seatEl);

    list.appendChild(itemEl);
  });
}

function updateGameUI() {
  if (game.player1) {
    playerSeat = 'p1';
  } else if (game.player2) {
    playerSeat = 'p2';
  } else {
    playerSeat = null;
  }
  window.playerSeat = playerSeat;

  const joinP1Btn = document.getElementById('join-p1-btn');
  const joinP2Btn = document.getElementById('join-p2-btn');
  const leaveBtn = document.getElementById('leave-btn');

  if (playerSeat) {
    joinP1Btn.disabled = true;
    joinP2Btn.disabled = true;
    leaveBtn.style.display = 'block';
  } else {
    joinP1Btn.disabled = game.player1 !== null;
    joinP2Btn.disabled = game.player2 !== null;
    leaveBtn.style.display = 'none';
  }
}

function showStatus(message) {
  const statusEl = document.getElementById('status-message');
  statusEl.textContent = message;
  setTimeout(() => {
    statusEl.textContent = '';
  }, 3000);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

socket.on('connect', () => {
  const randomId = Math.random().toString(36).substring(7);
  myPlayerId = randomId;
  document.getElementById('player-id').textContent = randomId;
});
