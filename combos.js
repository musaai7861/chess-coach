// Long combinations: try to solve it, build it up from the mate if you don't get it, then solve it again.
import {Chess} from './lib/chess.js';
import {COMBOS} from './data/combos.js';
export {COMBOS};
export function setup(A){ // A: helpers from app.js
  const {$,esc,wait,S,save,mini,head,reset,say,acts,controls,push,pop,go,drawBoard,drawMoves,pbar,nav,beep,put,uci,turn,colorName,search,boot,showLine,endDemo,G:cur,demo,mark,explore,loose}=A;
  const rec=x=>(S.seq??={},S.seq[x.id]??={}), mine=x=>Math.ceil(x.line.length/2), N=['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
  const fens=x=>{ const g=new Chess(x.fen), o=[x.fen]; for(const s of x.line){ g.move(s); o.push(g.fen()); } return o; };
  const sub=x=>x.tal?`Tal against ${x.opp}, ${x.year}`:'Made for this site', goal=x=>`Checkmate in ${N[mine(x)]||mine(x)}`;
  const nextOne=x=>{ const L=COMBOS.filter(y=>!!y.tal===!!x.tal), i=L.indexOf(x); return [...L.slice(i+1),...L.slice(0,i),...COMBOS.filter(y=>!!y.tal!==!!x.tal)].find(y=>!S.seq?.[y.id]?.solve); };
  const good=()=>{ beep(660,.12); setTimeout(()=>beep(880,.2),130); }, bad=()=>beep(150,.18,.2,'sawtooth');
  const tm=(s,t='')=>`<div class="tm"><i class="${s}"></i>${colorName(s)} to move</div>${t}`;

  function list(){
    reset({}); head('Long mates','Try it. Stuck? Build it up from the mate, then try again');
    const card=x=>{ const s=turn(x.fen), r=S.seq?.[x.id]||{}; return `<button class="card" data-x="${x.id}">${mini(x.fen,s==='w'?'white':'black')}<span><b>${goal(x)}</b><small>${esc(x.tal?sub(x):colorName(s)+' to move')}</small></span><span class="done">${r.solve?'Solved':r.built?'Try again':''}</span></button>`; };
    const n=COMBOS.filter(x=>S.seq?.[x.id]?.solve).length;
    $('body').innerHTML=pbar(`${n} of ${COMBOS.length} solved`,100*n/COMBOS.length)+`<h2>From Mikhail Tal's games</h2><p class="note">Real wins, with the moves Tal played. When the other player gave up early, Stockfish finishes it.</p>${COMBOS.filter(x=>x.tal).map(card).join('')}<h2>Made for this site</h2><p class="note">These come from games Stockfish played against itself, and every mate is checked.</p>${COMBOS.filter(x=>!x.tal).map(card).join('')}`;
    $('body').querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>nav('mate-'+b.dataset.x));
  }

  // the whole line on a board where both colours move. ply: where to start in it
  function tryMoves(x,ply=0){ const g=new Chess(x.fen), nodes=x.last?[{fen:x.last[0]},{san:x.last[2],uci:x.last[1],fen:x.fen}]:[{fen:x.fen}], b=nodes.length-1; for(const s of x.line){ const m=g.move(s); nodes.push({san:m.san,uci:uci(m),fen:g.fen()}); } explore({nodes,at:b+ply,side:turn(x.fen),title:goal(x),sub:sub(x),back:()=>solve(x),label:'Solve it again',lines:true}); }
  // from: which of your moves to start at. build: working backwards from the mate.
  function solve(x,from=0,build=false,again=false){
    const F=fens(x), total=mine(x), me=turn(x.fen), left=total-from, st=2*from;
    const nodes=[]; if(from===0&&x.last) nodes.push({fen:x.last[0]},{san:x.last[2],uci:x.last[1],fen:x.fen}); else if(st){ const m=new Chess(F[st-1]).move(x.line[st-1]); nodes.push({fen:F[st-1]},{san:m.san,uci:uci(m),fen:F[st]}); } else nodes.push({fen:x.fen});
    const base=nodes.length; reset({nodes,side:me,mode:'idea'},true); cur().at=base-1; drawBoard(); const g0=cur(); let help=false, hints=0, off=false, slips=0; boot().catch(()=>{});
    head(build?'Build it up':goal(x),sub(x),()=>nav('mates')); controls();
    const step=()=>g0.nodes.length-base, k=()=>st+step(), togo=()=>left-Math.floor(step()/2);
    const paint=()=>{ $('body').innerHTML=(build?pbar(`Step ${left} of ${total}`,100*(left-(g0.done?0:1))/total):pbar(g0.done?'Checkmate':off?'Your own way to mate':`Move ${total-togo()+1} of ${total}`,100*(g0.done?1:(total-togo())/total)))+'<div id="moves"></div>'; drawMoves(); };
    const ask=()=>{ paint(); const s=step();
      const t=s?(off?'<strong>Still winning.</strong> Finish it your way.':`<strong>Good.</strong> ${togo()===1?'Now finish it.':'What next?'}`)
        :build?(left===1?`<p>This is the end of the attack. Find the checkmate, and we'll step back one move at a time.</p>`:`<p>One move earlier. You know how it ends now.</p><strong>Mate in ${N[left]}.</strong>`)
        
        :again?`<p><strong>Now solve all of it.</strong></p><p>You've seen every piece of this attack. Play it from the start, ${N[total]} moves, no hints.</p>`
        :`<p>${x.tal?"You're Tal. ":''}<strong>There's a forced checkmate here, ${N[total]} moves long.</strong></p><p>Before you touch a piece, look at every check and capture and see how far you can follow it.</p>`;
      say(tm(me,t)); acts([['Hint',hint],!build&&["I don't get it",buildUp],!s&&!build&&S.seq?.[x.id]?.solve&&['Look through the moves',()=>tryMoves(x)],hints>1&&!off&&['Show the answer',()=>{ hints=3; hint(); }]]); };
    const buildUp=()=>{ say(`<strong>No problem.</strong> We'll start at the checkmate and add one move at a time.`); acts([]); g0.lock=true; setTimeout(()=>{ if(g0===cur()) solve(x,total-1,true); },1400); };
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
      if(build){ const more=from>0; if(!more){ rec(x).built=1; save(); } say(`<strong>${more?'Checkmate.':'You built the whole attack.'}</strong> ${more?`Now the same attack from one move earlier.`:'Now try the whole thing again.'}`); return acts([more?['One move earlier',()=>solve(x,from-1,true),1]:['Solve it again',()=>solve(x,0,false,true),1],['Do this step again',()=>solve(x,from,true)]]); }
      const clean=!help&&!slips; if(clean){ rec(x).solve=1; save(); } const nx=nextOne(x);
      say(`<strong>${clean?'Checkmate! You solved it.':'Checkmate.'}</strong> ${esc(x.why)}${clean?'':'<br>You needed some help, so it isn\'t marked as solved yet. Build it up from the mate, then solve it again.'}<br>Wondering about another move? Step back and move any piece, either colour.${x.tal?`<br><small>${esc(x.info)} ${x.game?`<a href="https://lichess.org/import/master/${x.game}/${me==='w'?'white':'black'}" target="_blank" rel="noopener">See the whole game</a>`:''}</small>`:''}`);
      acts(clean?[nx?['Next one',()=>nav('mate-'+nx.id),1]:['Back to the list',()=>nav('mates'),1],['Do it again',()=>solve(x)]]:[['Build it up from the mate',buildUp,1],['Solve it again',()=>solve(x,0,false,again)]]);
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
      const btns=()=>acts([['Try again',back,slips<2||build],!build&&slips>1&&['Build it up from the mate',()=>{ if(demo()) endDemo(); buildUp(); },1],L&&['Show me why',()=>showLine(played.fen,L.pv,btns,'Watch what happens next.')]]); btns(); loose();
    };
    ask();
  }

  return {list,solve};
}
