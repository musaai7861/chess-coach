// Talks to Stockfish (runs in its own worker). One search at a time, in order.
let w, ready, cur=null, lines=[], q=[];
const send=s=>w.postMessage(s);
export function boot(){
  if(ready) return ready;
  return ready=new Promise((ok,no)=>{
    try{ w=new Worker('lib/stockfish-19-lite-single.js'); }catch(e){ no(e); return; }
    w.onerror=e=>no(new Error(e.message||'engine failed'));
    w.onmessage=e=>{ const l=String(e.data);
      if(l==='uciok'){ send('isready'); return; }
      if(l==='readyok'&&!cur){ ok(); return; }
      if(!cur) return;
      let m;
      if((m=l.match(/^info .*?depth (\d+).*? multipv (\d+).*? score (cp|mate) (-?\d+)(?! (?:lower|upper)bound).*? pv (.+)/))){
        lines[m[2]-1]={depth:+m[1],cp:m[3]==='cp'?+m[4]:null,mate:m[3]==='mate'?+m[4]:null,pv:m[5].trim().split(' ')};
        if(cur.on&&+m[2]===1) cur.on(lines.filter(Boolean));
      }
      if(l.startsWith('bestmove')){ const c=cur; cur=null; c.ok({lines:lines.filter(Boolean),best:l.split(' ')[1]}); next(); }
    };
    send('uci'); setTimeout(()=>no(new Error('engine timed out')),45000);
  });
}
function next(){
  if(cur||!q.length) return;
  cur=q.shift(); lines=[];
  const o=cur.o;
  send('setoption name MultiPV value '+(o.mpv||1));
  send('setoption name UCI_LimitStrength value '+(o.elo?'true':'false'));
  if(o.elo) send('setoption name UCI_Elo value '+o.elo);
  send('position fen '+cur.fen);
  send('go '+(o.depth?'depth '+o.depth+' ':'')+(o.ms?'movetime '+o.ms:''));
}
// o: {mpv, ms, depth, elo, bg, on}. bg searches stop early when something else is waiting.
export async function search(fen,o={}){
  await boot();
  return new Promise(ok=>{ q.push({fen,o,ok}); if(cur&&cur.o.bg) send('stop'); next(); });
}
export function drop(){ q=q.filter(x=>{ if(x.o.bg){ x.ok(null); return false; } return true; }); if(cur&&cur.o.bg) send('stop'); }
