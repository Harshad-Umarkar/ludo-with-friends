import express from "express";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Server } from "socket.io";
import cors from "cors";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createRoom,
  joinRoom,
  reconnect,
  startGame,
  leaveRoom,
  setPlayerColor,
  rooms,
  getPublicRoom,
} from "./rooms/manager.js";
import { roll, move, resolveNoMove } from "./game/engine.js";
import { QUICK_MESSAGES } from "./config/board.js";
// const app = express();
// app.use(cors());

const app = express();

app.get("/health", (_, res) => res.json({ ok: true, rooms: rooms.size }));
const dist = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../dist",
);
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res, next) =>
    req.path.startsWith("/socket.io")
      ? next()
      : res.sendFile(path.join(dist, "index.html")),
  );
}
const http = createServer(app);
// const io = new Server(http, {
//   cors: { origin: true, credentials: true },
//   maxHttpBufferSize: 1e5,
// });


const io = new Server(http, {
  maxHttpBufferSize: 1e5,
});


const rate = new Map();
function limit(s) {
  const n = Date.now();
  let x = rate.get(s.id) || { at: n, count: 0 };
  if (n - x.at > 5000) x = { at: n, count: 0 };
  if (++x.count > 30) throw new Error("Slow down and try again.");
  rate.set(s.id, x);
}
io.on("connection", (s) => {
  const guarded = (event, fn) =>
    s.on(event, (p) => {
      try {
        limit(s);
        fn(p || {});
      } catch (e) {
        s.emit("action:error", { message: e.message });
      }
    });
  guarded("room:create", (p) => {
    const x = createRoom(io, s, p.nickname);
    s.emit("room:update", x.room);
    s.emit("session:ready", { reconnectToken: x.reconnectToken });
  });
  guarded("room:join", (p) => {
    const x = joinRoom(io, s, p.code, p.nickname);
    s.emit("room:update", x.room);
    s.emit("session:ready", { reconnectToken: x.reconnectToken });
  });
  guarded("session:reconnect", (p) => {
    const x = reconnect(io, s, p.token);
    s.emit("room:update", x.room);
    s.emit("session:ready", { reconnectToken: x.reconnectToken });
  });
  guarded("game:start", () => startGame(io, s));
  guarded("player:color", (p) => setPlayerColor(io, s, p.color));
  guarded("chat:quick", (p) => {
    const room = rooms.get(s.data.room);
    if (!room || room.status !== "game")
      throw new Error("Quick messages are only available during a game.");
    const player = room.players.find((item) => item.id === s.id);
    const text = String(p.text || "");
    if (!player) throw new Error("Join a room before sending a quick message.");
    if (!QUICK_MESSAGES.includes(text))
      throw new Error("Choose one of the available quick messages.");
    io.to(room.code).emit("chat:quick", {
      eventId: randomUUID(),
      nickname: player.nickname,
      color: player.color,
      text,
    });
  });
  guarded("dice:roll", () => {
    const room = rooms.get(s.data.room);
    if (!room || room.status !== "game")
      throw new Error("Game has not started.");
    if (room.players[room.game.turn].id !== s.id)
      throw new Error("Wait for your turn.");
    if (room.game.dice !== null) throw new Error("Move a token first.");
    const result = roll(room.game, room.players);
    const roller = room.players[room.game.turn];
    io.to(room.code).emit("dice:result", {
      value: result.dice,
      legal: result.legal,
      nickname: roller.nickname,
      color: roller.color,
      noMoves: result.legal.length === 0,
    });
    io.to(room.code).emit("game:update", getPublicRoom(room));
    if (result.legal.length === 0) {
      const pendingTurn = room.game.turn;
      const pendingDice = result.dice;
      room.pendingRollTimer = setTimeout(() => {
        if (rooms.get(room.code) === room && room.status === "game" && resolveNoMove(room.game, room.players, pendingTurn, pendingDice)) {
          room.pendingRollTimer = null;
          io.to(room.code).emit("game:update", getPublicRoom(room));
        }
      }, 2_000);
    }
  });
  guarded("token:move", (p) => {
    const room = rooms.get(s.data.room);
    if (!room || room.status !== "game")
      throw new Error("Game has not started.");
    if (room.players[room.game.turn].id !== s.id)
      throw new Error("Wait for your turn.");
    const mover = room.players[room.game.turn];
    const result = move(room.game, room.players, p.token);
    io.to(room.code).emit("token:move", {
      eventId: randomUUID(),
      captured: result.captured,
      reachedHome: result.reachedHome,
      mover: mover.color,
    });
    if (room.game.winner)
      io.to(room.code).emit("game:finished", {
        winner: room.game.winner,
        nickname: room.players.find((player) => player.color === room.game.winner)?.nickname,
      });
    io.to(room.code).emit("game:update", getPublicRoom(room));
  });
  guarded("room:leave", () => leaveRoom(io, s, false));
  s.on("disconnect", () => {
    leaveRoom(io, s, true);
    rate.delete(s.id);
  });
});
const port = Number(process.env.PORT) || 3001;
http.listen(port, "0.0.0.0", () =>
  console.log(`Ludo server listening on ${port}`),
);
