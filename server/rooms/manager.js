import { randomBytes } from 'node:crypto';
import { customAlphabet } from 'nanoid';
import { COLORS } from '../config/board.js';
import { newGame } from '../game/engine.js';
const codegen=customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',5);
export const rooms=new Map(); export const sessions=new Map();
const cleanName=v=>String(v||'').trim().replace(/[<>\u0000-\u001f]/g,'').slice(0,18);
function view(room){return {code:room.code,hostId:room.hostId,status:room.status,players:room.players.map(p=>({id:p.id,nickname:p.nickname,color:p.color,connected:p.connected,host:p.id===room.hostId})),game:room.game};}
export function emitRoom(io,room){io.to(room.code).emit('room:update',view(room));}
function attach(io,socket,room,player){const previousId=player.id;socket.join(room.code);sessions.set(socket.id,{code:room.code,token:player.reconnectToken});const timer=room.disconnectTimers.get(player.reconnectToken);if(timer)clearTimeout(timer);room.disconnectTimers.delete(player.reconnectToken);if(room.hostId===previousId)room.hostId=socket.id;player.id=socket.id;player.connected=true;socket.data.room=room.code;socket.data.token=player.reconnectToken;emitRoom(io,room);}
export function createRoom(io,socket,nickname){nickname=cleanName(nickname);if(!nickname)throw new Error('Enter a nickname (1–18 characters).');let code;do{code=codegen();}while(rooms.has(code));const player={id:socket.id,nickname,color:COLORS[0],connected:true,reconnectToken:randomBytes(24).toString('hex')};const room={code,hostId:socket.id,status:'lobby',players:[player],game:null,disconnectTimers:new Map()};rooms.set(code,room);attach(io,socket,room,player);return {room:view(room),reconnectToken:player.reconnectToken};}
export function joinRoom(io,socket,rawCode,nickname){nickname=cleanName(nickname);const code=String(rawCode||'').trim().toUpperCase();if(!nickname)throw new Error('Enter a nickname (1–18 characters).');if(!/^[A-HJ-NP-Z2-9]{5}$/.test(code))throw new Error('Room code must be 5 characters.');const room=rooms.get(code);if(!room)throw new Error('Room not found. Check the code and try again.');if(room.status!=='lobby')throw new Error('This game has already started.');if(room.players.length>=4)throw new Error('This room is full.');const player={id:socket.id,nickname,color:COLORS.find(c=>!room.players.some(p=>p.color===c)),connected:true,reconnectToken:randomBytes(24).toString('hex')};room.players.push(player);attach(io,socket,room,player);return {room:view(room),reconnectToken:player.reconnectToken};}
export function setPlayerColor(io,socket,color){
 const room=rooms.get(socket.data.room);
 if(!room)throw new Error('Join a room first.');
 if(room.status!=='lobby')throw new Error('Colour selection is locked after the match starts.');
 color=String(color||'').toLowerCase();
 if(!COLORS.includes(color))throw new Error('Choose a valid colour.');
 const player=room.players.find(p=>p.id===socket.id);
 if(!player)throw new Error('Player not found.');
 if(room.players.some(p=>p!==player&&p.color===color))throw new Error('That colour is already selected.');
 player.color=color;
 emitRoom(io,room);
 return view(room);
}
export function reconnect(io,socket,token){for(const room of rooms.values()){const player=room.players.find(p=>p.reconnectToken===token);if(player){attach(io,socket,room,player);return {room:view(room),reconnectToken:token};}}throw new Error('Reconnect link expired or is invalid.');}
export function startGame(io,socket){const room=rooms.get(socket.data.room);if(!room)throw new Error('Join a room first.');if(room.hostId!==socket.id)throw new Error('Only the host can start the game.');if(room.status!=='lobby')throw new Error('Game already started.');if(room.players.length<2)throw new Error('At least two players are needed.');room.status='game';room.game=newGame(room.players);io.to(room.code).emit('game:started',view(room));emitRoom(io,room);return view(room);}
export function leaveRoom(io,socket,disconnected=false){const session=sessions.get(socket.id);if(!session)return;const room=rooms.get(session.code);sessions.delete(socket.id);if(!room)return;const player=room.players.find(p=>p.id===socket.id);if(!player)return;socket.leave(room.code);player.connected=false;if(disconnected){const timer=setTimeout(()=>removePlayer(io,room,player),120000);room.disconnectTimers.set(player.reconnectToken,timer);}else removePlayer(io,room,player);if(room.players.length)emitRoom(io,room);}
function removePlayer(io,room,player){const previous=room.players;const active=room.game?previous[room.game.turn]:null;const oldIndex=room.game?.turn??0;room.players=previous.filter(p=>p!==player);room.disconnectTimers.delete(player.reconnectToken);if(!room.players.length){rooms.delete(room.code);return;}if(room.hostId===player.id)room.hostId=room.players[0].id;if(room.status==='game'&&room.game){room.game.turn=active&&active!==player?room.players.findIndex(p=>p.id===active.id):oldIndex%room.players.length;room.game.legal=[];room.game.dice=null;room.game.message=`${room.players[room.game.turn].nickname}'s turn`;}emitRoom(io,room);}
export function getPublicRoom(room){return view(room);}
