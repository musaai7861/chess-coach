// Lessons. Each step: fen, ask, sol (your move, reply, your move...), alt (other right first moves), hint, why.
export const IDEAS = [
{group:'First principles', lessons:[
 {id:'centre', name:'Take the centre', text:'The four middle squares are the high ground. Pieces placed there reach more of the board, and your opponent has less room.', steps:[
  {fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', ask:'Play a move that fights for the centre.', sol:['e4'], alt:['d4','c4','Nf3'], hint:'Think of the squares d4, e4, d5 and e5.', why:'It controls central squares and helps your pieces come out.'},
  {fen:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ask:'White took the centre. Fight back.', sol:['e5'], alt:['c5','e6','c6','d5'], hint:'Either take your share now, or get ready to attack e4.', why:'You never let White have the centre for free.'}]},
 {id:'develop', name:'Bring your pieces out', text:'In the opening, each move should wake up a new piece. Knights and bishops first. Moving the same piece twice gives your opponent a free turn.', steps:[
  {fen:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', ask:'Develop a new piece to an active square.', sol:['Bc4'], alt:['Bb5','Nc3','d4'], hint:'Your light-squared bishop has an open road.', why:'A new piece is in play and you are one step closer to castling.'},
  {fen:'rnb1kbnr/ppp1pppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', ask:'Black brought the queen out early. Develop with a threat.', sol:['Nc3'], hint:'Which knight move attacks the queen?', why:'You develop and Black has to spend a turn moving the queen again. That is called winning a tempo.'}]},
 {id:'castle', name:'Castle early', text:'Castling does two jobs in one move: it tucks the king away and brings a rook towards the centre. Try to do it in the first ten moves.', steps:[
  {fen:'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', ask:'Make your king safe.', sol:['O-O'], hint:'Drag the king two squares towards the rook.', why:'Your king is safe behind three pawns and your rook joins the game.'}]},
 {id:'scholars', name:"Stop Scholar's Mate", text:'The queen and bishop both aim at f7. It is the most common beginner trap, and it fails to one calm move.', steps:[
  {fen:'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ask:'White threatens mate on f7. Stop it.', sol:['g6'], alt:['Qe7','Qf6'], hint:'Can you block the queen and attack it too?', why:'You stop the mate. With ...g6 the queen has to move again as well.'}]},
]},
{group:'Tactics', lessons:[
 {id:'hanging', name:'Take what is free', text:'Before every move, look for pieces nobody is protecting. Most games between learners are decided this way. Check your own pieces too.', steps:[
  {fen:'rn1qkbnr/ppp2ppp/3p4/4p3/2B1P1b1/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3', ask:'Something of Black\'s is unprotected. Take it.', sol:['Qxg4'], hint:'Follow the diagonal from your queen.', why:'The bishop had no defender, so it was free.'},
  {fen:'r1bqkbnr/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 3', ask:'White just took your pawn. Was it a good idea?', sol:['Nxe5'], hint:'Is the knight on e5 protected?', why:'White gave a knight for a pawn. That is 3 points for 1.'}]},
 {id:'fork', name:'The fork', text:'One piece attacks two things at once. Your opponent can only save one. Knights are the best at it, but every piece can fork, even a pawn.', steps:[
  {fen:'r3k3/ppp5/8/3N4/8/8/5PPP/6K1 w - - 0 1', ask:'Fork the king and rook.', sol:['Nxc7+','Kd7','Nxa8'], hint:'Which square attacks e8 and a8 together?', why:'The king has to move, so the rook is yours.'},
  {fen:'r1bqkb1r/pppp1ppp/2n5/4p3/2B1N3/5N2/PPPP1PPP/R1BQK2R b KQkq - 0 5', ask:'You gave up a knight on purpose. Win it back with a pawn fork.', sol:['d5'], hint:'One pawn push attacks two white pieces.', why:'The pawn attacks the bishop and the knight. White can only save one. This is called the fork trick.'},
  {fen:'3q2k1/5ppp/8/8/4N3/8/5PPP/3Q2K1 w - - 0 1', ask:'It looks like a queen trade. Is there something to watch first? Find the best move.', sol:['Qxd8#'], hint:'Is anything protecting the queen on d8?', why:'Always check captures first. This one is free, and it is checkmate as well.'}]},
 {id:'pin', name:'The pin', text:'A pinned piece can\'t move because something more valuable stands behind it. Pin it, then attack it again.', steps:[
  {fen:'4k3/5ppp/8/4n3/8/8/3P1PPP/R5K1 w - - 0 1', ask:'Pin the knight to the king, then win it.', sol:['Re1','f6','d4'], hint:'Put your rook on the same file as the king and knight.', why:'The knight can\'t move without exposing the king, so a simple pawn wins it.'}]},
 {id:'skewer', name:'The skewer', text:'A pin turned around. The valuable piece is in front. When it moves, you take what was behind it.', steps:[
  {fen:'4q3/8/8/4k3/8/8/6PP/R5K1 w - - 0 1', ask:'Win the queen.', sol:['Re1+','Kd4','Rxe8'], hint:'The king and queen are on the same file.', why:'The king must step aside, and the queen falls.'},
  {fen:'8/1q6/8/3k4/8/8/5P1P/5BK1 w - - 0 1', ask:'Same idea, on a diagonal.', sol:['Bg2+','Kc5','Bxb7'], hint:'Find the diagonal that goes through the king and the queen.', why:'Check first, queen next.'}]},
 {id:'discovered', name:'Discovered attack', text:'Move one piece out of the way and the piece behind it attacks. The piece you moved gets a free hit too.', steps:[
  {fen:'3qk3/5p2/8/4N3/8/8/6PP/4R1K1 w - - 0 1', ask:'Move the knight so that your rook gives check and the knight wins something.', sol:['Nc6+','Kf8','Nxd8'], hint:'Where can the knight go to attack the queen?', why:'Black has to deal with the check, so the knight takes the queen for free.'},
  {fen:'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', ask:'Your knight looks pinned to your queen. Look again. (This is Légal\'s Mate.)', sol:['Nxe5','Bxd1','Bxf7+','Ke7','Nd5#'], hint:'What if you let Black take the queen?', why:'Three small pieces mate the king. If Black takes your knight instead of the queen, you take the bishop on g4 and are a pawn up.'}]},
 {id:'defender', name:'Remove the defender', text:'If a piece is only protected once, take its protector. Then take the piece.', steps:[
  {fen:'6k1/pp3ppp/2n5/1B2b3/8/8/PP2RPPP/6K1 w - - 0 1', ask:'The bishop on e5 has one defender. Deal with it.', sol:['Bxc6','bxc6','Rxe5'], hint:'Which piece protects e5?', why:'Once the knight is gone, nothing holds the bishop.'}]},
]},
{group:'Checkmates', lessons:[
 {id:'backrank', name:'Back-rank mate', text:'A castled king can be trapped by its own pawns. If a rook or queen reaches the last row, it is over. Push your h-pawn one square when you have time and this can\'t happen to you.', steps:[
  {fen:'6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ask:'Mate in one.', sol:['Rd8#'], hint:'Black\'s king has no way off the last row.', why:'The pawns meant to protect the king locked it in.'},
  {fen:'1r1r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', ask:'The last row is guarded. Break through anyway.', sol:['Qxd8+','Rxd8','Rxd8#'], hint:'You have two attackers on d8. How many defenders?', why:'You give up the queen because the rook behind it finishes the job.'}]},
 {id:'ladder', name:'Two-rook ladder', text:'Two rooks walk the king to the edge. One guards a row, the other gives check on the next one.', steps:[
  {fen:'5k2/8/8/8/8/8/8/RR4K1 w - - 0 1', ask:'Mate in two with your rooks.', sol:['Ra7','Ke8','Rb8#'], alt:['Rb7'], hint:'First cut the king off on row 7.', why:'One rook holds row 7 and the other mates on row 8.'}]},
 {id:'queenmate', name:'Queen and king mate', text:'The queen can\'t do it alone. Bring your king next to theirs. And watch out: if they have no legal move and are not in check, it is stalemate, a draw.', steps:[
  {fen:'7k/8/5K2/8/8/8/6Q1/8 w - - 0 1', ask:'Mate in one. Careful: one tempting queen move is stalemate.', sol:['Qg7#'], hint:'Put the queen where your king protects it.', why:'The queen is protected, so the king can\'t take it. Qg6 would have been stalemate.'}]},
 {id:'smothered', name:'Smothered mate', text:'A knight mates a king that is boxed in by its own pieces. Nothing can block a knight.', steps:[
  {fen:'6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1', ask:'Mate in one with the knight.', sol:['Nf7#'], hint:'The king can\'t move at all. You only need a check.', why:'Every escape square is taken by Black\'s own pieces.'},
  {fen:'r4r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', ask:'Make Black block their own king, then mate.', sol:['Qg8+','Rxg8','Nf7#'], hint:'Give up your biggest piece.', why:'The rook has to take, and then it blocks its own king\'s last square.'}]},
]},
{group:'Plans and endgames', lessons:[
 {id:'outpost', name:'Knight outposts', text:'A knight loves a square where no enemy pawn can chase it away. In the centre it can be worth as much as a rook.', steps:[
  {fen:'r2q1rk1/pp3ppp/2np1b2/4p3/4P3/2N5/PPP1BPPP/R2Q1RK1 w - - 0 1', ask:'Find the perfect square for your knight.', sol:['Nd5'], hint:'No black pawn can ever guard one of the centre squares. Which one?', why:'No black pawn can ever attack d5, so the knight can stay.'}]},
 {id:'openfile', name:'Rooks on open files', text:'A rook behind its own pawns is asleep. Put it on a file with no pawns and it reaches into the enemy camp.', steps:[
  {fen:'r4rk1/pp3ppp/2p2n2/8/8/2P2N2/PP3PPP/R4RK1 w - - 0 1', ask:'Give a rook a job.', sol:['Rfe1'], alt:['Rad1','Rfd1','Rae1'], hint:'Two files have no pawns at all.', why:'The rook controls the whole file. If Black does nothing you go to the seventh row.'}]},
 {id:'passed', name:'Run the passed pawn', text:'A pawn with no enemy pawns in front or beside it is a passed pawn. Count: if the king can\'t reach its path in time, just run.', steps:[
  {fen:'8/5k2/8/1P6/8/8/5K2/8 w - - 0 1', ask:'Can the king catch this pawn? Decide.', sol:['b6','Ke7','b7','Kd7','b8=Q'], hint:'Count moves. You need three, the king needs four.', why:'The king was outside the "square" of the pawn, so it arrives one move late.'}]},
 {id:'opposition', name:'Opposition', text:'In king and pawn endings the king leads and the pawn follows. When the kings face each other with one square between them, the side that does not have to move is winning the staring contest.', steps:[
  {fen:'4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', ask:'Lead with your king and take the opposition.', sol:['Ke6'], alt:['Kd6','Kf6'], hint:'Go in front of your pawn, not next to it.', why:'Black\'s king has to give way and your pawn walks through. Pushing the pawn first would only be a draw.'}]},
]},
];
