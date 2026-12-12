import { SAFE_CELLS, START } from '../config/board.js';
export function newGame(players) { return { started:true, turn:0, dice:null, legal:[], message:`${players[0].nickname}'s turn`, winner:null, tokens:Object.fromEntries(players.map(p=>[p.color,[-1,-1,-1,-1]])) }; }
export function legalTokens(game,color,dice) { return game.tokens[color].flatMap((pos,i)=>pos===57||(pos===-1&&dice!==6)||(pos>=0&&pos+dice>57)?[]:[i]); }
export function roll(game,players,random=Math.random) {
 if(game.winner)throw new Error('The game is already over.'); const player=players[game.turn]; const dice=1+Math.floor(random()*6); game.dice=dice; game.legal=legalTokens(game,player.color,dice); game.message=game.legal.length?`${player.nickname} rolled ${dice}`:`${player.nickname} has no moves`;
 if(!game.legal.length){if(dice!==6){advance(game,players);game.message=`${players[game.turn].nickname}'s turn`;}else{game.dice=null;game.message=`${player.nickname} rolled a six but has no moves — roll again`;}} return {dice,legal:game.legal,game};
}
function advance(game,players){game.turn=(game.turn+1)%players.length;game.dice=null;game.legal=[];}
export function move(game,players,index) {
 const player=players[game.turn]; if(!Number.isInteger(index)||!game.legal.includes(index))throw new Error('That token cannot move.'); const dice=game.dice; const old=game.tokens[player.color][index]; const next=old===-1?0:old+dice; game.tokens[player.color][index]=next; const captured=[];
 if(next>=0&&next<=51){const square=(START[player.color]+next)%52;if(!SAFE_CELLS.has(square))for(const other of players)if(other.color!==player.color)game.tokens[other.color].forEach((pos,i)=>{if(pos>=0&&pos<=51&&(START[other.color]+pos)%52===square){game.tokens[other.color][i]=-1;captured.push({color:other.color,token:i});}});}
 if(game.tokens[player.color].every(p=>p===57)){game.winner=player.color;game.message=`${player.nickname} wins!`;game.legal=[];game.dice=null;}
 else if(dice===6){game.message=captured.length?`${player.nickname} captured a token and rolled a six — roll again`:`${player.nickname} rolled a six — roll again`;game.dice=null;game.legal=[];}
 else{advance(game,players);game.message=captured.length?`${player.nickname} captured a token. ${players[game.turn].nickname}'s turn`:`${players[game.turn].nickname}'s turn`;}
 return {game,captured};
}
