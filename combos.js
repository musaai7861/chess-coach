// Long combinations: solve them, build them up from the mate backwards, or play them in your head with the board frozen.
import {Chess} from './lib/chess.js';
import {COMBOS} from './data/combos.js';
export {COMBOS};
export function setup(A){ // A: helpers from app.js
  const {$,esc,wait,S,save,mini,head,reset,say,acts,controls,push,pop,go,drawBoard,drawMoves,pbar,nav,beep,put,uci,turn,colorName,search,boot,showLine,endDemo,G:cur,demo,mark}=A;
  const rec=x=>(S.seq??={},S.seq[x.id]??={}), mine=x=>Math.ceil(x.line.length/2), N=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const fens=x=>{ const g=new Chess(x.fen), o=[x.fen]; for(const s of x.line){ g.move(s); o.push(g.fen()); } return o; };
  const sub=x=>x.tal?`Tal against ${x.opp}, ${x.year}`:'Made for this site', goal=x=>`Checkmate in ${N[mine(x)]||mine(x)}`;
  const nextOne=x=>{ const L=COMBOS.filter(y=>!!y.tal===!!x.tal), i=L.indexOf(x); return [...L.slice(i+1),...L.slice(0,i),...COMBOS.filter(y=>!!y.tal!==!!x.tal)].find(y=>!S.seq?.[y.id]?.solve); };
  const good=()=>{ beep(660,.12); setTimeout(()=>beep(880,.2),130); }, bad=()=>beep(150,.18,.2,'sawtooth');
  const tm=(s,t='')=>`<div class="tm"><i class="${s}"></i>${colorName(s)} to move</div>${t}`;

  function list(){
    reset({}); head('Long mates','See the whole attack before you start it');
    const card=x=>{ const s=turn(x.fen), r=S.seq?.[x.id]||{}; return `<button class="card" data-x="${x.id}">${mini(x.fen,s==='w'?'white':'black')}<span><b>${goal(x)}</b><small>${esc(x.tal?sub(x):colorName(s)+' to move')}</small></span><span class="done">${r.head?'In your head':r.solve?'Solved':''}</span></button>`; };
    const n=COMBOS.filter(x=>S.seq?.[x.id]?.solve).length;
    $('body').innerHTML=pbar(`${n} of ${COMBOS.length} solved`,100*n/COMBOS.length)+`<h2>From Mikhail Tal's games</h2><p class="note">Real wins, with the moves Tal played. When the other player gave up early, Stockfish finishes it.</p>${COMBOS.filter(x=>x.tal).map(card).join('')}<h2>Made for this site</h2><p class="note">These come from games Stockfish played against itself, and every mate is checked.</p>${COMBOS.filter(x=>!x.tal).map(card).join('')}`;
    $('body').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>nav('mate-'+b.dataset.x));
  }

  // from: which of your moves to start at. build: working backwards from the mate.
  function solve(x,from=0,build=false){
    const F=fens(x), total=mine(x), me=turn(x.fen), left=total-from, st=2*from;
    const nodes=[]; if(from===0&&x.last) nodes.push({fen:x.last[0]},{san:x.last[2],uci:x.last[1],fen:x.fen}); else if(st){ const m=new Chess(F[st-1]).move(x.line[st-1]); nodes.push({fen:F[st-1]},{san:m.san,uci:uci(m),fen:F[st]}); } else nodes.push({fen:x.fen});
    const base=nodes.length; reset({nodes,side:me,mode:'idea'},true); cur().at=base-1; drawBoard(); const g0=cur(); let help=false, hints=0, off=false, slips=0; boot().catch(()=>{});
    head(build?'Build it up':goal(x),sub(x),()=>nav('mates')); controls();
    const step=()=>g0.nodes.length-base, k=()=>st+step(), togo=()=>left-Math.floor(step()/2);
    const paint=()=>{ $('body').innerHTML=(build?pbar(`Step ${left} of ${total}`,100*(left-(g0.done?0:1))/total):pbar(g0.done?'Checkmate':off?'Your own way to mate':`Move ${total-togo()+1} of ${total}`,100*(g0.done?1:(total-togo())/total)))+'<div id="moves"></div>'; drawMoves(); };
    const ask=()=>{ paint(); const s=step();
      const t=s?(off?'<strong>Still winning.</strong> Finish it your way.':`<strong>Good.</strong> ${togo()===1?'Now finish it.':'What next?'}`)
        :build?(left===1?`<p>This is the end of the attack. Find the checkmate, and we'll step back one move at a time.</p>`:`<p>One move earlier. You know how it ends now.</p><strong>Mate in ${N[left]}.</strong>`)
        :`<p>${x.tal?"You're Tal. ":''}<strong>There's a forced checkmate here, ${N[total]} moves long.</strong></p><p>Before you touch a piece, look at every check and capture and see how far you can follow it.</p>`;
      say(tm(me,t)); acts([['Hint',hint],!s&&!build&&total>2&&['Build it up from the mate',()=>solve(x,total-1,true)],!s&&!build&&['Play it in my head',()=>inHead(x)],hints>1&&!off&&['Show the answer',()=>{ hints=3; hint(); }]]); };
    async function hint(){
      if(g0.done||g0.lock||demo()) return; go(g0.nodes.length-1); help=true; let u;
      const f=g0.nodes.at(-1).fen; if(off){ g0.lock=true; const r=await search(f,{depth:16,ms:900}).catch(()=>null); if(g0!==cur()) return; g0.lock=false; u=r?.lines[0]?.pv[0]; if(!u) return; } else u=uci(new Chess(f).move(x.line[k()]));
      const m=put(new Chess(f),u), nm={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'}[m.piece];
      hints++; if(hints===1) say(`<strong>Hint.</strong> ${/\+|#/.test(m.san)?'Look at your checks.':m.captured?'Something can be taken.':'No check this time. Find the quiet move that leaves the king with nowhere to go.'}`);
      else if(hints===2){ mark([m.from]); say(`Look at this ${nm}. Press hint again to see the move.`); }
      else { mark([],[[m.from,m.to,'green']]); say(`Play <strong>${esc(m.san)}</strong>.`); }
    }
    function win(){
      g0.done=true; g0.lock=true; drawBoard(); paint(); good();
      if(build){ const more=from>0; say(`<strong>${more?'Checkmate.':'You built the whole attack.'}</strong> ${more?`Now the same attack from one move earlier.`:'Now play all of it from the start without stopping.'}`); return acts([more?['One move earlier',()=>solve(x,from-1,true),1]:['Solve it from the start',()=>solve(x),1],['Do this step again',()=>solve(x,from,true)]]); }
      const clean=!help&&!slips; if(clean){ rec(x).solve=1; save(); } const nx=nextOne(x);
      say(`<strong>${clean?'Checkmate! You saw all of it.':'Checkmate.'}</strong> ${esc(x.why)}${clean?'':'<br>Play it once more without help to mark it as solved.'}${x.tal?`<br><small>${esc(x.info)} <a href="https://lichess.org/import/master/${x.game}/${me==='w'?'white':'black'}" target="_blank" rel="noopener">See the whole game</a></small>`:''}`);
      acts([clean?['Now do it in your head',()=>inHead(x),1]:['Play it again',()=>solve(x),1],nx&&['Next one',()=>nav('mate-'+nx.id)],!clean&&total>2&&['Build it up from the mate',()=>solve(x,total-1,true)]]);
    }
    g0.onView=()=>{ if(!g0.done&&!g0.lock&&cur().at===g0.nodes.length-1) ask(); };
    g0.onMove=async u=>{
      const f=g0.nodes.at(-1).fen, i=k(), want=off?null:uci(new Chess(f).move(x.line[i])); push(u); const played=g0.nodes.at(-1), stale=()=>g0!==cur()||g0.nodes.at(-1)!==played;
      if(new Chess(played.fen).isCheckmate()) return win();
      g0.lock=true; drawBoard(); acts([]);
      const reply=async(v)=>{ await wait(550); if(stale()) return; push(v); hints=0; g0.lock=false; drawBoard(); ask(); };
      if(u===want){ say('<strong>Good.</strong>'); return reply(uci(new Chess(played.fen).move(x.line[i+1]))); }
      say(`Let me check ${esc(played.san)}…`); let r=null; try{ r=await search(played.fen,{depth:22,ms:2500}); }catch{} if(stale()) return;
      const L=r?.lines[0], back=()=>{ if(demo()) endDemo(); g0.lock=false; pop(1); ask(); };
      if(L&&L.mate<0){ off=true; say(`<strong>${esc(played.san)} forces mate too.</strong>`); return reply(L.pv[0]); }
      const over=new Chess(played.fen).isGameOver(); slips++; bad();
      const ans=L?put(new Chess(played.fen),L.pv[0]).san:'', win2=L&&(L.cp!==null&&L.cp<-250);
      say(over?`<strong>${esc(played.san)} ends the game in a draw.</strong> Look again.`:!L?'Not this one. Look again.':`<strong>${esc(played.san)} ${win2?'keeps you winning, but I can\'t find a quick mate after':'lets the king get away with'} ${esc(ans)}.</strong> There's a move that gives the king no way out.`);
      const btns=()=>acts([['Try again',back,1],L&&['Show me why',()=>showLine(played.fen,L.pv,btns,'Watch what happens next.')]]); btns();
    };
    ask();
  }

  // the board stays still. You pick each move from four and keep the position in your head.
  function inHead(x){
    const F=fens(x), me=turn(x.fen), total=mine(x); reset({nodes:[{fen:x.fen}],side:me,mode:'idea'},true); const g0=cur(); g0.lock=true; drawBoard(); let i=0, slips=0;
    head('In your head',`${goal(x)} · ${sub(x)}`,()=>solve(x));
    const num=j=>{ const p=x.fen.split(' '), n=+p[5]+Math.floor((j+(p[1]==='b'?1:0))/2), w=(j+(p[1]==='b'?1:0))%2===0; return w?`${n}. `:j===0?`${n}... `:''; };
    const written=()=>x.line.slice(0,i).map((s,j)=>`${num(j)}<b>${esc(s)}</b>`).join(' ');
    const opts=()=>{ const g=new Chess(F[i]), no=new Set([x.line[i],...(x.alt?.[i/2]||[])]), all=g.moves({verbose:true}).filter(m=>!no.has(m.san)&&!m.san.includes('#')), seed=m=>[...(m.san+x.id+i)].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,7), sc=m=>(m.san.includes('+')?0:m.captured?1:2)*4294967296+seed(m);
      const legal=new Set(g.moves()), gone=F.filter((_,j)=>j%2===0).flatMap(f=>new Chess(f).moves()).filter(s=>!legal.has(s)&&!s.includes('#')).sort((a,b)=>seed({san:a})-seed({san:b})); // when few moves are left, add ones that aren't possible any more
      return [...new Set([...all.sort((a,b)=>sc(a)-sc(b)).slice(0,3).map(m=>m.san),...gone])].slice(0,3).concat(x.line[i]).sort((a,b)=>seed({san:a})-seed({san:b})); };
    const q=()=>{ $('body').innerHTML=pbar(`Move ${i/2+1} of ${total}`,100*i/2/total)+(i?`<p class="said">${written()}</p>`:'')+`<div class="opts">${opts().map(s=>`<button class="btn" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
      $('body').querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>pick(b)); };
    const pick=b=>{ if(g0!==cur()||b.disabled) return; if(b.dataset.s!==x.line[i]){ slips++; b.disabled=true; bad(); return say(`<strong>${esc(b.dataset.s)} ${new Chess(F[i]).moves().includes(b.dataset.s)?"isn't the line":"isn't possible there"}.</strong> Picture where every piece is now, then try again.`); }
      const r=x.line[i+1]; i+=2; if(!r) return finish(); beep(260,.06); say(`<strong>Yes.</strong> ${colorName(me==='w'?'b':'w')} answers <strong>${esc(r)}</strong>. The board won't move, so picture it.`); q(); };
    async function finish(){
      const clean=!slips; if(clean){ const r=rec(x); r.head=1; save(); } good(); $('body').innerHTML=pbar('Checkmate',100)+'<div id="moves"></div>'; say(`<strong>${clean?'You saw the whole thing without the board.':'You got to the end.'}</strong> Here it is on the board.`); acts([]); await wait(900);
      for(const s of x.line){ if(g0!==cur()) return; push(uci(new Chess(g0.nodes.at(-1).fen).move(s))); g0.lock=true; drawBoard(); await wait(800); } if(g0!==cur()) return; g0.done=true;
      const nx=nextOne(x); say(`<strong>${clean?'Seen in your head.':`${slips} wrong ${slips===1?'pick':'picks'}.`}</strong> ${clean?'That is how strong players calculate.':'Get through it with none and it counts.'}`); acts([clean&&nx?['Next one',()=>nav('mate-'+nx.id),1]:['Try it again',()=>inHead(x),1],['Back to the list',()=>nav('mates')]]);
    }
    say(tm(me,`<p>The pieces stay where they are. Pick your move, picture the board after the reply, and keep going to checkmate.</p>`)); acts([['Use the board instead',()=>solve(x)]]); q();
  }
  return {list,solve};
}
