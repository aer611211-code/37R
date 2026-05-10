let peer;
let conn;
let mySymbol = ""; // "X" or "O"
let opponentSymbol = "";
let isMyTurn = false;
let gameActive = true;
let boardState = Array(9).fill(null);

const screens = {
    menu: document.getElementById('menu-screen'),
    waiting: document.getElementById('waiting-screen'),
    game: document.getElementById('game-screen'),
    result: document.getElementById('result-screen')
};

const board = document.getElementById('board');
const cells = document.querySelectorAll('.cell');
const statusMsg = document.getElementById('status-msg');
const displayCode = document.getElementById('display-code');

// Initialize Peer
function initPeer(id = null) {
    peer = new Peer(id, {
        debug: 2
    });

    peer.on('open', (id) => {
        console.log('My peer ID is: ' + id);
        if (!conn) {
            displayCode.innerText = id;
        }
    });

    peer.on('connection', (connection) => {
        if (conn) {
            connection.close();
            return;
        }
        conn = connection;
        setupConnection();
        // As host, I am X and it's my turn
        mySymbol = "X";
        opponentSymbol = "O";
        isMyTurn = true;
        startGame();
    });

    peer.on('error', (err) => {
        console.error(err);
        alert('Fehler: ' + err.type);
        showScreen('menu');
    });
}

function showScreen(screenId) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenId].classList.add('active');
}

// Actions
document.getElementById('btn-create').addEventListener('click', () => {
    const randomCode = Math.floor(100000 + Math.random() * 900000).toString();
    initPeer(randomCode);
    showScreen('waiting');
});

document.getElementById('btn-join').addEventListener('click', () => {
    const code = document.getElementById('join-code').value.trim();
    if (!code) return;

    initPeer();
    peer.on('open', () => {
        conn = peer.connect(code);
        setupConnection();
        // As joiner, I am O and it's not my turn
        mySymbol = "O";
        opponentSymbol = "X";
        isMyTurn = false;
        startGame();
    });
});

document.getElementById('btn-copy').addEventListener('click', () => {
    navigator.clipboard.writeText(displayCode.innerText);
    const originalText = document.getElementById('btn-copy').innerText;
    document.getElementById('btn-copy').innerText = "Kopiert!";
    setTimeout(() => {
        document.getElementById('btn-copy').innerText = originalText;
    }, 2000);
});

document.getElementById('btn-cancel').addEventListener('click', () => {
    if (peer) peer.destroy();
    showScreen('menu');
});

document.getElementById('btn-quit').addEventListener('click', () => {
    location.reload();
});

document.getElementById('btn-menu').addEventListener('click', () => {
    location.reload();
});

document.getElementById('btn-rematch').addEventListener('click', () => {
    sendData({ type: 'rematch-request' });
    statusMsg.innerText = "Anfrage gesendet...";
});

// Connection Logic
function setupConnection() {
    conn.on('open', () => {
        console.log("Connected to: " + conn.peer);
    });

    conn.on('data', (data) => {
        handleIncomingData(data);
    });

    conn.on('close', () => {
        alert("Gegner hat das Spiel verlassen.");
        location.reload();
    });
}

function sendData(data) {
    if (conn && conn.open) {
        conn.send(data);
    }
}

function handleIncomingData(data) {
    switch (data.type) {
        case 'move':
            makeMove(data.index, opponentSymbol, false);
            break;
        case 'rematch-request':
            if (confirm("Gegner möchte noch einmal spielen. Akzeptieren?")) {
                sendData({ type: 'rematch-accept' });
                resetGame();
            }
            break;
        case 'rematch-accept':
            resetGame();
            break;
    }
}

// Game Logic
function startGame() {
    showScreen('game');
    updateTurnUI();
    
    // Update player names
    document.querySelector('#p1-info .name').innerText = (mySymbol === 'X') ? "Du (X)" : "Gegner (X)";
    document.querySelector('#p2-info .name').innerText = (mySymbol === 'O') ? "Du (O)" : "Gegner (O)";
    
    // Set active states
    document.getElementById('p1-info').className = `player-info player-x ${mySymbol === 'X' ? (isMyTurn ? 'active' : '') : (!isMyTurn ? 'active' : '')}`;
    document.getElementById('p2-info').className = `player-info player-o ${mySymbol === 'O' ? (isMyTurn ? 'active' : '') : (!isMyTurn ? 'active' : '')}`;
}

function updateTurnUI() {
    if (!gameActive) return;
    
    if (isMyTurn) {
        statusMsg.innerText = "Du bist dran!";
        statusMsg.style.color = "var(--accent-primary)";
    } else {
        statusMsg.innerText = "Gegner zieht...";
        statusMsg.style.color = "white";
        statusMsg.style.opacity = "0.5";
    }

    // Toggle active class on player info
    const p1 = document.getElementById('p1-info');
    const p2 = document.getElementById('p2-info');
    
    if ((mySymbol === 'X' && isMyTurn) || (mySymbol === 'O' && !isMyTurn)) {
        p1.classList.add('active');
        p2.classList.remove('active');
    } else {
        p1.classList.remove('active');
        p2.classList.add('active');
    }
}

cells.forEach(cell => {
    cell.addEventListener('click', () => {
        const index = cell.getAttribute('data-index');
        if (isMyTurn && gameActive && !boardState[index]) {
            makeMove(index, mySymbol, true);
        }
    });
});

function makeMove(index, symbol, isLocal) {
    boardState[index] = symbol;
    const cell = cells[index];
    cell.innerText = symbol;
    cell.classList.add('filled');
    cell.classList.add(symbol === 'X' ? 'x-mark' : 'o-mark');

    if (isLocal) {
        sendData({ type: 'move', index: index });
        isMyTurn = false;
    } else {
        isMyTurn = true;
    }

    checkWinner();
    if (gameActive) updateTurnUI();
}

function checkWinner() {
    const winPatterns = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // Cols
        [0, 4, 8], [2, 4, 6]             // Diagonals
    ];

    for (let pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (boardState[a] && boardState[a] === boardState[b] && boardState[a] === boardState[c]) {
            endGame(boardState[a]);
            return;
        }
    }

    if (!boardState.includes(null)) {
        endGame('Draw');
    }
}

function endGame(winner) {
    gameActive = false;
    setTimeout(() => {
        showScreen('result');
        const title = document.getElementById('result-title');
        const symbolDisplay = document.getElementById('result-symbol');
        
        symbolDisplay.className = `result-symbol ${winner}`;
        symbolDisplay.innerText = winner === 'Draw' ? '=' : winner;

        if (winner === 'Draw') {
            title.innerText = "Unentschieden!";
        } else if (winner === mySymbol) {
            title.innerText = "Du hast gewonnen!";
        } else {
            title.innerText = "Gegner hat gewonnen!";
        }
    }, 600);
}

function resetGame() {
    boardState = Array(9).fill(null);
    gameActive = true;
    cells.forEach(cell => {
        cell.innerText = "";
        cell.className = "cell";
    });
    
    // Whoever was O is still O, but X starts.
    // Logic: If I am X, it's my turn.
    isMyTurn = (mySymbol === 'X');
    
    screens.result.classList.remove('active');
    updateTurnUI();
}
