import {Chess} from './lib/chess.js';
import {Chessground} from './lib/chessground.min.js';
import {COURSES,parseLine} from './data/openings.js';
import {CHALLENGES} from './data/challenges.js';
import {IDEAS} from './data/ideas.js';
import {setup,COMBOS} from './combos.js';
import {boot,search,drop} from './engine.js';
import {judge,CLS,win,score,evalText,walk,uci,play as put,purpose,tactic,colorName} from './coach.js';
const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`), wait=ms=>new Promise(r=>setTimeout(r,ms));
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
// ---------- saved progress ----------
const KEY='chesscoach1'; let S={ch:{},lines:{},ideas:{},set:{board:'brown',pieces:'classic',sound:true,bar:true,stop:true},bot:1,game:null};
try{ const o=JSON.parse(localStorage.getItem(KEY)); if(o) S={...S,...o,set:{...S.set,...o.set}}; }catch{}
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch{} };
const today=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);
const due=()=>Object.entries(S.lines).filter(([,v])=>v.due&&v.due<=today()).map(([k])=>k);
// ---------- opening names ----------
let BOOK=null;
const hash=fen=>{ const k=fen.split(' ').slice(0,3).join(' '); let a=2166136261,b=5381; for(let i=0;i<k.length;i++){ a=Math.imul(a^k.charCodeAt(i),16777619); b=Math.imul(b,33)^k.charCodeAt(i); } return (a>>>0).toString(36)+((b>>>0)%1296).toString(36); };
fetch('data/names.json').then(r=>r.json()).then(d=>{ const m=new Map(); for(const x of d.pos.split(' ')){ const[k,n]=x.split(':'); m.set(k,n?d.names[parseInt(n,36)]:''); } BOOK=m; drawMoves(); }).catch(()=>{});
const inBook=fen=>!!BOOK?.has(hash(fen));
// ---------- sounds ----------
let ac; const beep=(f,d=.06,v=.12,type='triangle')=>{ if(!S.set.sound) return; try{ ac??=new AudioContext(); const o=ac.createOscillator(),g=ac.createGain(); o.type=type; o.frequency.value=f; g.gain.setValueAtTime(v,ac.currentTime); g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime+d); }catch{} };
const moveSound=san=>{ /#/.test(san)?(beep(520,.15),setTimeout(()=>beep(780,.3),120)):/\+/.test(san)?beep(620,.12):/x/.test(san)?(beep(190,.09,.25,'square')):beep(260,.05,.25); };
// ---------- icons ----------
const I=(d,x='')=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d.split('|').map(p=>`<path d="${p}"/>`).join('')}${x}</svg>`;
const IC={king:I('M12 2v5|M9.5 4.500h5|M12 8c-2 2-3 3-3 5 0-3-6-4-6 0 0 3 3 5 3 7h12c0-2 3-4 3-7 0-4-6-3-6 0 0-2-1-3-3-5z|M6 22h12'),book:I('M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z|M12 6v13'),idea:I('M9 18h6|M10 21h4|M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4z'),play:I('M7 21h10|M9 21c0-5 2-6 1-10h4c-1 4 1 5 1 10|M8 11h8',`<circle cx="12" cy="6" r="3.4"/>`),look:I('M20 20l-4.5-4.5',`<circle cx="11" cy="11" r="6.5"/>`),first:I('M18 6l-7 6 7 6|M7 6v12'),prev:I('M15 5l-7 7 7 7'),next:I('M9 5l7 7-7 7'),last:I('M6 6l7 6-7 6|M17 6v12'),flip:I('M7 4v14l-3-3|M7 18l3-3|M17 20V6l-3 3|M17 6l3 3'),hint:I('M9 18h6|M10 21h4|M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 4H9c0-2 0-3-1-4z'),undo:I('M8 5L4 9l4 4|M4 9h10a6 6 0 0 1 0 12h-3'),threat:I('M12 4l9 16H3z|M12 10v4|M12 17v.1'),back:I('M14 5l-7 7 7 7'),gear:I('M4 7h10|M18 7h2|M4 17h2|M10 17h10',`<circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>`)};
// ---------- game state ----------
// nodes[0] is the start position. Each later node: {san,uci,fen,res}
let G={nodes:[{fen:START}],at:0,side:'w',mode:'idle'}, ori='white', demo=null, token=0, pre=new Map();
const node=()=>G.nodes[G.at], tip=()=>G.at===G.nodes.length-1, turn=f=>f.split(' ')[1]==='w'?'w':'b';
const hist=()=>{ const out=[]; for(let i=1;i<=G.at;i++){ const g=new Chess(G.nodes[i-1].fen); out.push(put(g,G.nodes[i].uci)); } return out; };
const repeated=()=>G.nodes.filter(n=>n.fen.split(' ').slice(0,4).join()===G.nodes.at(-1).fen.split(' ').slice(0,4).join()).length>2;
const cg=Chessground($('board'),{coordinates:true,animation:{duration:180},highlight:{lastMove:true,check:true},premovable:{enabled:true},drawable:{enabled:true,defaultSnapToValidMove:false,brushes:{green:{key:'g',color:'#5b9a2f',opacity:.85,lineWidth:13},red:{key:'r',color:'#d8372c',opacity:.85,lineWidth:13},blue:{key:'b',color:'#2f7fd1',opacity:.85,lineWidth:13},yellow:{key:'y',color:'#ec9a1c',opacity:.85,lineWidth:13}}},movable:{free:false,showDests:true,events:{after:onDrop}}});
const badge=(sq,c)=>({orig:sq,customSvg:{html:`<g class="mark" transform="translate(66 -14)"><circle cx="24" cy="24" r="23" fill="${CLS[c][2]}" stroke="#fff" stroke-width="2"/><text x="24" y="33" font-size="26" font-weight="900" fill="#fff" text-anchor="middle" font-family="sans-serif">${CLS[c][1]}</text></g>`,center:'orig'}});
// ---------- board and piece looks ----------
const BOARDS={brown:['Brown','#ebd7b0','#b48762'],green:['Green','#ebecd0','#739552'],blue:['Blue','#eae9d2','#4b7399'],ice:['Ice','#dfe8ee','#86a6bb'],purple:['Purple','#eeebf5','#8a78b8'],pink:['Pink','#f8e6ea','#e29bb0'],orange:['Orange','#fbe3b4','#d18f2c'],grey:['Grey','#dedede','#8f8f8f'],walnut:['Walnut','#cfae8b','#7a553d'],night:['Night','#aab0b8','#565d68'],mint:['Mint','#e4f3ea','#5fa88c']};
const SETS={classic:'Classic',merida:'Shaded',cburnett:'Lichess',alpha:'Alpha',chessnut:'Chessnut',leipzig:'Leipzig',california:'California',staunty:'Staunty',gioco:'Gioco',tatiana:'Tatiana',maestro:'Maestro',cardinal:'Cardinal',fantasy:'Fantasy',celtic:'Celtic',pirouetti:'Pirouetti',horsey:'Horsey'};
const loadSet=k=>new Promise(ok=>{ if(k==='classic'||document.querySelector(`link[data-set=${k}]`)) return ok(); const l=document.createElement('link'); l.rel='stylesheet'; l.href=`lib/pieces/${k}.css`; l.dataset.set=k; l.onload=l.onerror=ok; document.head.append(l); });
const colours=()=>S.set.board==='custom'?S.set.custom:(BOARDS[S.set.board]||BOARDS.brown).slice(1);
function look2(){ const[l,d]=colours(), r=document.documentElement; r.style.setProperty('--light',l); r.style.setProperty('--dark',d); const k=SETS[S.set.pieces]?S.set.pieces:'classic'; loadSet(k).then(()=>{ if(S.set.pieces===k) r.dataset.pc=k; }); }
look2();
// ---------- arrows ----------
const AR={green:'#5aa81e',red:'#e5402f',blue:'#38a5e0',yellow:'#ffaa00'}, MINE={green:'#ffaa00',red:'#f8553f',blue:'#48b1f0',yellow:'#8cc63a'};
const xy=s=>{ const x=s.charCodeAt(0)-97,y=+s[1]-1; return ori==='white'?[x+.5,7.5-y]:[7.5-x,y+.5]; };
function arrow(a,b,col){
  const[x1,y1]=xy(a),[x2,y2]=xy(b),dx=x2-x1,dy=y2-y1, W=.113,H=.26,L=.36; let pts;
  if(Math.abs(dx*dy)===2){ // knight move: long side first, then turn
    const len=2, u=Math.abs(dy)===2?[0,Math.sign(dy)]:[Math.sign(dx),0], v=Math.abs(dy)===2?[Math.sign(dx),0]:[0,Math.sign(dy)];
    const P=(f,s)=>[x1+u[0]*f+v[0]*s,y1+u[1]*f+v[1]*s];
    pts=[P(L,-W),P(len+W,-W),P(len+W,1-L),P(len+H,1-L),P(len,1),P(len-H,1-L),P(len-W,1-L),P(len-W,W),P(L,W)];
  } else { const n=Math.hypot(dx,dy),u=[dx/n,dy/n],P=(f,s)=>[x1+u[0]*f-u[1]*s,y1+u[1]*f+u[0]*s]; pts=[P(L,-W),P(n-L,-W),P(n-L,-H),P(n,0),P(n-L,H),P(n-L,W),P(L,W)]; }
  return `<polygon points="${pts.map(p=>p.map(n=>n.toFixed(3)).join()).join(' ')}" fill="${col}" opacity=".8"/>`;
}
const arSvg=document.createElementNS('http://www.w3.org/2000/svg','svg'); arSvg.id='arrows'; arSvg.setAttribute('viewBox','0 0 8 8');
function drawArrows(){
  const box=document.querySelector('cg-container'); if(!box) return; if(arSvg.parentNode!==box) box.append(arSvg);
  const d=cg.state.drawable, cur=d.current?.dest&&d.current.dest!==d.current.orig?[d.current]:[];
  arSvg.innerHTML=extra.filter(e=>e[1]).map(([a,b,c])=>arrow(a,b,AR[c])).join('')+[...d.shapes.filter(s=>s.dest),...cur].map(s=>arrow(s.orig,s.dest,MINE[s.brush]||MINE.green)).join('');
}
const marks=()=>new Map([...spots.map(s=>[s,'spot']),...cg.state.drawable.shapes.filter(s=>!s.dest).map(s=>[s.orig,'mk'])]);
cg.state.drawable.onChange=()=>{ requestAnimationFrame(()=>{ cg.set({highlight:{custom:marks()}}); drawArrows(); }); };
addEventListener('mousemove',e=>{ if(e.buttons&2) requestAnimationFrame(drawArrows); });
let extra=[], spots=[], shown='';
// Outside a live bot game you can move any piece, either colour: when it's finished, when a wrong move is on the board, or when you've stepped back.
const isFree=()=>G.mode!=='explore'&&!!G.mode&&G.mode!=='idle'&&(!!G.done||!!G.stuck||['learn','drill','idea'].includes(G.mode)&&!tip()&&!G.lock);
const loose=()=>{ G.stuck=true; drawBoard(); };
function drawBoard(){
  const d=demo, fen=d?d.fens[d.i]:node().fen, g=new Chess(fen), last=d?d.moves[d.i-1]:node().uci, t=turn(fen);
  const free=G.mode==='explore'||isFree(), can=!d&&!g.isGameOver()&&(free||(['learn','drill','idea','play'].includes(G.mode)&&tip()&&!G.lock));
  const dests=new Map(); if(can&&(free||t===G.side)) for(const m of g.moves({verbose:true})) dests.set(m.from,[...(dests.get(m.from)||[]),m.to]);
  const keepS=shown===fen?cg.state.drawable.shapes:[]; shown=fen; cg.state.drawable.shapes=keepS; const custom=marks();
  cg.set({fen,orientation:ori,turnColor:t==='w'?'white':'black',check:g.inCheck(),lastMove:last?[last.slice(0,2),last.slice(2,4)]:undefined,highlight:{custom},drawable:{shapes:keepS},viewOnly:false,
    movable:{color:can?(free?(t==='w'?'white':'black'):(G.side==='w'?'white':'black')):undefined,dests}});
  const sh=[];
  const r=!d&&node().res; if(r&&G.mode!=='idea') sh.push(badge(r.sq,r.cls));
  cg.setAutoShapes(sh); drawArrows(); drawPlayers(fen);
}
const GL={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'};
function drawPlayers(fen){
  const cnt={}; for(const c of fen.split(' ')[0]) if(/[a-z]/i.test(c)) cnt[c]=(cnt[c]||0)+1;
  const full={p:8,n:2,b:2,r:2,q:1}, val={p:1,n:3,b:3,r:5,q:9}; let bal=0; for(const k in val) bal+=val[k]*((cnt[k.toUpperCase()]||0)-(cnt[k]||0));
  const lostBy=c=>Object.keys(full).map(k=>GL[k].repeat(Math.max(0,full[k]-(cnt[c==='w'?k.toUpperCase():k]||0)))).join('');
  const who=c=>{ if(G.mode==='play') return c===G.side?['🙂','You','']:[BOTS[S.bot].e,BOTS[S.bot].n,BOTS[S.bot].r]; return [c==='w'?'♔':'♚',colorName(c),G.side===c&&G.mode!=='explore'&&G.mode!=='idle'?'your side':'']; };
  const row=c=>{ const[a,n,r]=who(c),v=c==='w'?bal:-bal; return `<span class="av">${a}</span><span>${esc(n)} <small>${esc(r)}</small></span><span class="cap">${lostBy(c==='w'?'b':'w')}${v>0?' +'+v:''}</span>`; };
  $('top').innerHTML=row(ori==='white'?'b':'w'); $('bot').innerHTML=row(ori==='white'?'w':'b');
}
function bar(l,t){ // l: engine line from side t
  const el=$('evalbar'); el.style.display=S.set.bar&&G.mode!=='drill'&&G.mode!=='idea'?'':'none'; if(!l) return;
  const s=score(l)*(t==='w'?1:-1), w=Math.max(3,Math.min(97,win(s))); el.firstElementChild.style.height=w+'%'; el.style.setProperty('--w',w+'%'); el.lastElementChild.textContent=evalText(l,t).replace(/^[+-]/,''); el.classList.toggle('neg',s<0); el.classList.toggle('flip',ori==='black');
}
function say(html,cls,ev){ $('coach').hidden=false; $('bubble').innerHTML=(cls?`<div class="tag"><i style="background:${CLS[cls][2]}">${CLS[cls][1]}</i>${ev||''}</div>`:'')+html; $('bubble').scrollTop=0; }
const tagHead=r=>`<span>${esc(r.san)}: ${CLS[r.cls][0].toLowerCase()}</span>${r.ev?`<em>${evalText(r.ev,turn(r.after))}</em>`:''}`;
const sayRes=(r,more='')=>say(esc(r.text)+more,r.cls,tagHead(r));
function acts(list){ $('acts').innerHTML=''; for(const[t,f,go]of list.filter(Boolean)){ const b=document.createElement('button'); b.className='btn'+(go?' go':''); b.textContent=t; b.onclick=f; $('acts').append(b); } }
function controls(more=[]){ const L=[['first','First move',()=>go(0)],['prev','Back one move',()=>go(G.at-1)],['next','Forward one move',()=>go(G.at+1)],['last','Latest move',()=>go(G.nodes.length-1)],['flip','Flip the board',flip],...more];
  $('ctl').innerHTML=''; for(const[i,t,f]of L){ const b=document.createElement('button'); b.innerHTML=IC[i]; b.title=t; b.setAttribute('aria-label',t); b.onclick=f; $('ctl').append(b); } }
function flip(){ ori=ori==='white'?'black':'white'; $('evalbar').classList.toggle('flip',ori==='black'); drawBoard(); }
function drawMoves(){
  const el=$('moves'); if(!el) return; let name=''; for(let i=1;i<=G.at;i++) name=BOOK?.get(hash(G.nodes[i].fen))||name;
  const f0=G.nodes[0].fen.split(' '), off=f0[1]==='b'?1:0, n0=+f0[5]; let h='',row=-1;
  G.nodes.slice(1).forEach((n,k)=>{ const p=k+off,r=p>>1; if(r!==row){ row=r; h+=`<span>${n0+r}.</span>`; if(k===0&&off) h+='<span>…</span>'; } h+=`<button data-i="${k+1}" class="${k+1===G.at?'on':''}">${n.res?`<i style="background:${CLS[n.res.cls][2]}">${CLS[n.res.cls][1]}</i>`:''}${esc(n.san)}</button>`; });
  el.innerHTML=(name?`<div class="op">${esc(name)}</div>`:'')+`<div class="moves">${h}</div>`;
  el.querySelectorAll('button').forEach(b=>b.onclick=()=>go(+b.dataset.i));
  if(innerWidth>1000) el.querySelector('.on')?.scrollIntoView({block:'nearest'});
}
function go(i){
  if(demo) return endDemo(); i=Math.max(0,Math.min(G.nodes.length-1,i)); if(i===G.at) return; const fwd=i>G.at; G.at=i; extra=[]; spots=[]; if(fwd) moveSound(node().san||'');
  drawBoard(); drawMoves(); G.onView?.();
}
function push(u){ const g=new Chess(node().fen), m=put(g,u); G.nodes.length=G.at+1; G.nodes.push({san:m.san,uci:uci(m),fen:g.fen()}); G.at++; G.stuck=false; extra=[]; spots=[]; moveSound(m.san); drawBoard(); drawMoves(); return m; }
function pop(n=1){ G.nodes.length=Math.max(1,G.nodes.length-n); G.at=G.nodes.length-1; G.stuck=false; extra=[]; spots=[]; drawBoard(); drawMoves(); }
async function onDrop(a,b){
  const g=new Chess(node().fen), pr=g.moves({verbose:true}).filter(m=>m.from===a&&m.to===b); if(!pr.length) return drawBoard();
  let u=a+b; if(pr[0].promotion){ const c=pr[0].color, box=$('promo'); const pick=await new Promise(ok=>{ box.hidden=false; box.innerHTML='qnrb'.split('').map(p=>`<button data-p="${p}" class="p-${c}${p}" aria-label="${{q:'Queen',n:'Knight',r:'Rook',b:'Bishop'}[p]}"></button>`).join(''); box.onclick=e=>{ box.hidden=true; ok(e.target.dataset.p||''); }; }); if(!pick) return drawBoard(); u+=pick; }
  if(isFree()) return G.nodes[G.at+1]?.uci===u?go(G.at+1):branch(u);
  G.onMove?.(u);
}
// try a move without losing your place: the screen is put aside, and comes back as it was
function branch(u){
  const g0=G, side0=ori, ids=['phead','bubble','body','acts','ctl'], keep=ids.map(i=>[...$(i).childNodes]), show=!!(G.done||G.mode==='learn');
  const back=()=>{ token++; demo=null; drop(); G=g0; G.at=G.nodes.length-1; extra=[]; spots=[]; ori=side0; $('evalbar').classList.toggle('flip',ori==='black'); ids.forEach((id,k)=>$(id).replaceChildren(...keep[k])); $('coach').hidden=false; bar(node().res?.ev,turn(node().fen)); drawBoard(); drawMoves(); if(!G.done&&!G.stuck) G.onView?.(); };
  explore({nodes:G.nodes.map(n=>({...n})),at:G.at,side:G.side,ori:side0,title:$('phead').querySelector('h1').firstChild.textContent,sub:'Trying out moves',back,label:'Back to where I was',lines:show}); G.onMove(u);
}
// ---------- playing a line on the board ("Show me") ----------
async function showLine(fen,pv,done,intro){
  const all=walk(fen,pv,20), ms=/#/.test(all.at(-1)?.san)?all:all.slice(0,6); if(!ms.length) return; const my=++token; demo={fens:[fen,...ms.map(m=>m.fen)],moves:ms.map(m=>uci(m)),i:0}; const keep=$('bubble').innerHTML; extra=[]; spots=[];
  acts([['Back to the position',()=>endDemo(),1]]); demo.end=()=>{ $('bubble').innerHTML=keep; done?.(); }; drawBoard(); if(intro) say(esc(intro)); await wait(700);
  for(let i=0;i<ms.length;i++){ if(my!==token||!demo) return; demo.i=i+1; const m=ms[i], t=tactic(m); extra=t?t.sq.map(s=>[m.to,s,'yellow']):[]; moveSound(m.san); drawBoard();
    say(`<strong>${ms.slice(0,i+1).map((x,j)=>j===i?`<u>${esc(x.san)}</u>`:esc(x.san)).join(' ')}</strong><br>${colorName(m.color)}: ${esc(purpose(m.before||demo.fens[i],demo.moves[i]).replace(/\byour\b/g,'the')||'a quiet move')}.`); await wait(1700); }
  if(my===token&&demo) acts([['Back to the position',()=>endDemo(),1],['Watch again',()=>{ const d=demo; demo=null; $('bubble').innerHTML=keep; showLine(fen,pv,done,intro); }]]);
}
function endDemo(){ if(!demo) return; const d=demo; demo=null; token++; extra=[]; d.end(); drawBoard(); }
const whyBtns=(r,after)=>[r.line&&['Show me why',()=>showLine(r.line.fen,r.line.pv,after,'Watch what happens next.')],r.bestLine?.length&&r.bestUci!==r.move&&['Show the better move',()=>showLine(r.fen,r.bestLine,after,'Here is the better way.')]];
// ---------- engine helpers ----------
function look(fen,bg=true){ if(!pre.has(fen)){ const p=search(fen,{mpv:3,depth:16,ms:1100,bg}).then(r=>{ if(!r||(r.lines[0]?.depth||0)<10&&bg){ pre.delete(fen); return r&&r.lines.length?r:null; } return r; }); pre.set(fen,p); if(pre.size>150) pre.delete(pre.keys().next().value); } return pre.get(fen); }
async function grade(fen,u,h){
  let b=await look(fen); if(!b||(b.lines[0]?.depth||0)<10){ pre.delete(fen); b=await look(fen,false); }
  const g=new Chess(fen); put(g,u); const a=g.isGameOver()?{lines:[]}:await look(g.fen(),false);
  return judge({fen,move:u,before:b.lines,after:a.lines,hist:h,book:inBook(g.fen())});
}
const engineFail=()=>say("Stockfish couldn't start in this browser, so I can't check moves right now. The openings and lessons still work.");
// ---------- pages ----------
const mini=(fen,o='white')=>{ let c=[]; fen.split(' ')[0].split('/').forEach((r,y)=>{ let x=0; for(const ch of r){ if(/\d/.test(ch)) for(let i=0;i<+ch;i++) c.push([x++,y,'']); else c.push([x++,y,(ch<'a'?'w':'b')+ch.toLowerCase()]); } }); if(o==='black') c.reverse(); return `<span class="mini" aria-hidden="true">${c.map(([x,y,p])=>`<i class="${(x+y)%2?'d':'l'}${p?' p-'+p:''}"></i>`).join('')}</span>`; };
const firstLen=c=>c.first.replace(/\d+\./g,'').trim().split(/\s+/).length;
const firstFen=c=>{ const g=new Chess(); for(const s of c.first.replace(/\d+\./g,'').trim().split(/\s+/)) g.move(s); return g.fen(); };
function head(t,sub,back){ $('phead').innerHTML=`${back?`<button class="ic" id="bk" aria-label="Back">${IC.back}</button>`:''}<h1>${esc(t)}${sub?`<small>${esc(sub)}</small>`:''}</h1><button class="ic" id="st" title="Board, pieces and settings" aria-label="Board, pieces and settings">${IC.gear}</button>`; if(back) $('bk').onclick=back; $('st').onclick=settings; }
function reset(o,playing=false){ token++; demo=null; drop(); extra=[]; spots=[]; $('promo').hidden=true; G={nodes:[{fen:START}],at:0,side:'w',mode:'idle',...o}; ori=G.side==='w'?'white':'black'; document.body.classList.toggle('playing',playing); $('coach').hidden=true; $('acts').innerHTML=''; $('ctl').innerHTML=''; $('body').innerHTML=''; bar({cp:20},'w'); drawBoard(); scrollTo(0,0); }
const nav=h=>{ if(location.hash==='#'+h) route(); else location.hash=h; };
function settings(){
  if($('sets')) return $('sets').remove(); const d=document.createElement('div'); d.id='sets';
  const cust=S.set.custom||colours(), on=(a,b)=>a===b?' on':'';
  d.innerHTML=`<h2>Board</h2><div class="sws">${Object.entries({...BOARDS,custom:['My own',...cust]}).map(([k,[n,l,c]])=>`<button class="sw2${on(k,S.set.board)}" data-board="${k}" style="--light:${l};--dark:${c}"><span><i class="l p-bn"></i><i class="d"></i><i class="d"></i><i class="l p-wp"></i></span>${n}</button>`).join('')}</div>
  <div class="cust"><label><input type="color" id="c0" value="${cust[0]}">Light squares</label><label><input type="color" id="c1" value="${cust[1]}">Dark squares</label></div>
  <h2>Pieces</h2><div class="sws">${Object.entries(SETS).map(([k,n])=>`<button class="sw2${on(k,S.set.pieces)}" data-pieces="${k}"><span data-pc="${k}"><i class="l p-wk"></i><i class="d p-bn"></i></span>${n}</button>`).join('')}</div><h2>Other settings</h2>`
  +[['sound','Move sounds'],['bar','Evaluation bar'],['stop','Stop me when I make a mistake against a bot']].map(([k,t])=>`<label class="sw"><input type="checkbox" id="set-${k}" ${S.set[k]?'checked':''}>${t}</label>`).join('')+'<p class="note">Progress is saved in this browser only. Built with <a href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a> and <a href="https://github.com/lichess-org/chessground">chessground</a> (GPL-3.0), chess.js, the Lichess opening names list and <a href="https://github.com/lichess-org/lila/blob/master/COPYING.md">open piece sets shared by Lichess</a>. Not connected to Chess.com.</p>';
  $('body').prepend(d); for(const k in SETS) loadSet(k); $('body').scrollTop=0; if(innerWidth<=1000) scrollTo(0,0);
  const pickB=k=>{ S.set.board=k; save(); look2(); d.querySelectorAll('[data-board]').forEach(b=>b.classList.toggle('on',b.dataset.board===k)); };
  d.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.board){ if(b.dataset.board==='custom') S.set.custom=[$('c0').value,$('c1').value]; pickB(b.dataset.board); } else { S.set.pieces=b.dataset.pieces; save(); look2(); d.querySelectorAll('[data-pieces]').forEach(x=>x.classList.toggle('on',x===b)); } };
  d.oninput=e=>{ if(e.target.type==='color'){ S.set.custom=[$('c0').value,$('c1').value]; const m=d.querySelector('[data-board=custom]'); m.style.setProperty('--light',$('c0').value); m.style.setProperty('--dark',$('c1').value); pickB('custom'); } };
  d.onchange=e=>{ if(e.target.type==='checkbox'){ S.set[e.target.id.slice(4)]=e.target.checked; save(); bar(null); } };
}
// ---------- challenges ----------
const LV=['Easy','Medium','Hard'];
const ckey=x=>hash(x.p.replace(/ /g,''));
// every line gets its own puzzles: two moves from the line itself, then the challenges that share the most moves with it, easy to hard
const SETSP=new Map();
function puzzles(c,li){
  if(!SETSP.has(c.id)){
    const P=c.lines.map(l=>{ const g=new Chess(); return parseLine(c,l).map(m=>({...m,u:uci(g.move(m.san))})); }), out=P.map(()=>[]), all=CHALLENGES[c.id].flatMap((A,lv)=>A.map(x=>({...x,lv})));
    const near=all.map(x=>{ const p=x.p.split(' '), n=P.map(q=>{ let i=0; while(i<p.length&&p[i]===q[i]?.u) i++; return i; }), top=Math.max(...n); return [x,n.flatMap((v,i)=>v===top?[i]:[])]; }).sort((a,b)=>a[1].length-b[1].length);
    for(const[x,at] of near) out[at.reduce((a,i)=>out[i].length<out[a].length?i:a)].push(x);
    const used=new Set(all.map(x=>x.p)), from=firstLen(c);
    P.forEach((q,i)=>{ const own=q.flatMap((m,k)=>k>=from&&(k%2===0)===(c.side==='white')&&m.text?[{s:c.side[0],p:q.slice(0,k).map(y=>y.u).join(' '),a:[m.san],w:m.text,own:1,lv:0}]:[]).filter(x=>!used.has(x.p)); for(const x of new Set([own[Math.floor(own.length/3)],own.at(-1)])) if(x){ used.add(x.p); out[i].push(x); } });
    SETSP.set(c.id,out.map(A=>A.sort((a,b)=>a.lv-b.lv||(b.own||0)-(a.own||0))));
  }
  return SETSP.get(c.id)[li];
}
const isSolved=(c,x)=>!!S.ch[c.id+ckey(x)], solved=(c,li)=>puzzles(c,li).filter(x=>isSolved(c,x)).length, setDone=(c,li)=>solved(c,li)===puzzles(c,li).length;
const learned=(c,li)=>{ const v=S.lines[c.id+'/'+li]; return !!(v?.learn||v?.best); };
function mastery(c){ let a=0,b=0; c.lines.forEach((_,i)=>{ a+=solved(c,i)+(S.lines[c.id+'/'+i]?.best?1:0); b+=puzzles(c,i).length+1; }); return Math.floor(100*a/b); }
const pbar=(t,p)=>`<div class="pb"><b>${t}</b><span><i style="width:${p}%"></i></span></div>`;
const puzzleCards=c=>`<h2>Puzzles</h2><p class="note">Learn a line and its puzzles open. Some are from the line, some are what happens when a player leaves it, and some are from real games. Solve them all and play every line from memory to master this opening.</p>`+c.lines.map((l,i)=>{ const ok=learned(c,i), n=puzzles(c,i).length; return `<button class="card t" data-pz="${i}" ${ok?'':'disabled'}><span><b>${esc(l.name)}</b><small>${ok?`${n} puzzles, easy to hard`:'Learn this line first'}</small></span><span class="done">${setDone(c,i)?'Done':`${solved(c,i)}/${n}`}</span></button>`; }).join('');
const TH={smotheredMate:['The king is boxed in by its own pieces.','A smothered mate: the king was trapped by its own pieces.'],fork:['Look for one move that attacks two things.','That was a fork: one piece attacked two things at once.'],pin:['Look for a piece that is stuck in front of something bigger.','A pin did the work: a piece could not move without losing something bigger.'],skewer:['Look for two pieces standing on one line.','That was a skewer: the front piece moves and the one behind it falls.'],discoveredAttack:['Move one piece to open a line for another.','A discovered attack: moving one piece opened the line for another.'],discoveredCheck:['Move one piece to open a line for another.','A discovered check: moving one piece opened the line for another.'],trappedPiece:['Is there a piece with nowhere to go?','The piece had no safe square left, so it was trapped.'],intermezzo:['Do you have to take back right away?','An in-between move: something stronger first, and the capture could wait.'],deflection:['Which piece is doing an important job? Pull it away.','That pulled a defender away from its job.'],capturingDefender:['Which piece is holding it all together?','You removed the piece that was guarding everything.'],attraction:['Can you drag a piece onto a bad square?','You dragged a piece onto a bad square.'],clearance:['Can you clear a square or a line?','You cleared the way for another piece.'],sacrifice:['Giving something up can be worth it here.','A sacrifice: you gave something up to win more.'],attackingF2F7:['Look at the weak square next to the king, f2 or f7.','The weak square next to the king (f2 or f7) gave way.'],hangingPiece:['Is anything unprotected?','Something was left unprotected, and you took it.'],exposedKing:["The enemy king isn't safe.",'The king was too exposed.'],kingsideAttack:['Go for the king.','You went straight for the king.'],defensiveMove:["You're under pressure. First ask what the threat is.",'A calm defensive move that kept everything together.'],quietMove:["The best move isn't a check or a capture.",'A quiet move that left nothing to be done.']};
const theme=x=>Object.keys(TH).find(k=>x.th?.includes(k)), mateN=x=>+(x.th?.find(t=>/^mateIn\d/.test(t))||'').slice(6);
function challenge(c,li,queue){
  const all=puzzles(c,li); queue=queue||(setDone(c,li)?all.slice():all.filter(x=>!isSolved(c,x))); const x=queue[0], me=colorName(x.s), them=x.s==='w'?'Black':'White';
  const g=new Chess(), nodes=[{fen:g.fen()}]; for(const u of x.p.split(' ')){ const m=put(g,u); nodes.push({san:m.san,uci:u,fen:g.fen()}); }
  const last=nodes.pop(); reset({nodes,side:x.s,mode:'idea'},true); G.at=Math.max(0,nodes.length-2); G.lock=true; const g0=G, start=nodes.length+1; let hints=0, missed=false;
  head(`${LV[x.lv]} puzzle`,`${c.name}: ${c.lines[li].name}`,()=>nav('opening-'+c.id)); boot().catch(()=>{});
  const prog=()=>{ const n=solved(c,li); return pbar(`Puzzle ${Math.min(all.length,setDone(c,li)?all.indexOf(x)+1:n+(G.done&&!missed?0:1))}/${all.length}`,100*n/all.length); };
  const paint=()=>{ $('body').innerHTML=prog()+'<div id="moves"></div>'; drawMoves(); };
  const n=mateN(x), q=x.q||(x.th?(n===1?'Checkmate in one move. Can you find it?':n?`You can force checkmate in ${n} moves. Find the first one.`:x.th.includes('defensiveMove')?'How do you handle it?':"What's the best move?"):x.own?'What does your line play here?':`How does ${me} continue?`);
  const lastArrow=()=>{ const u=node().uci; extra=u?[[u.slice(0,2),u.slice(2,4),'blue']]:[]; drawBoard(); };
  const show=(t,b)=>{ lastArrow(); say(`<div class="tm"><i class="${x.s}"></i>${me} to move</div><p>${them} just played <strong>${esc(node().san)}</strong> (blue arrow).</p>${t}`); acts([['Hint',hint],['Replay last move',replay],missed&&['Show the answer',answer]]); };
  const ask=()=>show(esc(q)), cont=()=>show('<strong>Good. Keep going.</strong> What now?');
  async function replay(){ if(G.lock||demo||G.done) return; go(G.nodes.length-1); G.lock=true; go(G.at-1); await wait(650); if(g0!==G) return; go(G.nodes.length-1); G.lock=false; step()?cont():ask(); }
  const step=()=>G.nodes.length-start, back=()=>{ if(demo) endDemo(); G.lock=false; pop(1); step()?cont():ask(); };
  function hint(){ if(G.done||demo||G.lock) return; go(G.nodes.length-1); const m=new Chess(node().fen).move(x.a[step()]), t=theme(x); if(!hints&&t&&!step()){ hints=1; say(`<strong>Hint.</strong> ${esc(TH[t][0])}`); return; } missed=true; if(hints<2){ hints=2; spots=[m.from]; say(`Look at this ${ {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[m.piece] }. Press hint again to see the move.`); } else { extra=[[m.from,m.to,'green']]; say(`Play <strong>${esc(m.san)}</strong>.`); } drawBoard(); }
  function answer(){ hints=2; hint(); }
  const why=()=>{ if(x.w) return x.w; const t=theme(x), f=G.nodes[start-1].fen, p=purpose(f,uci(new Chess(f).move(x.a[0]))); return `${n?'Checkmate! ':''}${t?TH[t][1]:n?'':p?`${x.a[0]}: ${p}.`:'That was the best move here.'}`; };
  function done(extraText=''){
    G.done=true; G.lock=true; beep(660,.12); setTimeout(()=>beep(880,.2),130); extra=[]; if(!missed){ S.ch[c.id+ckey(x)]=1; save(); } drawBoard(); paint();
    const rest=queue.slice(1); if(missed) rest.push(x);
    say(`<strong>${missed?'Got there.':'Correct!'}</strong> ${extraText}${esc(why())}${missed?' <br>This one will come back at the end, so you can solve it without help.':''}${x.g?`<br><small>From a <a href="https://lichess.org/${x.g}" target="_blank" rel="noopener">real game</a> between players rated about ${x.e}. Puzzle rating ${x.r}.</small>`:''}`);
    acts([rest.length?['Next puzzle',()=>challenge(c,li,rest),1]:['Continue',finish,1]]);
  }
  function finish(){
    reset({side:c.side[0]},true); G.nodes=[{fen:firstFen(c)}]; drawBoard(); head(c.name,'',()=>nav('opening-'+c.id)); $('body').innerHTML=pbar(`${mastery(c)}% mastered`,mastery(c)); beep(660,.12); setTimeout(()=>beep(990,.3),130);
    const best=S.lines[c.id+'/'+li]?.best, nx=nextUp(c), m=mastery(c)===100;
    say(m?`<strong>You've mastered the ${esc(c.name)}!</strong> You know every line and solved every puzzle, as White and as Black.`:`<strong>All the puzzles for ${esc(c.lines[li].name)} are solved!</strong> ${best?'You know this line well.':'Now play the line from memory, without my arrows.'}`);
    acts([!best?['Play it from memory',()=>drill(c,li,false),1]:nx&&[nx[0],nx[1],1],['Back to '+c.name,()=>nav('opening-'+c.id),m]]);
  }
  G.onView=()=>{ if(G.done||!tip()||G.lock) return; step()?cont():ask(); };
  G.onMove=async u=>{
    const k=step(), fen=node().fen, h=hist(), want=uci(new Chess(fen).move(x.a[k])); push(u);
    const right=async()=>{ if(k+1>=x.a.length) return done(); G.lock=true; drawBoard(); say('<strong>Good.</strong>'); acts([]); await wait(600); if(g0!==G) return; push(uci(new Chess(node().fen).move(x.a[k+1]))); G.lock=false; hints=Math.min(hints,1); drawBoard(); cont(); };
    if(u===want) return right();
    const played=node(); if(new Chess(played.fen).isCheckmate()) return done();
    G.lock=true; drawBoard(); acts([]); say(`Let me check ${esc(played.san)}…`); let r=null; try{ r=await grade(fen,u,h); }catch{} if(g0!==G||G.nodes.at(-1)!==played) return;
    if(r&&['best','excellent'].includes(r.cls)&&!n) return done(`${esc(played.san)} is just as strong as ${esc(x.a[k])}. `);
    const fine=r&&['good','book'].includes(r.cls)&&!n; if(!fine) missed=true; beep(150,.18,.2,'sawtooth');
    if(fine) say(x.own?`<strong>${esc(played.san)} is playable,</strong> but your line uses a different move. Look again.`:`<strong>${esc(played.san)} is playable,</strong> but there's a better move here. Look again.`);
    else if(!r) say('Not this one. Look again.');
    else if(r.showBest||n) say(`<strong>${esc(played.san)} isn't it.</strong> There's something much stronger.`);
    else { r={...r,text:r.text.replace(/ Better was .*$/,'')}; extra=r.arrows.filter(a=>a[2]==='red'); drawBoard(); sayRes(r); }
    const btns=()=>acts([['Try again',back,1],!fine&&!n&&r?.line&&!r.showBest&&['Show me why',()=>showLine(r.line.fen,r.line.pv,btns,'Watch what happens next.')]]); btns(); const ex=extra; loose(); extra=ex; drawArrows();
  };
  controls(); paint(); say(`<div class="tm"><i class="${x.s}"></i>${me} to move</div>Watch the last moves.`);
  (async()=>{ await wait(600); if(g0!==G) return; if(!tip()){ go(G.nodes.length-1); await wait(750); if(g0!==G) return; go(G.nodes.length-1); } G.nodes.push(last); G.at=G.nodes.length-1; G.lock=false; moveSound(last.san); drawMoves(); ask(); look(last.fen).catch(()=>{}); })();
}
// what to do next in an opening: learn a line, do its puzzles, play it from memory
function nextUp(c,skip=-1){ for(let i=0;i<c.lines.length;i++){ if(i===skip) continue; if(!learned(c,i)) return ['Learn the next line',()=>drill(c,i,true)]; if(!setDone(c,i)) return ['Puzzles: '+c.lines[i].name,()=>challenge(c,i)]; if(!S.lines[c.id+'/'+i]?.best) return ['From memory: '+c.lines[i].name,()=>drill(c,i,false)]; } }
function openings(){
  reset({}); head('Openings','Learn a line, then play it from memory'); const n=due();
  const sec=s=>`<h2>${s==='white'?'Play as White':'Play as Black'}</h2>`+COURSES.filter(c=>c.side===s).map(c=>{ const p=mastery(c); return `<button class="card" data-c="${c.id}">${mini(firstFen(c),c.side)}<span><b>${esc(c.name)}</b><small>${esc(c.sum)}</small></span><span class="done">${p===100?'Mastered':p?p+'%':`<small>${c.level}</small>`}</span></button>`; }).join('');
  $('body').innerHTML=(n.length?`<button class="btn go" id="rev" style="width:100%">Review ${n.length} line${n.length>1?'s':''} due today</button>`:'')+sec('white')+sec('black');
  $('body').querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>nav('opening-'+b.dataset.c)); if(n.length) $('rev').onclick=()=>{ const[c,i]=n[0].split('/'); drill(COURSES.find(x=>x.id===c),+i,false); };
}
function course(c){
  reset({side:c.side[0]}); G.nodes=[{fen:firstFen(c)}]; drawBoard(); head(c.name,`${c.first}  (${c.side==='white'?'White':'Black'})`,()=>nav('openings'));
  $('body').innerHTML=`${pbar(`${mastery(c)}% mastered`,mastery(c))}<p>${esc(c.sum)}</p><h2>The plan</h2><ul class="plan">${c.plan.map(p=>`<li>${esc(p)}</li>`).join('')}</ul><h2>Lines</h2>`+c.lines.map((l,i)=>{ const v=S.lines[c.id+'/'+i]||{}; return `<button class="card t" data-l="${i}"><span><b>${esc(l.name)}</b><small>${Math.ceil(l.pgn.replace(/\{[^}]*\}/g,'').trim().split(/\s+/).length/2)} moves</small></span><span class="done">${v.best?'Know it':v.learn?'Learned':''}</span></button>`; }).join('')+puzzleCards(c)+`<button class="btn" id="pb" style="width:100%">Play a bot from this opening</button>`;
  $('body').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>drill(c,+b.dataset.l,true)); $('pb').onclick=()=>startPlay(c.side[0],firstFen(c),c); $('body').querySelectorAll('[data-pz]').forEach(b=>b.onclick=()=>challenge(c,+b.dataset.pz));
}
// ---------- learn and practise a line ----------
function drill(c,li,learn){
  const L=c.lines[li], mv=parseLine(c,L), id=c.id+'/'+li; reset({side:c.side[0],mode:learn?'learn':'drill',miss:0},true);
  head(L.name,`${c.name}: ${learn?'learning':'from memory'}`,()=>nav('opening-'+c.id)); $('body').innerHTML='<div id="moves"></div>';
  controls([['hint','Hint',hint]]); boot().catch(()=>{});
  const mine=()=>turn(G.nodes.at(-1).fen)===G.side, want=()=>mv[G.nodes.length-1]; let said='';
  function hint(){ const w=want(); if(!w||!mine()||demo) return; go(G.nodes.length-1); const m=new Chess(node().fen).move(w.san); if(spots.length){ extra=[[m.from,m.to,'green']]; say(`Play <strong>${esc(w.san)}</strong>. ${esc(w.text)}`); } else { spots=[m.from]; if(!learn) G.miss++; say(`It's this ${ {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[m.piece] }. Press hint again to see where it goes.`); } drawBoard(); }
  function ask(){
    const w=want(); if(!w) return finish(); acts([]);
    if(!mine()) return reply();
    if(learn){ const m=new Chess(node().fen).move(w.san); extra=[[m.from,m.to,'green']]; drawBoard(); say(`${said?`<p>${esc(said)}</p>`:''}<strong>Play ${esc(w.san)}.</strong> ${esc(w.text)}`); }
    else say(`${said?`<p>${esc(said)}</p>`:''}<strong>Your move.</strong> What do we play here?`);
    said=''; const g=G,f=node().fen; look(f).then(l=>{ if(l&&g===G&&node().fen===f) bar(l.lines[0],turn(f)); }).catch(()=>{});
  }
  async function reply(){ G.lock=true; const my=token, g=G; await wait(550); if(g!==G||my!==token) return; go(G.nodes.length-1); const w=want(), m=new Chess(node().fen).move(w.san); push(uci(m)); said=w.text?`${m.san}. ${w.text}`:''; G.lock=false; drawBoard(); ask(); }
  G.onView=()=>{ const i=G.at; if(G.stuck) return; if(tip()) return ask(); say(i?`<strong>${esc(node().san)}</strong> ${esc(mv[i-1]?.text||'')}`:'The start.'); };
  G.onMove=async u=>{
    const w=want(), fen=node().fen, m=new Chess(fen).move(w.san), h=hist();
    if(u===uci(m)){ push(u); beep(700,.08); if(!learn) said=''; if(G.nodes.length-1>=mv.length) return finish(); return ask(); }
    const g=G; G.miss++; G.lock=true; push(u); beep(150,.18,.2,'sawtooth'); const played=node(); say(`Let me check ${esc(played.san)}…`); acts([]);
    let r=null; try{ r=await grade(fen,u,h); }catch{} if(g!==G||G.nodes.at(-1)!==played) return;
    const again=()=>{ if(demo) endDemo(); G.lock=false; pop(1); if(!learn) spots=[]; ask(); };
    const ok=r&&['best','excellent','good','book'].includes(r.cls);
    const showBtns=()=>acts([['Try again',again,1],...(r&&!ok?whyBtns(r,showBtns):[])]);
    if(!r) say(`This line plays <strong>${esc(learn?w.san:'something else')}</strong> here. Try again.`);
    else if(ok){ say(`<strong>${esc(played.san)} is playable</strong>, so it isn't a mistake. But this line uses a different idea. ${learn?`We play ${esc(w.san)}: ${esc(w.text)}`:'Try to remember it.'}`); }
    else { played.res=r; extra=r.arrows.filter(a=>learn||a[2]!=='green'); drawBoard(); drawMoves(); sayRes(learn?r:{...r,text:r.text.replace(/ Better was .*$/,'')}); }
    showBtns(); loose(); drawMoves();
  };
  function finish(){
    G.lock=true; G.done=true; const v=S.lines[id]||(S.lines[id]={}); const clean=!G.miss; beep(660,.12); setTimeout(()=>beep(880,.2),130);
    if(learn) v.learn=1; else if(clean){ v.best=1; v.step=Math.min(5,(v.step||0)+1); v.due=today()+[1,1,3,7,14,30][v.step]; } else { v.step=0; v.due=today()+1; } save();
    G.onView=()=>{ if(tip()) return finMsg(); const i=G.at; say(i?`<strong>${esc(node().san)}</strong> ${esc(mv[i-1]?.text||'')}`:'The start.'); }; finMsg(); drawBoard();
  }
  function finMsg(){
    const clean=!G.miss, pz=!setDone(c,li), nx=nextUp(c,li);
    say(learn?`<strong>That's the whole line.</strong> ${esc(mv.at(-1).text)}<br>${pz?`Now try ${puzzles(c,li).length-solved(c,li)} puzzles from this line.`:'Now play it without my arrows. That is what makes it stick.'}`:clean?`<strong>Perfect, no mistakes.</strong> I'll bring this line back in a few days so you don't forget it.`:`<strong>Done, with ${G.miss} slip${G.miss>1?'s':''}.</strong> Go again until it feels automatic.`);
    acts([pz&&(learn||clean)&&['Start the puzzles',()=>challenge(c,li),1],learn||!clean?['Play it from memory',()=>drill(c,li,false),!(pz&&learn)]:!pz&&(nx?[nx[0],nx[1],1]:['Back to '+c.name,()=>nav('opening-'+c.id),1]),['Play on against a bot',()=>startPlay(c.side[0],G.nodes[0].fen,c,G.nodes.slice(1).map(n=>n.uci))]]);
  }
  drawMoves(); ask();
}
// ---------- ideas ----------
function ideas(){ reset({}); head('Ideas','Short lessons you solve on the board'); $('body').innerHTML=IDEAS.map(g=>`<h2>${esc(g.group)}</h2>`+g.lessons.map(l=>`<button class="card" data-l="${l.id}">${mini(l.steps[0].fen,turn(l.steps[0].fen)==='w'?'white':'black')}<span><b>${esc(l.name)}</b><small>${l.steps.length} exercise${l.steps.length>1?'s':''}</small></span><span class="done">${S.ideas[l.id]?'Done':''}</span></button>`).join('')).join(''); $('body').querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>nav('idea-'+b.dataset.l)); }
function idea(l,si=0){
  const s=l.steps[si]; reset({nodes:[{fen:s.fen}],side:turn(s.fen),mode:'idea'},true); head(l.name,`Exercise ${si+1} of ${l.steps.length}`,()=>nav('ideas')); $('body').innerHTML='<div id="moves"></div>'; controls([['hint','Hint',hint]]);
  const intro=()=>say(`${si===0?`<p>${esc(l.text)}</p>`:''}<strong>${esc(s.ask)}</strong>`); let hints=0;
  function hint(){ if(G.done||demo||!tip()) return; const m=new Chess(node().fen).move(s.sol[G.nodes.length-1]); if(!hints++&&G.nodes.length===1) say(`<strong>Hint.</strong> ${esc(s.hint)}`); else { extra=[[m.from,m.to,'green']]; drawBoard(); } }
  function win1(t=s.why){ G.done=true; G.lock=true; drawBoard(); beep(660,.12); setTimeout(()=>beep(880,.2),130); say(`<strong>Yes!</strong> ${esc(t)}`); const more=si+1<l.steps.length; if(!more){ S.ideas[l.id]=1; save(); }
    const all=IDEAS.flatMap(g=>g.lessons), nx=all[all.indexOf(l)+1]; acts([more?['Next exercise',()=>idea(l,si+1),1]:nx?['Next: '+nx.name,()=>nav('idea-'+nx.id),1]:['Back to ideas',()=>nav('ideas'),1],['Do it again',()=>idea(l,si)]]); }
  G.onView=()=>{ if(tip()&&!G.done&&G.nodes.length===1) intro(); };
  G.onMove=async u=>{
    const g=G, k=G.nodes.length-1, fen=node().fen, h=hist(), sol=uci(new Chess(fen).move(s.sol[k])), alt=k?[]:(s.alt||[]).map(a=>uci(new Chess(fen).move(a)));
    push(u); if(alt.includes(u)) return win1(`That works too. ${s.why}`);
    if(u===sol){ if(k+1>=s.sol.length) return win1(); G.lock=true; drawBoard(); say('Good. Keep going.'); await wait(600); if(g!==G) return; push(uci(new Chess(node().fen).move(s.sol[k+1]))); G.lock=false; drawBoard(); say('<strong>Finish it.</strong> What now?'); return; }
    G.lock=true; drawBoard(); say(`Let me check ${esc(node().san)}…`); const played=node(); let r=null; try{ r=await grade(fen,u,h); }catch{} if(g!==G||G.nodes.at(-1)!==played) return;
    const again=()=>{ if(demo) endDemo(); G.lock=false; pop(1); if(G.nodes.length===1) intro(); else say('<strong>Finish it.</strong> What now?'); acts([]); };
    if(new Chess(node().fen).isCheckmate()||(r&&k>0&&['best','excellent'].includes(r.cls))) return win1(`That works too. ${s.why}`);
    if(r&&!['best','excellent','good','book'].includes(r.cls)){ r={...r,text:r.text.replace(/ Better was .*$/,'')}; extra=r.arrows.filter(a=>a[2]==='red'); drawBoard(); if(r.showBest) say(`Not this time. There is something stronger.`); else sayRes(r); } else say(`${esc(played.san)} is a decent move, but it isn't the idea we're practising. Look again.`);
    const btns=()=>acts([['Try again',again,1],r?.line&&!['best','excellent','good','book'].includes(r.cls)&&!r.showBest&&['Show me why',()=>showLine(r.line.fen,r.line.pv,btns,'Watch what happens next.')]]); btns(); const ex=extra; loose(); extra=ex; drawArrows();
  };
  drawMoves(); intro();
}
// ---------- long mates ----------
const mates=setup({$,esc,wait,S,save,mini,head,reset,say,acts,controls,push,pop,go,drawBoard,drawMoves,pbar,nav,beep,put,uci,turn,colorName,search,boot,showLine,endDemo,G:()=>G,demo:()=>demo,explore:o=>explore(o),loose,mark:(sq,ar=[])=>{ spots=sq; extra=ar; drawBoard(); }});
// ---------- bots ----------
const BOTS=[{e:'🐣',n:'Pip',r:'about 400',T:230,wild:.16,d:3},{e:'🦊',n:'Rusty',r:'about 800',T:120,wild:.06,d:5},{e:'🐺',n:'Greta',r:'about 1200',T:55,wild:.015,d:7},{e:'🦉',n:'Olive',r:'about 1500',elo:1500},{e:'🐉',n:'Drake',r:'about 1900',elo:1900},{e:'🤖',n:'Stockfish',r:'full power'}];
async function botMove(fen){
  const b=BOTS[S.bot]; if(b.elo) return (await search(fen,{elo:b.elo,ms:500})).best; if(!b.T) return (await search(fen,{ms:900})).best;
  const all=new Chess(fen).moves({verbose:true}); if(Math.random()<b.wild) return uci(all[Math.floor(Math.random()*all.length)]);
  const{lines}=await search(fen,{mpv:8,depth:b.d}), top=score(lines[0]), w=lines.map(l=>Math.exp(-(top-Math.max(-2000,Math.min(2000,score(l))))/b.T)); let r=Math.random()*w.reduce((a,x)=>a+x,0); for(let i=0;i<w.length;i++) if((r-=w[i])<=0) return lines[i].pv[0]; return lines[0].pv[0];
}
let pick={side:'w',from:''};
function playPage(){
  reset({}); head('Play with the coach','I explain your mistakes as you go');
  $('body').innerHTML=(S.game?`<button class="btn go" id="res" style="width:100%">Continue your game</button>`:'')+`<h2>Opponent</h2><div class="bots">${BOTS.map((b,i)=>`<button data-b="${i}" class="${i===S.bot?'on':''}"><u>${b.e}</u>${b.n}<small>${b.r}</small></button>`).join('')}</div><h2>You play</h2><div class="seg" id="sd">${[['w','White'],['b','Black'],['r','Random']].map(([k,t])=>`<button data-s="${k}" class="${k===pick.side?'on':''}">${t}</button>`).join('')}</div><h2>Start from</h2><select id="from" aria-label="Start from"><option value="">The normal start</option>${COURSES.map(c=>`<option value="${c.id}">${esc(c.name)} (${c.side==='white'?'White':'Black'})</option>`).join('')}</select><p></p><button class="btn go" id="pl" style="width:100%">Play</button><p class="note" style="margin-top:12px">Bot ratings are rough guesses, not official ratings.</p>`;
  $('from').value=pick.from; $('body').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{ S.bot=+b.dataset.b; save(); $('body').querySelectorAll('[data-b]').forEach(x=>x.classList.toggle('on',x===b)); });
  $('sd').onclick=e=>{ const k=e.target.dataset.s; if(!k) return; pick.side=k; $('sd').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===e.target)); }; $('from').onchange=e=>{ pick.from=e.target.value; const c=COURSES.find(x=>x.id===pick.from); if(c) $('sd').querySelector(`[data-s=${c.side[0]}]`).click(); };
  $('pl').onclick=()=>{ const c=COURSES.find(x=>x.id===pick.from), sd=pick.side==='r'?(Math.random()<.5?'w':'b'):pick.side; if(!c) return startPlay(sd,START); const g=new Chess(); startPlay(sd,START,c,c.first.replace(/\d+\./g,'').trim().split(/\s+/).map(x=>uci(g.move(x)))); };
  if(S.game) $('res').onclick=()=>{ const s=S.game; S.bot=s.bot; startPlay(s.side,s.fen,null,s.moves); };
}
function startPlay(side,fen,c,moves=[]){
  reset({nodes:[{fen}],side,mode:'play'},true); for(const u of moves){ const g=new Chess(G.nodes.at(-1).fen), m=put(g,u); G.nodes.push({san:m.san,uci:u,fen:g.fen()}); } G.at=G.nodes.length-1;
  head('Game with '+BOTS[S.bot].n,c?.name||'',()=>nav('play')); $('body').innerHTML='<div id="moves"></div>'; controls([['undo','Take back',back],['hint','Hint',hint],['threat','What is the threat?',threat]]);
  const keep=()=>{ S.game={side,fen,bot:S.bot,moves:G.nodes.slice(1).map(n=>n.uci)}; save(); }, mine=()=>turn(G.nodes.at(-1).fen)===side; let hinted='', checking=false;
  const over=()=>{ const g=new Chess(G.nodes.at(-1).fen); if(!g.isGameOver()&&!repeated()) return false; G.lock=true; G.done=true; S.game=null; save(); const w=g.isCheckmate(), me=w&&!mine(); say(`<strong>${w?(me?'Checkmate, you win!':'Checkmate. '+BOTS[S.bot].n+' wins.'):g.isStalemate()?'Stalemate: no legal moves, so it is a draw.':'The game is a draw.'}</strong> Let's look at what mattered.`); acts([['See the review',review,1],['Play again',()=>startPlay(side,fen,c,moves)]]); return true; };
  const idle=()=>acts([['Resign and review',()=>{ S.game=null; save(); G.lock=true; review(); }]]);
  function back(){ if(demo) endDemo(); if(G.busy||G.nodes.length<2) return; G.lock=false; checking=false; token++; const n=mine()?2:1; if(G.nodes.length-n<1) return; pop(n); keep(); say('Taken back. Have another look.'); idle(); look(node().fen); }
  async function hint(){ if(!mine()||demo||G.lock) return; go(G.nodes.length-1); const f=node().fen; say('Let me look…'); let b; try{ b=(await look(f,false)).lines[0].pv[0]; }catch{ return engineFail(); } if(node().fen!==f||demo) return; const p=new Chess(f).get(b.slice(0,2)); if(hinted===f){ extra=[[b.slice(0,2),b.slice(2,4),'green']]; spots=[]; say(`Try <strong>${esc(walk(f,[b])[0].san)}</strong>: ${esc(purpose(f,b)||'it improves your position')}.`); } else { hinted=f; spots=[b.slice(0,2)]; const t=walk(f,[b])[0]; say(`${t.captured?'There is something to take. ':tactic(t)?'There is a tactic here. ':''}Look at this ${ {p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[p.type] }. Press hint again for the move.`); } drawBoard(); }
  async function threat(){ if(demo||!mine()||G.lock) return; go(G.nodes.length-1); const f=node().fen, p=f.split(' '); if(new Chess(f).inCheck()) return say('You are in check. Deal with that first.'); p[1]=p[1]==='w'?'b':'w'; p[3]='-'; const nf=p.join(' '); let r; try{ new Chess(nf); r=await search(nf,{depth:11,ms:700}); }catch{ return say("I can't work that out in this position."); } if(node().fen!==f||demo) return; const l=r.lines[0]; if(!l) return; const m=walk(nf,l.pv)[0], now=(await look(f,false))?.lines[0], gain=win(score(l))-win(-score(now)); extra=[[m.from,m.to,'red']]; drawBoard(); say(gain>12?`<strong>Watch out for ${esc(m.san)}.</strong> If you did nothing, ${colorName(m.color)} would play it: ${esc(purpose(nf,l.pv[0]).replace(/\byour\b/g,'their')||'it improves their position')}.`:`No big threat right now. ${colorName(m.color)} would like to play ${esc(m.san)}. Use the time to improve your worst piece.`); }
  async function bot(){ if(over()) return; const g=G,my=token,f=G.nodes.at(-1).fen; G.busy=true; let u; try{ [u]=await Promise.all([botMove(f),wait(450)]); }catch{ G.busy=false; return engineFail(); } if(g!==G) return; G.busy=false; if(my!==token||G.nodes.at(-1).fen!==f){ return; } go(G.nodes.length-1); push(u); keep(); if(over()) return; idle(); const l=await look(node().fen); if(g===G&&l&&tip()) bar(l.lines[0],turn(node().fen)); if(cg.state.premovable.current) cg.playPremove(); }
  G.onView=()=>{ const n=node(); if(n.res){ extra=n.res.arrows.slice(); sayRes(n.res); if(['best','excellent','good','book'].includes(n.res.cls)) extra=[]; drawBoard(); } else if(tip()&&mine()) say('Your move.'); };
  G.onMove=async u=>{
    const g=G, f=node().fen, h=hist(); push(u); keep(); const n=node(), my=token; G.busy=true; checking=true; acts([]); say(`Checking ${esc(n.san)}…`); let r; try{ r=await grade(f,u,h); }catch{ if(g===G){ G.busy=false; engineFail(); bot(); } return; } if(g!==G) return; G.busy=false; if(my!==token) return;
    n.res=r; if(r.ev) bar(r.ev,turn(n.fen)); const bad=['mistake','blunder','miss'].includes(r.cls); drawMoves();
    if(bad||r.cls==='inaccuracy') beep(150,.18,.2,'sawtooth');
    if(over()) return; extra=bad||r.cls==='inaccuracy'?r.arrows:[]; drawBoard(); sayRes(r);
    if(bad&&S.set.stop){ G.lock=true; const b=()=>acts([['Take it back',()=>{ if(demo) endDemo(); back(); },1],...whyBtns(r,b),['Keep going',()=>{ if(demo) endDemo(); G.lock=false; extra=[]; bot(); }]]); b(); } else { await wait(bad||r.cls==='inaccuracy'?900:0); if(g===G&&my===token) bot(); }
  };
  async function review(){
    const g=G; G.mode='review'; G.done=false; G.busy=false; token++; go(G.nodes.length-1); acts([]); drawBoard();
    for(let i=1;i<G.nodes.length;i++){ const n=G.nodes[i]; if(n.res) continue; say(`Checking move ${i} of ${G.nodes.length-1}…`); try{ G.at=i-1; const h=hist(); G.at=G.nodes.length-1; n.res=await grade(G.nodes[i-1].fen,n.uci,h); }catch{ return engineFail(); } if(g!==G) return; drawMoves(); }
    summary(side);
  }
  keep(); drawMoves(); drawBoard(); boot().then(()=>{ if(!mine()) bot(); else look(G.nodes.at(-1).fen); }).catch(engineFail);
  say(c&&moves.length?`You're in the ${esc(c.name)}. Remember the plan: ${esc(c.plan.map(x=>x[0].toLowerCase()+x.slice(1)).join('; '))}.`:mine()?'Good luck! Take your time. I will speak up if something goes wrong.':'Good luck! Your opponent starts.'); idle();
}
function summary(side){
  const mineN=G.nodes.slice(1).map((n,i)=>({n,i:i+1})).filter(({i})=>!side||turn(G.nodes[i-1].fen)===side), c={}; mineN.forEach(({n})=>c[n.res.cls]=(c[n.res.cls]||0)+1);
  const good=(c.best||0)+(c.excellent||0)+(c.good||0)+(c.book||0), bad=mineN.filter(({n})=>['mistake','blunder','miss','inaccuracy'].includes(n.res.cls)).sort((a,b)=>b.n.res.loss-a.n.res.loss).slice(0,5);
  const d=document.createElement('div'); d.innerHTML=`<div class="sum"><div><b>${good}</b><span>good moves</span></div><div><b>${c.inaccuracy||0}</b><span>inaccuracies</span></div><div><b>${(c.mistake||0)+(c.blunder||0)+(c.miss||0)}</b><span>mistake${(c.mistake||0)+(c.blunder||0)+(c.miss||0)===1?'':'s'}</span></div></div>`; $('body').prepend(d);
  G.done=true; drawBoard(); controls(); const visit=i=>{ if(demo) endDemo(); if(G.at!==i){ go(i); } else G.onView(); };
  G.onView=()=>{ const r=node().res; if(!r) return say('The start.'); const ok=['best','excellent','good','book'].includes(r.cls); extra=ok?[]:r.arrows.slice(); drawBoard(); if(r.ev) bar(r.ev,turn(node().fen)); sayRes(r); const k=bad.findIndex(b=>b.i>G.at), b=()=>acts([...(ok?[]:whyBtns(r,b)),['Next mistake',()=>{ const l=bad.map(x=>x.i).sort((x,y)=>x-y); visit(l.find(x=>x>G.at)||l[0]); },1]].filter(x=>x[0]!=='Next mistake'||bad.length>1)); b(); };
  say(bad.length?`<strong>${bad.length===1?'One move':`${bad.length} moves`} cost you the most.</strong> Let's go through ${bad.length===1?'it':'them'}.`:'<strong>No real mistakes. Great game.</strong>'); acts([bad.length&&['Show my biggest mistake',()=>visit(bad[0].i),1],['New game',()=>nav('play')]]);
}
// ---------- free board ----------
function explore(L){
  L=L?.nodes?L:null; reset({mode:'explore',...(L?{nodes:L.nodes.slice(),side:L.side}:{})},true); if(L) G.at=L.at; L?head(L.title,L.sub,L.back):head('Analysis board','Move both sides and see what Stockfish thinks'); let run=0;
  $('body').innerHTML=`<div class="lines" id="pv"${L&&!L.lines?' hidden':''}></div><div id="moves"></div><div${L?' hidden':''}><h2>Check one of your games</h2><p class="note">Paste the moves (PGN) of a game, or a position (FEN).</p><textarea id="pgn" rows="3" aria-label="PGN or FEN"></textarea><div class="seg" style="margin-top:8px"><button id="ld">Load it</button><button id="rs">Clear the board</button></div><p id="er" role="status"></p></div>`;
  controls(); const acts2=l=>acts([...l,L&&[L.label,L.back]]); if(L){ if(L.ori&&L.ori!==ori) flip(); drawBoard(); }
  async function think(){ const me=++run, f=node().fen, g=new Chess(f), t=turn(f); if(G.mode!=='explore') return; if(g.isGameOver()){ $('pv').innerHTML=''; return say(g.isCheckmate()?'<strong>Checkmate.</strong>':'<strong>Draw.</strong>'); }
    drop(); const show=ls=>{ if(me!==run||G.mode!=='explore'||!$('pv')) return; bar(ls[0],t); $('pv').innerHTML=ls.map((l,i)=>`<button data-k="${i}"><b class="${score(l)*(t==='w'?1:-1)<0?'n':''}">${evalText(l,t)}</b><span>${walk(f,l.pv,7).map(m=>esc(m.san)).join(' ')}</span></button>`).join(''); $('pv').querySelectorAll('button').forEach(b=>b.onclick=()=>G.onMove(ls[b.dataset.k].pv[0])); };
    let r; try{ r=await search(f,{mpv:3,depth:18,ms:2500,bg:true,on:show}); }catch{ return engineFail(); } if(!r||me!==run) return; show(r.lines); if(r.lines[0]?.depth>=12) pre.set(f,Promise.resolve(r)); }
  const mateSay=()=>{ const n=node(), m=n.mate, f=n.fen; if(!m) return false; const by=colorName(turn(f)), ms=walk(f,m.pv,20); say(`<strong>${n.holds?`${esc(n.san)} holds out longest, but it's still mate${m.mate===1?'':` in ${m.mate}`}.`:`${esc(n.san)} runs into mate${m.mate===1?'':` in ${m.mate}`}.`}</strong> ${by} plays <strong>${esc(ms[0].san)}</strong>${ms.length>1?` and it can't be stopped.`:'.'}`); const b=()=>acts2([['Show me why',()=>showLine(f,m.pv,b,'Watch what happens next.'),1],['Take it back',()=>go(G.at-1)]]); b(); return true; };
  G.onView=()=>{ if(L&&mateSay()) return think(); const r=node().res; if(r){ sayRes(r); const ok=['best','excellent','good','book'].includes(r.cls); extra=ok?[]:r.arrows.slice(); drawBoard(); const b=()=>acts2(ok?[]:whyBtns(r,b)); b(); } else { acts2([]); say(L?'<strong>Move either colour.</strong> Step to any point with the arrows and play what you\'re wondering about.':'Move any piece. I will tell you what I think of it.'); } think(); };
  G.onMove=async u=>{ const g=G, f=node().fen, h=hist(); run++; if(G.at<G.nodes.length-1&&G.nodes[G.at+1].uci===u) return go(G.at+1); push(u); const n=node(); acts2([]); say(`Checking ${esc(n.san)}…`); try{ if(L&&!new Chess(n.fen).isGameOver()){ const e=await search(n.fen,{depth:22,ms:1500}); if(e?.lines[0]?.mate>0) { n.mate=e.lines[0]; const b=(await look(f,false))?.lines[0]; n.holds=n.mate.mate>1&&b?.mate<0&&n.mate.mate>=-b.mate; } } if(!n.mate) n.res=await grade(f,u,h); }catch{ return engineFail(); } if(g!==G) return; drawMoves(); if(node()===n) G.onView(); };
  $('rs').onclick=()=>explore(); $('ld').onclick=()=>{ const t=$('pgn').value.trim(), er=$('er'); er.textContent=''; if(!t) return; let g; try{ g=new Chess(t); G.nodes=[{fen:g.fen()}]; }catch{ try{ g=new Chess(); g.loadPgn(t); const h=g.history({verbose:true}); if(!h.length) throw 0; G.nodes=[{fen:h[0].before},...h.map(m=>({san:m.san,uci:uci(m),fen:m.after}))]; }catch{ er.textContent="I couldn't read that. Copy the whole PGN text or a FEN and try again."; return; } }
    G.at=0; extra=[]; drawBoard(); drawMoves(); G.onView(); if(G.nodes.length>1) acts([['Explain every move',async()=>{ const g0=G; run++; drop(); G.mode='review'; G.done=false; $('pv').innerHTML=''; for(let i=1;i<G.nodes.length;i++){ say(`Checking move ${i} of ${G.nodes.length-1}…`); G.at=i-1; const h=hist(); try{ G.nodes[i].res=await grade(G.nodes[i-1].fen,G.nodes[i].uci,h); }catch{ return engineFail(); } if(g0!==G) return; G.at=i; drawBoard(); drawMoves(); } summary(null); },1]]); };
  drawMoves(); G.onView();
}
// ---------- routing ----------
const NAV=[['openings','Openings','book'],['ideas','Ideas','idea'],['mates','Mates','king'],['play','Play','play'],['explore','Analysis','look']];
function route(){ const h=location.hash.slice(1)||'openings', on=h.startsWith('opening')?'openings':h.startsWith('idea')?'ideas':h.startsWith('mate')?'mates':h; $('nav').innerHTML=NAV.map(([k,t,i])=>`<a href="#${k}" class="${k===on?'on':''}" ${k===on?'aria-current="page"':''}>${IC[i]}${t}</a>`).join('');
  $('nav').querySelectorAll('a').forEach(a=>a.onclick=e=>{ e.preventDefault(); nav(a.getAttribute('href').slice(1)); });
  const c=COURSES.find(x=>'opening-'+x.id===h), l=IDEAS.flatMap(g=>g.lessons).find(x=>'idea-'+x.id===h), mt=COMBOS.find(x=>'mate-'+x.id===h); c?course(c):l?idea(l):mt?mates.solve(mt):h.startsWith('mate')?mates.list():h==='ideas'?ideas():h==='play'?playPage():h==='explore'?explore():openings(); }
addEventListener('hashchange',route);
addEventListener('keydown',e=>{ if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k=e.key; if(k==='ArrowLeft') go(G.at-1); else if(k==='ArrowRight') go(G.at+1); else if(k==='ArrowUp') go(0); else if(k==='ArrowDown') go(G.nodes.length-1); else if(k==='f') flip(); else if(k==='h') document.querySelector('#ctl [aria-label=Hint]')?.click(); else return; e.preventDefault(); });
new ResizeObserver(()=>{ dispatchEvent(new Event('chessground.resize')); document.body.dispatchEvent(new Event('chessground.resize')); cg.redrawAll(); drawArrows(); }).observe($('boardbox'));
route(); setTimeout(()=>boot().catch(()=>{}),600);



