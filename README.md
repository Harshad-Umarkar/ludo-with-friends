# Ludo With Friends

Private, real-time Ludo rooms for 2–4 players. The Node server owns room membership, dice results, turns, legal moves, captures, and winning state. Reconnect tokens are generated with Node's cryptographic random source and stored in the browser for refresh recovery. Rooms are held in memory, so restarting the server clears them.

## Run locally

Requirements: Node.js 20 or newer.

```sh
npm install
npm run dev
```

Open `http://localhost:5173` in multiple browser sessions. Vite forwards Socket.IO traffic to the game server on port 3001. To run a production build on one Node service:

```sh
npm run build
npm start
```

Then open `http://localhost:3001`. Set `PORT` to change the server port.

## Rules implemented

- A six is required to leave base and grants another roll.
- Tokens progress around the shared 52-square track and then their color's home lane; the exact roll must reach home.
- A token cannot finish a move on the track cell immediately before its own start square.
- The server checks every roll and move. Opponents on non-safe track squares are sent back to base when captured.
- Captures grant an extra turn. Safe cells protect tokens.
- A player wins after bringing all four tokens home.
- Players can broadcast one of the preset quick messages during a game.

## Project map

- `src/ui/` — responsive React interface and styles
- `server/config/board.js` — shared colors and board coordinates
- `server/game/engine.js` — authoritative rules and token movement
- `server/rooms/manager.js` — rooms, seats, host, and reconnect sessions
- `server/index.js` — Express health/static routes and Socket.IO events

The first version has no database; keep a persistent room store and token expiry policy in mind before running multiple server instances.
