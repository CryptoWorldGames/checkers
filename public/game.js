class CheckersGame {
  constructor() {
    this.board = null;
    this.currentPlayer = null;
    this.player1 = null;
    this.player2 = null;
    this.selectedPiece = null;
    this.validMoves = [];
  }

  initializeBoard() {
    const boardEl = document.getElementById('board');
    boardEl.innerHTML = '';

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const square = document.createElement('div');
        square.className = 'square';
        square.classList.add((r + c) % 2 === 0 ? 'light' : 'dark');
        square.dataset.row = r;
        square.dataset.col = c;

        if (this.board && this.board[r][c]) {
          const piece = this.board[r][c];
          const pieceEl = this.createPieceElement(r, c, piece);
          square.appendChild(pieceEl);
        }

        square.addEventListener('click', () => this.onSquareClick(r, c));
        boardEl.appendChild(square);
      }
    }
  }

  createPieceElement(r, c, piece) {
    const pieceEl = document.createElement('div');
    pieceEl.className = `piece ${piece.owner}`;
    if (piece.king) pieceEl.classList.add('king');
    return pieceEl;
  }

  onSquareClick(r, c) {
    if (!this.canPlayerMove()) return;

    if (this.selectedPiece) {
      if (this.selectedPiece[0] === r && this.selectedPiece[1] === c) {
        this.deselectPiece();
        return;
      }

      if (this.isValidMove(r, c)) {
        window.emitMove(this.selectedPiece, [r, c]);
        this.deselectPiece();
        return;
      }
    }

    if (this.board[r][c]) {
      this.selectPiece(r, c);
    }
  }

  selectPiece(r, c) {
    const currentPlayerSeat = this.getCurrentPlayerSeat();
    if (!currentPlayerSeat || this.board[r][c].owner !== currentPlayerSeat) return;

    this.deselectPiece();
    this.selectedPiece = [r, c];
    this.validMoves = this.getValidMoves(r, c);

    const square = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
    square.querySelector('.piece').classList.add('selected');

    this.validMoves.forEach(([tr, tc]) => {
      const targetSquare = document.querySelector(
        `[data-row="${tr}"][data-col="${tc}"]`
      );
      targetSquare.classList.add('valid-move');
    });
  }

  deselectPiece() {
    if (this.selectedPiece) {
      const [r, c] = this.selectedPiece;
      const square = document.querySelector(`[data-row="${r}"][data-col="${c}"]`);
      const piece = square.querySelector('.piece');
      if (piece) piece.classList.remove('selected');
    }

    this.validMoves.forEach(([tr, tc]) => {
      const targetSquare = document.querySelector(
        `[data-row="${tr}"][data-col="${tc}"]`
      );
      targetSquare.classList.remove('valid-move');
    });

    this.selectedPiece = null;
    this.validMoves = [];
  }

  getValidMoves(r, c) {
    const piece = this.board[r][c];
    if (!piece) return [];

    const moves = [];
    const directions = piece.king
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : piece.owner === 'p1'
      ? [[1, -1], [1, 1]]
      : [[-1, -1], [-1, 1]];

    for (const [dr, dc] of directions) {
      const nr = r + dr;
      const nc = c + dc;

      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !this.board[nr][nc]) {
        moves.push([nr, nc]);
      }

      const capR = r + dr * 2;
      const capC = c + dc * 2;
      if (
        capR >= 0 &&
        capR < 8 &&
        capC >= 0 &&
        capC < 8 &&
        !this.board[capR][capC]
      ) {
        const capturedPiece = this.board[nr][nc];
        if (capturedPiece && capturedPiece.owner !== piece.owner) {
          moves.push([capR, capC]);
        }
      }
    }

    return moves;
  }

  isValidMove(r, c) {
    return this.validMoves.some(([tr, tc]) => tr === r && tc === c);
  }

  canPlayerMove() {
    return this.currentPlayer !== null && this.isPlayerInGame();
  }

  isPlayerInGame() {
    return window.playerSeat !== null;
  }

  getCurrentPlayerSeat() {
    if (this.currentPlayer === 'p1') return 'p1';
    if (this.currentPlayer === 'p2') return 'p2';
    return null;
  }

  updateGameState(state) {
    this.board = state.board;
    this.currentPlayer = state.currentPlayer;
    this.player1 = state.player1;
    this.player2 = state.player2;

    this.initializeBoard();
    this.updatePlayerInfo();
  }

  updatePlayerInfo() {
    document.getElementById('player1-name').textContent = this.player1
      ? this.getPlayerNameById(this.player1)
      : 'Waiting...';
    document.getElementById('player2-name').textContent = this.player2
      ? this.getPlayerNameById(this.player2)
      : 'Waiting...';

    document.getElementById('player1-status').textContent =
      window.playerSeat === 'p1' ? '👤 You' : this.player1 ? 'Playing' : 'Empty';
    document.getElementById('player2-status').textContent =
      window.playerSeat === 'p2' ? '👤 You' : this.player2 ? 'Playing' : 'Empty';

    document.getElementById('player1-status').classList.toggle(
      'active',
      this.currentPlayer === 'p1'
    );
    document.getElementById('player2-status').classList.toggle(
      'active',
      this.currentPlayer === 'p2'
    );
  }

  getPlayerNameById(socketId) {
    const players = window.players || {};
    for (const player of Object.values(players)) {
      if (player.socketId === socketId) return player.name;
    }
    return 'Unknown';
  }
}
