import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Dice5,
  DoorOpen,
  Gamepad2,
  Link2,
  LoaderCircle,
  Plus,
  Shield,
  Users,
} from "lucide-react";
import {
  HOME,
  HOME_COLORS,
  SAFE_CELLS,
  START,
  TRACK,
  YARDS,
} from "../../server/config/board.js";

const socket = io({ autoConnect: false });
const colorNames = {
  red: "Coral",
  blue: "Blue",
  yellow: "Gold",
  green: "Green",
};
const STACK_OFFSETS = [
  [0, 0],
  ...Array.from({ length: 15 }, (_, index) => [
    ((index % 4) - 1.5) * 0.24,
    (Math.floor(index / 4) - 1.5) * 0.24,
  ]),
];
function App() {
  const [room, setRoom] = useState(null),
    [mode, setMode] = useState("home"),
    [nickname, setNickname] = useState(""),
    [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [connected, setConnected] = useState(false),
    [token, setToken] = useState(localStorage.getItem("ludo-token")),
    [rolling, setRolling] = useState(false),
    [diceResult, setDiceResult] = useState(null),
    [pendingMove, setPendingMove] = useState(false),
    [selectedToken, setSelectedToken] = useState(null),
    [copied, setCopied] = useState(false);
  const diceTimer = useRef(null);
  useEffect(() => {
    socket.connect();
    const onConnect = () => {
      setConnected(true);
      if (token) socket.emit("session:reconnect", { token });
    };
    const onDisconnect = () => setConnected(false);
    const onRoom = (r) => {
      setRoom(r);
      setMode(r.status === "game" ? "game" : "lobby");
      setPendingMove(false);
      setSelectedToken(null);
    };
    const onReady = (x) => {
      if (x.reconnectToken) {
        localStorage.setItem("ludo-token", x.reconnectToken);
        setToken(x.reconnectToken);
      }
    };
    const onErr = (x) => {
      setError(x.message);
      setRolling(false);
      setPendingMove(false);
      setSelectedToken(null);
      clearTimeout(diceTimer.current);
    };
    const onDice = (result) => {
      clearTimeout(diceTimer.current);
      setRolling(true);
      diceTimer.current = setTimeout(() => {
        setRolling(false);
        setDiceResult(result);
        diceTimer.current = result.noMoves
          ? setTimeout(() => setDiceResult(null), 1850)
          : null;
      }, 320);
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room:update", onRoom);
    socket.on("game:update", onRoom);
    socket.on("game:started", onRoom);
    socket.on("session:ready", onReady);
    socket.on("action:error", onErr);
    socket.on("dice:result", onDice);
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("room:update", onRoom);
      socket.off("game:update", onRoom);
      socket.off("game:started", onRoom);
      socket.off("session:ready", onReady);
      socket.off("action:error", onErr);
      socket.off("dice:result", onDice);
      clearTimeout(diceTimer.current);
      socket.disconnect();
    };
  }, []);
  useEffect(() => {
    if (room?.status === "game" && room.game?.winner) {
      setMode("game");
    }
  }, [room]);
  const doCreate = () => {
    setError("");
    if (!nickname.trim()) return setError("Add a nickname to continue.");
    socket.emit("room:create", { nickname });
  };
  const doJoin = () => {
    setError("");
    if (!nickname.trim()) return setError("Add a nickname to continue.");
    if (!code.trim()) return setError("Enter the room code.");
    socket.emit("room:join", { nickname, code });
  };
  const leave = () => {
    socket.emit("room:leave");
    localStorage.removeItem("ludo-token");
    setToken(null);
    setRoom(null);
    setMode("home");
    setError("");
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(`Room code: ${room.code}`);
    }
  };
  if (!room)
    return (
      <main className="shell">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">
              <Gamepad2 size={19} />
            </span>
            <span>
              Ludo <b>With Friends</b>
            </span>
          </div>
          <span className={`connection ${connected ? "online" : ""}`}>
            <i />
            {connected ? "Connected" : "Connecting…"}
          </span>
        </header>
        {mode === "home" ? (
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="sparkle">✦</span> CLASSIC GAME, BETTER TOGETHER
              </div>
              <h1>
                Good games.
                <br />
                <em>Great company.</em>
              </h1>
              <p className="intro">
                Bring your favorite people around the board. Create a private
                room, share a code, and let the good times roll.
              </p>
              <div className="hero-actions">
                <button
                  className="button primary"
                  onClick={() => {
                    setMode("create");
                    setError("");
                  }}
                >
                  <Plus size={19} /> Create a room
                </button>
                <button
                  className="button secondary"
                  onClick={() => {
                    setMode("join");
                    setError("");
                  }}
                >
                  <Link2 size={18} /> Join a room
                </button>
              </div>
              <div className="trust">
                <span>
                  <Shield size={15} /> No sign-up needed
                </span>
                <span>
                  <Users size={15} /> 2–4 players
                </span>
              </div>
            </div>
            <div className="hero-art">
              <MiniBoard />
              <div className="float-note note-top">
                <span className="note-dot" /> Your turn, Jamie!
              </div>
              <div className="float-note note-bottom">
                🎲 <b>Six!</b> Roll again
              </div>
            </div>
            <div className="how-card">
              <div className="how-title">How to play together</div>
              <div className="steps">
                <div>
                  <b>01</b>
                  <span>Create a room</span>
                </div>
                <i />
                <div>
                  <b>02</b>
                  <span>Share your code</span>
                </div>
                <i />
                <div>
                  <b>03</b>
                  <span>Roll and race home</span>
                </div>
              </div>
            </div>
            <Rules />
          </section>
        ) : (
          <section className="form-wrap">
            <button
              className="back"
              onClick={() => {
                setMode("home");
                setError("");
              }}
            >
              <ArrowLeft size={17} /> Back
            </button>
            <div className="form-card">
              <span className="form-icon">
                {mode === "create" ? <Plus /> : <Link2 />}
              </span>
              <p className="eyebrow">
                {mode === "create" ? "START A GAME" : "JOIN YOUR FRIENDS"}
              </p>
              <h2>{mode === "create" ? "Create a room" : "Join a room"}</h2>
              <p className="form-sub">
                {mode === "create"
                  ? "Your private room will be ready in a moment."
                  : "Enter the room code your friend shared with you."}
              </p>
              <label>
                Your nickname
                <input
                  value={nickname}
                  maxLength={18}
                  placeholder="e.g. Jamie"
                  onChange={(e) => setNickname(e.target.value)}
                  autoFocus
                />
              </label>
              {mode === "join" && (
                <label>
                  Room code
                  <input
                    className="code-input"
                    value={code}
                    maxLength={5}
                    placeholder="ABCDE"
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                  />
                </label>
              )}
              {error && <div className="error">{error}</div>}
              <button
                className="button primary form-submit"
                onClick={mode === "create" ? doCreate : doJoin}
                disabled={!connected}
              >
                {mode === "create" ? "Create private room" : "Join room"}
                <span>→</span>
              </button>
              <p className="privacy">
                <Shield size={14} /> No account, downloads, or payment required.
              </p>
            </div>
          </section>
        )}
        <footer>
          Made for game nights <span>·</span> Classic rules, good company
        </footer>
      </main>
    );
  const game = room.game,
    me = room.players.find((p) => p.id === socket.id),
    current = game?.turn === room.players.findIndex((p) => p.id === socket.id),
    playerOnTurn = room.players[game?.turn || 0];
  return (
    <main
      className={`shell ${
        mode === "game" ? "game-shell" : mode === "lobby" ? "lobby-shell" : ""
      }`}
    >
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Gamepad2 size={19} />
          </span>
          <span>
            Ludo <b>With Friends</b>
          </span>
        </div>
        <div className="room-top">
          <span className={`connection ${connected ? "online" : ""}`}>
            <i />
            {connected ? "Connected" : "Reconnecting…"}
          </span>
          <button className="button small secondary" onClick={leave}>
            <DoorOpen size={16} /> Leave
          </button>
        </div>
      </header>
      {mode === "lobby" ? (
        <section className="lobby">
          <div className="lobby-heading">
            <div>
              <p className="eyebrow">YOUR PRIVATE GAME</p>
              <h1>
                Room <span className="room-code">{room.code}</span>
              </h1>
              <p className="intro small-intro">
                {room.players.length < 2
                  ? "Waiting for one more player to join…"
                  : "Everyone’s here. Ready when you are."}
              </p>
            </div>
            <button className="button secondary" onClick={share}>
              {copied ? <Check size={17} /> : <Copy size={17} />}{" "}
              {copied ? "Copied" : "Copy invite code"}
            </button>
          </div>
          <div className="lobby-layout">
            <div className="player-list">
              <div className="section-head">
                <span>Players</span>
                <span className="count">{room.players.length} / 4</span>
              </div>
              {room.players.map((p) => (
                <PlayerCard key={p.id} player={p} you={p.id === socket.id} />
              ))}
              {Array.from({ length: 4 - room.players.length }, (_, i) => (
                <div className="empty-player" key={i}>
                  <span>＋</span>
                  <div>
                    <b>Open seat</b>
                    <small>Invite a friend to join</small>
                  </div>
                </div>
              ))}
            </div>
            <aside className="start-card">
              <div className="start-icon">
                <Crown />
              </div>
              <h3>
                {room.players.length < 2
                  ? "Waiting for players"
                  : "Ready to play?"}
              </h3>
              <p>
                {room.players.length < 2
                  ? "Share your room code with a friend. You need at least two players to start."
                  : "The host can start the game when everyone is ready."}
              </p>
              {me?.host ? (
                <button
                  className="button primary start-button"
                  disabled={room.players.length < 2}
                  onClick={() => {
                    setError("");
                    socket.emit("game:start");
                  }}
                >
                  <Dice5 size={18} /> Start game <span>→</span>
                </button>
              ) : (
                <div className="host-wait">
                  <span className="pulse" />
                  Waiting for{" "}
                  {room.players.find((p) => p.host)?.nickname || "the host"} to
                  start
                </div>
              )}
              <div className="start-foot">
                <Shield size={14} /> Private room · Up to 4 players
              </div>
              {error && <div className="error">{error}</div>}
            </aside>
          </div>
        </section>
      ) : (
        <Game
          room={room}
          me={me}
          current={current}
          playerOnTurn={playerOnTurn}
          rolling={rolling}
          setRolling={setRolling}
          diceResult={diceResult}
          pendingMove={pendingMove}
          selectedToken={selectedToken}
          setSelectedToken={setSelectedToken}
          setPendingMove={setPendingMove}
          error={error}
          setError={setError}
        />
      )}
      <footer>
        Made for game nights <span>·</span> Room code <b>{room.code}</b>
      </footer>
    </main>
  );
}

