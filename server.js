const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(express.static(path.join(__dirname, 'public')));

let players = {};
let gameState = {
  board: initializeBoard(),
  currentPlayer: null,
  player1: null,
  player2: null,
  inactivityTimer: null,
  inactivityTime: 0,
};
let chatMessages = [];

function initializeBoard() {
  const board = Array(8).fill(null).map(() => Array(8).fill(null));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = { owner: 'p1', king: false };
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) board[r][c] = { owner: 'p2', king: false };
    }
  }
  return board;
}

function resetGame() {
  gameState = {
    board: initializeBoard(),
    currentPlayer: 'p1',
    player1: gameState.player1,
    player2: gameState.player2,
    inactivityTimer: null,
    inactivityTime: 0,
  };
  clearInactivityTimer();
}

function clearInactivityTimer() {
  if (gameState.inactivityTimer) {
    clearInterval(gameState.inactivityTimer);
    gameState.inactivityTimer = null;
  }
}

function startInactivityTimer() {
  clearInactivityTimer();
  gameState.inactivityTime = 0;
  gameState.inactivityTimer = setInterval(() => {
    gameState.inactivityTime++;
    io.emit('inactivity-update', { inactivityTime: gameState.inactivityTime, maxTime: 120 });
    if (gameState.inactivityTime >= 120) {
      clearInactivityTimer();
      resetGame();
      io.emit('game-reset', { board: gameState.board, currentPlayer: gameState.currentPlayer });
    }
  }, 1000);
}

io.on('connection', (socket) => {
  const playerId = uuidv4().substring(0, 8);
  let playerName = `Player-${playerId}`;

  players[socket.id] = {
    id: playerId,
    name: playerName,
    socketId: socket.id,
  };

  console.log(`Player connected: ${playerName} (${socket.id})`);
  io.emit('players-updated', Object.values(players));
  io.emit('game-state', {
    board: gameState.board,
    player1: gameState.player1,
    player2: gameState.player2,
    currentPlayer: gameState.currentPlayer,
    chatMessages,
  });

  socket.on('join-game', (data) => {
    const player = players[socket.id];
    const playerSeat = data.seat; // 'p1' or 'p2'

    if (!gameState[playerSeat]) {
      gameState[playerSeat] = socket.id;
      player.seat = playerSeat;
      console.log(`${player.name} joined as ${playerSeat}`);

      if (gameState.player1 && gameState.player2 && !gameState.currentPlayer) {
        gameState.currentPlayer = 'p1';
        startInactivityTimer();
      }

      io.emit('players-updated', Object.values(players));
      io.emit('game-state', {
        board: gameState.board,
        player1: gameState.player1,
        player2: gameState.player2,
        currentPlayer: gameState.currentPlayer,
      });
    }
  });

  socket.on('move-piece', (data) => {
    const player = players[socket.id];
    if (!player || !player.seat) return;

    const playerSeat = player.seat;
    if (gameState.currentPlayer !== playerSeat) return;

    const { from, to } = data;
    const [fr, fc] = from;
    const [tr, tc] = to;

    if (isValidMove(gameState.board, fr, fc, tr, tc, playerSeat)) {
      const piece = gameState.board[fr][fc];
      gameState.board[tr][tc] = piece;
      gameState.board[fr][fc] = null;

      if (Math.abs(tr - fr) === 2) {
        const mr = (fr + tr) / 2;
        const mc = (fc + tc) / 2;
        gameState.board[mr][mc] = null;
      }

      if ((playerSeat === 'p1' && tr === 7) || (playerSeat === 'p2' && tr === 0)) {
        piece.king = true;
      }

      gameState.currentPlayer = playerSeat === 'p1' ? 'p2' : 'p1';
      gameState.inactivityTime = 0;

      io.emit('game-state', {
        board: gameState.board,
        player1: gameState.player1,
        player2: gameState.player2,
        currentPlayer: gameState.currentPlayer,
      });
    }
  });

  socket.on('send-message', (data) => {
    const player = players[socket.id];
    if (!player) return;

    const message = {
      playerName: player.name,
      playerId: player.id,
      text: data.text,
      timestamp: new Date().toISOString(),
    };

    chatMessages.push(message);
    if (chatMessages.length > 100) chatMessages.shift();

    io.emit('chat-message', message);
  });

  socket.on('update-name', (data) => {
    const player = players[socket.id];
    if (!player) return;

    player.name = data.name.substring(0, 30);
    console.log(`Player ${player.id} updated name to ${player.name}`);
    io.emit('players-updated', Object.values(players));
  });

  socket.on('disconnect', () => {
    const player = players[socket.id];
    if (!player) return;

    console.log(`Player disconnected: ${player.name}`);

    if (player.seat) {
      gameState[player.seat] = null;
      if (gameState.player1 || gameState.player2) {
        clearInactivityTimer();
      }
    }

    delete players[socket.id];
    io.emit('players-updated', Object.values(players));
    io.emit('game-state', {
      board: gameState.board,
      player1: gameState.player1,
      player2: gameState.player2,
      currentPlayer: gameState.currentPlayer,
    });
  });
});

function isValidMove(board, fr, fc, tr, tc, playerSeat) {
  if (tr < 0 || tr > 7 || tc < 0 || tc > 7) return false;
  if (board[tr][tc] !== null) return false;

  const piece = board[fr][fc];
  if (!piece || piece.owner !== playerSeat) return false;

  const rowDiff = tr - fr;
  const colDiff = Math.abs(tc - fc);

  if (colDiff === 1 && Math.abs(rowDiff) === 1) {
    if (piece.owner === 'p1' && rowDiff > 0) return true;
    if (piece.owner === 'p2' && rowDiff < 0) return true;
    if (piece.king) return true;
  }

  if (colDiff === 2 && Math.abs(rowDiff) === 2) {
    const mr = (fr + tr) / 2;
    const mc = (fc + tc) / 2;
    const capturedPiece = board[mr][mc];
    if (capturedPiece && capturedPiece.owner !== playerSeat) {
      if (piece.owner === 'p1' && rowDiff > 0) return true;
      if (piece.owner === 'p2' && rowDiff < 0) return true;
      if (piece.king) return true;
    }
  }

  return false;
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Shadow Checkers running on http://localhost:${PORT}`);
});
