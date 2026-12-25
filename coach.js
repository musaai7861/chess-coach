// Works out how good a move was and says why, in plain words.
import {Chess} from './lib/chess.js';
const V={p:1,n:3,b:3,r:5,q:9,k:0}, N={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
export const colorName=c=>c==='w'?'White':'Black';
const opp=c=>c==='w'?'b':'w';
export const uci=m=>m.from+m.to+(m.promotion||'');
export const play=(g,u)=>g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
export const score=l=>l?(l.mate!=null?(l.mate>0?10000-l.mate*10:-10000-l.mate*10):l.cp):0;
export const win=cp=>50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1500,Math.min(1500,cp))))-1);
export const evalText=(l,turn)=>{ if(!l) return ''; const s=turn==='w'?1:-1; if(l.mate!=null) return (l.mate*s<0?'-':'')+'M'+Math.abs(l.mate); const v=l.cp*s/100; return (v>0?'+':'')+v.toFixed(1); };
export const CLS={best:['Best move','★','#81b64c'],excellent:['Excellent','✓','#81b64c'],good:['Good move','✓','#95b776'],book:['Book move','≡','#b08d62'],inaccuracy:['Inaccuracy','?!','#e6b800'],mistake:['Mistake','?','#ee8a2a'],blunder:['Blunder','??','#e0453a'],miss:['Missed win','✕','#ee6b55']};
const material=(g,c)=>{ let t=0; for(const r of g.board()) for(const p of r) if(p) t+=(p.color===c?1:-1)*V[p.type]; return t; };
export function walk(fen,pv,n=8){ const g=new Chess(fen),out=[]; for(const u of pv.slice(0,n)){ let m; try{ m=play(g,u); }catch{ break; } out.push({...m,fen:g.fen()}); } return out; }
// material for side c once the captures in the line have stopped
function settled(fen,ms,c){ let best=material(new Chess(fen),c); for(let i=0;i<ms.length;i++) if(!ms[i+1]?.captured&&(ms[i+1]||!ms[i].captured||i===0||ms[i-1]?.captured)) best=material(new Chess(ms[i].fen),c); return best; }
const amount=n=>n<=1?'a pawn':n===2?'about two pawns':n===3?'a piece':n===4?'more than a piece':n<=6?'a rook':n<=8?'a lot of material':'a queen';
const the=(p,sq)=>`${N[p]}${sq?' on '+sq:''}`;
function pieces(g,c){ const o=[]; for(const r of g.board()) for(const p of r) if(p&&(!c||p.color===c)) o.push(p); return o; }
// enemy pieces that the piece on sq really threatens
function targets(g,sq){ const me=g.get(sq); if(!me) return []; return pieces(g,opp(me.color)).filter(p=>g.attackers(p.square,me.color).includes(sq)&&(p.type==='k'||V[p.type]>V[me.type]||(!g.attackers(p.square,p.color).length&&V[p.type]>0))); }
const DIR={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]}; DIR.q=[...DIR.b,...DIR.r];
function rayHits(g,sq){ const me=g.get(sq); if(!me||!DIR[me.type]) return []; const f=sq.charCodeAt(0)-97,r=+sq[1]-1,out=[]; for(const[dx,dy]of DIR[me.type]){ const hit=[]; for(let i=1;i<8&&hit.length<2;i++){ const x=f+dx*i,y=r+dy*i; if(x<0||x>7||y<0||y>7) break; const s=String.fromCharCode(97+x)+(y+1),p=g.get(s); if(p) hit.push({...p,square:s}); } if(hit.length===2&&hit.every(p=>p.color!==me.color)) out.push(hit); } return out; }
export function tactic(m){ // m: verbose move with .fen after it
  const g=new Chess(m.fen),t=targets(g,m.to).filter(p=>p.type!=='p');
  if(t.length>1){ const two=t.sort((a,b)=>(b.type==='k'?99:V[b.type])-(a.type==='k'?99:V[a.type])).slice(0,2); return {k:'fork',text:`a fork: the ${N[m.piece]} hits the ${N[two[0].type]} and the ${the(two[1].type,two[1].square)} at once`,sq:two.map(p=>p.square)}; }
  for(const[a,b]of rayHits(g,m.to)){ if(b.type==='k'&&a.type!=='p') return {k:'pin',text:`a pin: the ${the(a.type,a.square)} can't move, because the king is behind it`,sq:[a.square,b.square]};
    if((a.type==='k'||V[a.type]>V[b.type])&&V[a.type]!==1&&V[b.type]>=3&&(a.type==='k'||V[a.type]>V[m.piece])) return {k:'skewer',text:`a skewer: when the ${N[a.type]} moves, the ${the(b.type,b.square)} behind it falls`,sq:[a.square,b.square]};
    if(V[b.type]>V[a.type]&&V[b.type]>V[m.piece]&&a.type!=='p') return {k:'pin',text:`a pin: if the ${the(a.type,a.square)} moves, the ${N[b.type]} behind it is lost`,sq:[a.square,b.square]}; }
  return null;
}
// what a move does, in a few words
export function purpose(fen,u){
  const a=new Chess(fen),g=new Chess(fen); let m; try{ m=play(g,u); }catch{ return ''; }
  const c=m.color,o=opp(c),out=[],home=c==='w'?'1':'8';
  if(g.isCheckmate()) return "it's checkmate";
  if(m.isKingsideCastle?.()||m.isQueensideCastle?.()) return 'it gets your king safe and brings a rook into play';
  const full={...m,fen:g.fen()}, tac=tactic(full);
  if(m.captured){ const guarded=g.attackers(m.to,o).length; out.push(!guarded?`it takes a free ${N[m.captured]}`:V[m.captured]>V[m.piece]?`it wins a ${N[m.captured]} for a ${N[m.piece]}`:V[m.captured]===V[m.piece]?`it trades ${N[m.piece]}s`:`it takes the ${the(m.captured,m.to)}`); }
  if(m.promotion) out.push('it makes a new queen');
  if(tac) out.push('it makes '+tac.text);
  else if(g.isCheck()) out.push('it gives check');
  if(a.attackers(m.from,o).length&&!m.captured&&m.piece!=='p'&&m.piece!=='k'&&(a.attackers(m.from,o).some(s=>V[a.get(s).type]<V[m.piece])||!a.attackers(m.from,c).length)&&!g.attackers(m.to,o).length) out.push(`it moves your ${N[m.piece]} out of danger`);
  if('nb'.includes(m.piece)&&m.from[1]===home) out.push(`it brings your ${N[m.piece]} into the game`);
  if(m.piece==='p'&&['d4','e4','d5','e5'].includes(m.to)) out.push('it claims space in the centre');
  if(!tac&&!m.captured){ const t=targets(g,m.to).filter(p=>p.type!=='k'&&!a.attackers(p.square,c).includes(m.from)); if(t.length) out.push(`it attacks the ${the(t[0].type,t[0].square)}`); }
  const save=pieces(a,c).find(p=>p.square!==m.from&&p.type!=='k'&&a.attackers(p.square,o).length>a.attackers(p.square,c).length&&g.attackers(p.square,c).includes(m.to)&&g.attackers(p.square,c).length>=g.attackers(p.square,o).length);
  if(save) out.push(`it protects your ${the(save.type,save.square)}`);
  if(m.piece==='r'&&!m.captured){ const f=m.to[0]; if(!pieces(g).some(p=>p.type==='p'&&p.square[0]===f)) out.push(`it puts your rook on the open ${f}-file`); }
  const u2=[...new Set(out)].slice(0,2); return u2.join(', and ');
}
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
function principle(fen,m,hist){
  const g=new Chess(fen),c=m.color,home=c==='w'?'1':'8',ply=(+fen.split(' ')[5]-1)*2; if(ply>22) return '';
  const asleep=pieces(g,c).filter(p=>'nb'.includes(p.type)&&p.square[1]===home).length;
  if(m.piece==='q'&&asleep>=3&&!m.captured) return 'Your queen is out early while your other pieces are still at home. Opponents will chase it and develop for free.';
  if(m.piece==='k'&&/[KQ]/i.test(c==='w'?fen.split(' ')[2].replace(/[kq]/g,''):fen.split(' ')[2].replace(/[KQ]/g,''))&&!/O-O/.test(m.san)) return "Moving the king means you can't castle any more, and it stays in the middle where it is easy to attack.";
  if('nb'.includes(m.piece)&&asleep>=2&&hist?.some(x=>x.color===c&&x.to===m.from&&x.piece===m.piece)&&!m.captured) return `You moved the same ${N[m.piece]} again while other pieces are still asleep. That gives ${colorName(opp(c))} free turns.`;
  if(m.piece==='p'&&m.from[0]==='f'&&/[KQkq]/.test(fen.split(' ')[2])) return 'Moving the f-pawn opens a path to your own king.';
  if(m.piece==='p'&&'ah'.includes(m.from[0])&&asleep>=2) return "A pawn move on the edge doesn't help you in the centre or wake up a piece.";
  if(m.piece==='n'&&'ah'.includes(m.to[0])) return 'A knight on the edge covers only half as many squares as one near the centre.';
  return '';
}
// before: lines for the position before the move (mover's view). after: lines after it (opponent's view).
export function judge({fen,move,before,after,hist=[],book=false}){
  const g=new Chess(fen),m=play(g,move),me=m.color,you=colorName(me),them=colorName(opp(me)); m.fen=g.fen();
  const b=before[0],a=after[0], best=b?.pv[0], isBest=best===move;
  const sb=score(b), sa=g.isCheckmate()?10000:g.isDraw()?0:-score(a);
  const loss=isBest||g.isCheckmate()?0:Math.max(0,win(sb)-win(sa));
  let cls=isBest||g.isCheckmate()?'best':loss<2?'excellent':loss<5?'good':loss<10?'inaccuracy':loss<20?'mistake':'blunder';
  const hadMate=b?.mate>0, lostMate=hadMate&&!(a?.mate<0)&&!g.isCheckmate();
  if(lostMate) cls=sa>300?'miss':'blunder';
  const early=m.piece==='q'&&!m.captured&&hist.length<8&&/[4-6]/.test(m.to[1])&&loss>=3;
  if(book&&loss<10) cls=early?'good':'book';
  const R={cls,loss,san:m.san,move,fen,after:m.fen,bestUci:best,bestSan:best?walk(fen,[best])[0]?.san:'',arrows:[],line:null,bestLine:b?.pv||[],sq:m.to,ev:g.isCheckmate()?null:a};
  const why=purpose(fen,move);
  if(['best','excellent','good','book'].includes(cls)){
    R.text=g.isCheckmate()?'Checkmate! Well played.':early?`${why?cap(why)+'. ':''}People do play this, but an early queen gets chased around. Knights and bishops first is safer.`:why?cap(why)+'.':cls==='book'?'A known opening move.':'It keeps your position healthy.';
    if(cls==='good'&&R.bestSan) R.text+=` ${R.bestSan} was slightly stronger.`;
    return R;
  }
  const bw=best?purpose(fen,best):'', reply=walk(m.fen,a?.pv||[]), r=reply[0], M0=material(new Chess(fen),me);
  const bl=walk(fen,b?.pv||[]), mP=settled(m.fen,reply,me), mB=settled(fen,bl,me);
  const better=R.bestSan?` Better was ${R.bestSan}${bw?': '+bw:''}.`:'';
  if(best) R.arrows.push([best.slice(0,2),best.slice(2,4),'green']);
  if(r) R.arrows.push([r.from,r.to,'red']);
  R.line=a?.pv?.length?{fen:m.fen,pv:a.pv.slice(0,6)}:null;
  if(g.isDraw()&&sb>150){ R.text=(g.isStalemate()?`${them} has no legal move and isn't in check, so this is stalemate: a draw.`:'This lets the game end in a draw.')+' You were winning.'+better; return R; }
  if(a?.mate>0){ R.text=(a.mate===1?`This allows checkmate next move with ${r?.san}.`:`This lets ${them} force checkmate in ${a.mate}, starting with ${r?.san}.`)+better; return R; }
  if(lostMate){ R.text=`You had a forced checkmate${b.mate>1?' in '+b.mate:''}, starting with ${R.bestSan}.`; R.line=null; R.arrows=R.arrows.slice(0,1); R.showBest=true; return R; }
  const lost=Math.min(M0-mP,mB-mP), t=r&&tactic(r);
  if(lost>=1&&r){
    const pre=new Chess(fen), post=new Chess(m.fen);
    if(r.captured){ const v=r.to, P=N[r.captured], guards=post.attackers(v,me).length, was=pre.get(v);
      const hits=pre.attackers(v,opp(me)), mineBefore=pre.attackers(v,me);
      if(v===m.to) R.text=!guards?`Nothing protects your ${P} on ${v}, so ${them} just takes it with ${r.san}.`:V[r.piece]<V[r.captured]?`Your ${P} on ${v} can be taken by a ${N[r.piece]} (${r.san}). Even if you take back, you lose out in the trade.`:`${them} attacks ${v} more times than you protect it. After ${r.san} you come out behind.`;
      else if(mineBefore.includes(m.from)&&!post.attackers(v,me).includes(m.to)) R.text=`Your ${N[m.piece]} was protecting the ${P} on ${v}. Now that it has moved, ${them} plays ${r.san}.`;
      else if(was&&!hits.includes(r.from)&&post.attackers(v,opp(me)).includes(r.from)) R.text=`Moving this ${N[m.piece]} opened a line. Now ${them} can take your ${P} with ${r.san}.`;
      else if(was&&hits.length) R.text=`Your ${P} on ${v} was already under attack, and this move doesn't help it. ${them} takes with ${r.san}.`;
      else R.text=`${them} can now take your ${P} with ${r.san}.`;
      if(t&&t.k==='fork') R.text+=` That is also ${t.text}.`;
    } else if(t) R.text=`${them} answers ${r.san}, ${t.text}.`;
    else { const next=reply.find((x,i)=>i&&x.color!==me&&x.captured); R.text=`${them} answers ${r.san}${r.san.includes('+')?', a check,':''} ${next?`and next wins your ${N[next.captured]} on ${next.to}`:'and wins material'}.`; }
    const x=reply[1], y=reply[2];
    if(r.captured&&x?.captured&&V[x.captured]>=5&&y&&(y.captured||y.san.includes('+'))) R.text+=` You can take the ${N[x.captured]} next, but ${y.san} gives ${them} everything back and more.`;
    R.text+=m.captured&&r.captured&&r.to===m.to&&V[r.captured]>V[m.captured]?` You get a ${N[m.captured]} but lose a ${N[r.captured]}.`:loss>=20&&lost<=1.5?` It's more than a pawn: ${them}'s attack gets very strong after that.`:` It costs you ${amount(lost)}.`; R.text+=better; return R;
  }
  if(mB-M0>=1&&mB-mP>=1){ const bt=bl[0]&&tactic(bl[0]); R.text=`You missed a chance. ${R.bestSan} wins ${amount(mB-M0)}${bt?', because it makes '+bt.text:bw?': '+bw:''}.`; R.showBest=true; R.arrows=R.arrows.slice(0,1); return R; }
  const p=principle(fen,m,hist);
  if(p){ R.text=p+better; return R; }
  if(t){ R.text=`It lets ${them} play ${r.san}, ${t.text}.`+better; return R; }
  const rw=r?purpose(m.fen,uci(r)).replace(/\byour\b/g,'their'):'';
  R.text=(cls==='inaccuracy'?'Not a disaster, but there was something more useful.':sb>120&&sa<80?'You were better, and this lets most of it slip.':sa<-120?`This hands ${them} a clear advantage.`:'This gives away some of your position.')+(rw?` ${them} gets to play ${r.san}: ${rw}.`:'')+better;
  return R;
}