function PlayerCard({ player, you }) {
  return (
    <div className={`player-card ${you ? "is-you" : ""}`}>
      <span
        className="player-avatar"
        style={{ "--player": HOME_COLORS[player.color] }}
      >
        {player.nickname.slice(0, 1).toUpperCase()}
      </span>
      <div className="player-info">
        <b>
          {player.nickname} {you && <small className="you-tag">YOU</small>}
        </b>
        <small>
          {player.host ? "Room host" : `${colorNames[player.color]} player`}
        </small>
      </div>
      <span className={`player-status ${player.connected ? "" : "offline"}`}>
        <i />
        {player.connected ? "Ready" : "Reconnecting"}
      </span>
    </div>
  );
}

function Game({
  room,
  me,
  current,
  playerOnTurn,
  rolling,
  setRolling,
  diceResult,
  pendingMove,
  setPendingMove,
  selectedToken,
  setSelectedToken,
  error,
  setError,
}) {
  const game = room.game;
  const canRoll = current && !game.winner && game.dice === null;
  const rollDice = () => {
    setError("");
    setRolling(true);
    socket.emit("dice:roll");
  };
  return (
    <section className="game-layout">
      <div className="game-head">
        <div>
          <p className="eyebrow">ROOM {room.code}</p>
          <h1>{game.winner ? "Game over" : game.message}</h1>
          <p className="intro small-intro">
            {game.winner
              ? "What a game — play another round whenever you like."
              : current
                ? "Your move. Roll the dice to see what fate has in store."
                : `Waiting for ${playerOnTurn?.nickname || "the next player"} to play.`}
          </p>
        </div>
        <div
          className="turn-badge"
          style={{ "--player": HOME_COLORS[playerOnTurn?.color] }}
        >
          <i />
          {game.winner
            ? "Winner"
            : `${playerOnTurn?.nickname || "Player"}’s turn`}
        </div>
      </div>
      <div className="game-content">
        <div className="board-wrap">
          <Board
            room={room}
            pendingMove={pendingMove}
            rolling={rolling}
            selectedToken={selectedToken}
            onMove={(idx) => {
              if (pendingMove) return;
              setError("");
              setSelectedToken(idx);
              setPendingMove(true);
              socket.emit("token:move", { token: idx });
            }}
          />
          <div
            className={`dice-result ${diceResult ? `color-${diceResult.color} ${diceResult.noMoves ? "no-moves" : ""}` : "empty"}`}
            style={{ "--player-color": HOME_COLORS[diceResult?.color || playerOnTurn?.color] }}
            aria-live="polite"
            aria-label={diceResult ? `Current player ${diceResult.color}. You rolled ${diceResult.value}${diceResult.noMoves ? ". No valid moves" : ""}` : "Dice result will appear here"}
          >
            {diceResult ? (
              <>
                <div className="result-player">CURRENT PLAYER <b>{diceResult.color.toUpperCase()}</b></div>
                <strong className="result-number">{diceResult.value}</strong>
                <div className="result-caption">
                  <b>{diceResult.nickname} rolled {diceResult.value}</b>
                  {diceResult.noMoves && <span>No valid moves</span>}
                </div>
              </>
            ) : (
              <span className="result-placeholder">Dice result</span>
            )}
          </div>
        </div>
        <aside className="game-sidebar">
          <div className="turn-card">
            <span className="section-label">
              {current ? "YOUR TURN" : "CURRENT TURN"}
            </span>
            <div className="active-player">
              <span
                className="player-avatar large"
                style={{ "--player": HOME_COLORS[playerOnTurn?.color] }}
              >
                {playerOnTurn?.nickname?.slice(0, 1) || "?"}
              </span>
              <div>
                <b>{playerOnTurn?.nickname || "Player"}</b>
                <small>{playerOnTurn?.color || "—"} player</small>
              </div>
            </div>
            <p className="turn-message">{game.message}</p>
            <button
              className={`dice-button color-${playerOnTurn?.color} ${canRoll ? "ready" : ""} ${rolling ? "rolling" : ""}`}
              style={{ "--player-color": HOME_COLORS[playerOnTurn?.color] }}
              disabled={!canRoll || rolling || pendingMove}
              onClick={rollDice}
            >
              <span className={`die-face ${rolling ? "spinning" : ""}`}>{rolling ? <Dice5 size={42} /> : game.dice !== null ? game.dice : <Dice5 size={42} />}</span>
              <span>
                {rolling
                  ? "Rolling…"
                  : game.dice !== null
                    ? "Choose a token"
                    : canRoll
                      ? "Roll dice"
                      : "Waiting…"}
              </span>
            </button>
            {error && <div className="error">{error}</div>}
            <p className="dice-hint">
              {game.dice !== null && current
                ? game.legal.length
                  ? `${game.legal.length} legal move${game.legal.length === 1 ? "" : "s"} — tap a highlighted token`
                  : game.dice === 6
                    ? "No token can move — roll again"
                    : "No legal moves. Turn passes automatically."
                : "A six gets a token out of base."}
            </p>
          </div>
          <div className="score-card">
            <div className="section-head">
              <span>Players</span>
              <span className="count">{room.players.length} in game</span>
            </div>
            {room.players.map((p) => (
              <div
                className={`score-row ${p.color === playerOnTurn?.color ? "active" : ""}`}
                key={p.id}
              >
                <span
                  className="score-dot"
                  style={{ "--player": HOME_COLORS[p.color] }}
                />
                <span>
                  {p.nickname}
                  {p.id === me?.id ? " (you)" : ""}
                </span>
                <b>
                  {
                    (game.tokens?.[p.color] || []).filter((t) => t === 57)
                      .length
                  }
                  /4 <small>home</small>
                </b>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

function Board({ room, onMove, pendingMove, rolling, selectedToken }) {
  const game = room.game;
  const current = room.players[game.turn];
  const legal = new Set(game.legal || []);
  const me = room.players.find((p) => p.id === socket.id);
  const tokens = [];
  for (const p of room.players)
    (game.tokens?.[p.color] || []).forEach((pos, i) => {
      let cell;
      if (pos === -1) cell = YARDS[p.color][i];
      else if (pos === 57) cell = HOME[p.color][5];
      else if (pos >= 52) cell = HOME[p.color][pos - 52];
      else cell = TRACK[(START[p.color] + pos) % 52];
      tokens.push({
        color: p.color,
        index: i,
        pos,
        cell,
        selectable: !pendingMove && !rolling && p.id === me?.id && p.id === current?.id && legal.has(i),
        selected: pendingMove && p.id === me?.id && i === selectedToken,
      });
    });
  const occupied = new Map();
  for (const token of tokens) {
    const key = token.cell.join(",");
    const group = occupied.get(key) || [];
    group.push(token);
    occupied.set(key, group);
  }
  for (const group of occupied.values()) {
    group.forEach((token, index) => {
      token.offset = STACK_OFFSETS[index] || [0, 0];
      token.stacked = group.length > 1;
    });
  }
  const cells = useMemo(
    () =>
      Array.from({ length: 225 }, (_, n) => {
        const r = Math.floor(n / 15),
          c = n % 15;
        let cls = "cell";
        let bg = "";
        if (r < 6 && c < 6) {
          cls += " home-zone red-zone";
        } else if (r < 6 && c > 8) {
          cls += " home-zone blue-zone";
        } else if (r > 8 && c > 8) {
          cls += " home-zone yellow-zone";
        } else if (r > 8 && c < 6) {
          cls += " home-zone green-zone";
        }
        const track = TRACK.findIndex((x) => x[0] === r && x[1] === c);
        if (track >= 0) {
          cls += " track-cell";
          if (SAFE_CELLS.has(track)) cls += " safe-cell";
          const color = Object.keys(START).find((k) => START[k] === track);
          if (color) cls += ` start-${color}`;
        }
        for (const color of Object.keys(HOME)) {
          if (HOME[color].some((x) => x[0] === r && x[1] === c)) {
            cls += ` home-path path-${color}`;
          }
        }
        if ((r === 7 && c >= 6 && c <= 8) || (c === 7 && r >= 6 && r <= 8))
          cls += " center-cell";
        if (r === 7 && c === 7) cls += " finish-center";
        const yard = Object.entries(YARDS).flatMap(([color, spots]) => spots.map((spot, index) => ({ color, index, spot }))).find(item => item.spot[0] === r && item.spot[1] === c);
        return (
          <div
            key={n}
            className={cls}
            style={{ gridRow: r + 1, gridColumn: c + 1, ...(bg ? { background: bg } : {}) }}
          >
            {yard && <span className="yard-ring" style={{ "--player": HOME_COLORS[yard.color] }} />}
            {r === 7 && c === 7 && <span className="center-star">✦</span>}
          </div>
        );
      }),
    [],
  );
  return (
    <div className="board" role="group" aria-label="Ludo board. Select one of your highlighted tokens to move.">
      <div className="board-grid">
        {cells}
        {tokens.map((t) => (
          <button
            key={`${t.color}-${t.index}`}
            aria-label={`${colorNames[t.color]} token ${t.index + 1}${t.selectable ? ", available to move" : ""}`}
            disabled={!t.selectable}
            onClick={() => onMove(t.index)}
            className={`token ${t.color} ${t.stacked ? "stacked" : ""} ${t.selectable ? "selectable" : ""} ${t.selected ? "selected" : ""}`}
            style={{
              left: `${((t.cell[1] + 0.5 + t.offset[0]) / 15) * 100}%`,
              top: `${((t.cell[0] + 0.5 + t.offset[1]) / 15) * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
            title={t.selectable ? `Move ${colorNames[t.color]} token ${t.index + 1}` : `${colorNames[t.color]} token ${t.index + 1}`}
          >
            {t.index + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

function MiniBoard() {
  return (
    <div className="mini-board">
      <div className="mini-house mini-red">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="mini-lane mini-lane-v" />
      <div className="mini-house mini-blue">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="mini-lane mini-lane-h" />
      <div className="mini-center">✦</div>
      <div className="mini-house mini-green">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="mini-lane mini-lane-h bottom" />
      <div className="mini-house mini-yellow">
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
function Rules() {
  return (
    <details className="rules">
      <summary>
        Quick rules <span>+</span>
      </summary>
      <div className="rule-grid">
        <p>Roll a six to bring a token onto the board.</p>
        <p>Land on a rival to send them back to base.</p>
        <p>Safe squares protect your tokens from capture.</p>
        <p>Bring all four tokens home to win.</p>
      </div>
    </details>
  );
}
export default App;
