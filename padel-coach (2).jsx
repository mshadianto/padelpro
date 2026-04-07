import { useState, useEffect, useRef, useCallback } from "react";

const C = {
  bg: "#0a0e17", surface: "#111827", card: "#1a2235", cardHover: "#1f2b42",
  accent: "#00e5a0", accentDim: "#00b37d", accentGlow: "rgba(0,229,160,0.15)", accentGlow2: "rgba(0,229,160,0.08)",
  yellow: "#fbbf24", orange: "#f97316", red: "#ef4444", blue: "#3b82f6", purple: "#a78bfa", pink: "#ec4899", cyan: "#22d3ee",
  text: "#f1f5f9", textMuted: "#94a3b8", textDim: "#64748b",
  border: "rgba(255,255,255,0.06)", borderAccent: "rgba(0,229,160,0.2)",
};

// ── Persistent Storage ──
const SK = { matches: "pp:matches", streak: "pp:streak", favorites: "pp:favs", profile: "pp:profile", liveGames: "pp:livegames" };

function usePersist(key, def) {
  const [val, setVal] = useState(def);
  const [ok, setOk] = useState(false);
  useEffect(() => { (async () => { try { const r = await window.storage.get(key); if (r?.value) setVal(JSON.parse(r.value)); } catch {} setOk(true); })(); }, [key]);
  const set = useCallback(async (nv) => { const v = typeof nv === "function" ? nv(val) : nv; setVal(v); try { await window.storage.set(key, JSON.stringify(v)); } catch {} }, [key, val]);
  return [val, set, ok];
}

// ── Scoring Engine ──
const GAME_MODES = [
  { id: "standard", name: "Standard Padel", desc: "Best of 3 sets, tiebreak di 6-6", icon: "🏓", color: C.accent,
    sets: 3, gamesPerSet: 6, tiebreakAt: 6, goldenPoint: false, points: ["0","15","30","40","AD"] },
  { id: "golden", name: "Golden Point", desc: "Tanpa deuce, 40-40 = golden point", icon: "⚡", color: C.yellow,
    sets: 3, gamesPerSet: 6, tiebreakAt: 6, goldenPoint: true, points: ["0","15","30","40"] },
  { id: "short", name: "Short Set", desc: "First to 4 games, tiebreak di 3-3", icon: "🎯", color: C.blue,
    sets: 3, gamesPerSet: 4, tiebreakAt: 3, goldenPoint: false, points: ["0","15","30","40","AD"] },
  { id: "proset", name: "Pro Set", desc: "1 set race to 8 games, tiebreak 8-8", icon: "🔥", color: C.orange,
    sets: 1, gamesPerSet: 8, tiebreakAt: 8, goldenPoint: false, points: ["0","15","30","40","AD"] },
  { id: "tiebreak", name: "Super Tiebreak", desc: "Race to 10 points (match tiebreak)", icon: "💎", color: C.purple,
    sets: 1, gamesPerSet: 1, tiebreakAt: 0, goldenPoint: false, isSuperTB: true, tbTarget: 10 },
  { id: "americano", name: "Americano", desc: "32 poin per match, partner berubah tiap ronde", icon: "🌎", color: C.pink,
    sets: 1, gamesPerSet: 32, isAmericano: true, pointsPerRound: 32 },
  { id: "mexicano", name: "Mexicano", desc: "Ranking-based, pair terkuat vs terkuat", icon: "🇲🇽", color: C.cyan,
    sets: 1, gamesPerSet: 32, isMexicano: true, pointsPerRound: 32 },
];

function createGameState(mode) {
  const m = GAME_MODES.find(g => g.id === mode);
  if (m.isAmericano || m.isMexicano) {
    return {
      mode, started: Date.now(), finished: false,
      team1: { name: "Team A", points: 0 }, team2: { name: "Team B", points: 0 },
      target: m.pointsPerRound, server: 1, history: [],
    };
  }
  if (m.isSuperTB) {
    return {
      mode, started: Date.now(), finished: false,
      team1: { name: "Team A", points: 0, sets: [] }, team2: { name: "Team B", points: 0, sets: [] },
      tbTarget: m.tbTarget, server: 1, history: [],
    };
  }
  return {
    mode, started: Date.now(), finished: false, currentSet: 0,
    team1: { name: "Team A", points: 0, games: [0], sets: 0 },
    team2: { name: "Team B", points: 0, games: [0], sets: 0 },
    server: 1, tiebreak: false, history: [],
    setsToWin: Math.ceil(m.sets / 2),
  };
}

function scorePoint(state, team) {
  const m = GAME_MODES.find(g => g.id === state.mode);
  const s = JSON.parse(JSON.stringify(state));
  s.history.push(JSON.parse(JSON.stringify({ ...s, history: undefined })));

  // Americano / Mexicano
  if (m.isAmericano || m.isMexicano) {
    if (team === 1) s.team1.points++; else s.team2.points++;
    if (s.team1.points + s.team2.points >= m.pointsPerRound) s.finished = true;
    s.server = (s.team1.points + s.team2.points) % 4 < 2 ? 1 : 2;
    return s;
  }

  // Super Tiebreak
  if (m.isSuperTB) {
    if (team === 1) s.team1.points++; else s.team2.points++;
    const p1 = s.team1.points, p2 = s.team2.points;
    if (p1 >= s.tbTarget && p1 - p2 >= 2) s.finished = true;
    if (p2 >= s.tbTarget && p2 - p1 >= 2) s.finished = true;
    const total = p1 + p2;
    if (total % 2 === 1) s.server = s.server === 1 ? 2 : 1;
    return s;
  }

  // Standard scoring
  const t1 = s.team1, t2 = s.team2;
  const pts = m.points;
  const atk = team === 1 ? t1 : t2;
  const def = team === 1 ? t2 : t1;

  if (s.tiebreak) {
    atk.points++;
    const p1 = t1.points, p2 = t2.points;
    if (p1 >= 7 && p1 - p2 >= 2) { winGame(s, 1, m); }
    else if (p2 >= 7 && p2 - p1 >= 2) { winGame(s, 2, m); }
    const total = p1 + p2;
    if ((total) % 2 === 1) s.server = s.server === 1 ? 2 : 1;
    return s;
  }

  // Regular game
  if (m.goldenPoint) {
    if (atk.points >= 3 && def.points >= 3) {
      // Golden point - whoever wins this wins the game
      winGame(s, team, m);
      return s;
    }
    if (atk.points < 3) { atk.points++; }
    else { winGame(s, team, m); }
    return s;
  }

  // Standard with AD
  if (atk.points < 3) {
    atk.points++;
  } else if (atk.points === 3 && def.points < 3) {
    winGame(s, team, m);
  } else if (atk.points === 3 && def.points === 3) {
    atk.points = 4; // AD
  } else if (atk.points === 4) {
    winGame(s, team, m);
  } else if (def.points === 4) {
    def.points = 3; // Back to deuce
  }

  return s;
}

function winGame(s, team, m) {
  const t1 = s.team1, t2 = s.team2;
  const winner = team === 1 ? t1 : t2;
  const loser = team === 1 ? t2 : t1;
  const si = s.currentSet;

  winner.games[si] = (winner.games[si] || 0) + 1;
  t1.points = 0; t2.points = 0;
  s.tiebreak = false;
  s.server = s.server === 1 ? 2 : 1;

  const wg = winner.games[si], lg = loser.games[si];

  // Check set win
  if (wg >= m.gamesPerSet && wg - lg >= 2) {
    winSet(s, team, m);
  } else if (m.tiebreakAt && wg === m.tiebreakAt && lg === m.tiebreakAt) {
    s.tiebreak = true;
  } else if (wg >= m.gamesPerSet + 1 && wg - lg >= 1 && s.tiebreak) {
    winSet(s, team, m);
  }
}

function winSet(s, team, m) {
  const winner = team === 1 ? s.team1 : s.team2;
  winner.sets++;
  if (winner.sets >= s.setsToWin) {
    s.finished = true;
  } else {
    s.currentSet++;
    s.team1.games.push(0);
    s.team2.games.push(0);
    s.team1.points = 0;
    s.team2.points = 0;
    s.tiebreak = false;
  }
}

function getPointDisplay(state, teamNum) {
  const m = GAME_MODES.find(g => g.id === state.mode);
  if (m.isAmericano || m.isMexicano || m.isSuperTB) {
    return teamNum === 1 ? String(state.team1.points) : String(state.team2.points);
  }
  const pts = m.points;
  const t = teamNum === 1 ? state.team1 : state.team2;
  const o = teamNum === 1 ? state.team2 : state.team1;
  if (state.tiebreak) return String(t.points);
  if (t.points <= 3) return pts[t.points];
  if (t.points === 4) return "AD";
  return pts[Math.min(t.points, pts.length - 1)];
}

// ── Data ──
const DRILLS = [
  { id: 1, cat: "Serve", name: "Flat Power Serve", level: "Intermediate", duration: 15, reps: "20 serves", desc: "Latih servis flat dengan power maksimal. Fokus pada toss konsisten dan contact point tertinggi.", steps: ["Berdiri di baseline, kaki selebar bahu", "Toss bola sedikit ke depan & ke kanan", "Swing racket dari belakang kepala", "Contact di titik tertinggi, snap pergelangan", "Follow through ke arah target"], tips: "Fokus placement dulu, power akan datang.", muscles: ["Bahu", "Core", "Pergelangan"], icon: "🎯",
    videos: [
      { title: "Padel Serve Masterclass", channel: "The Padel School", ytId: "Fhkp5ZUFI5A", coach: "Sandy Farquharson", desc: "Teknik serve lengkap dari British National Coach" },
      { title: "5 Tips for a Better Serve", channel: "Padel Academy 305", ytId: "8pWVKVPLnCw", coach: "Julian Wortelboer", desc: "Tips serve untuk semua level" },
    ]
  },
  { id: 2, cat: "Volley", name: "Reflex Volley", level: "Beginner", duration: 10, reps: "3 set x 2 min", desc: "Tingkatkan reflex volley di net. Melatih reaksi cepat dan soft hands.", steps: ["Berdiri 2m dari net", "Partner feed bergantian FH/BH", "Block volley continental grip", "Racket di depan badan", "Tingkatkan kecepatan bertahap"], tips: "Volley padel = block & redirect, bukan power.", muscles: ["Forearm", "Bahu", "Kaki"], icon: "⚡",
    videos: [
      { title: "Volley Technique Explained", channel: "The Padel School", ytId: "qK8Q1t7ppHQ", coach: "Sandy Farquharson", desc: "Cara volley yang benar di padel" },
      { title: "Volley Drills for Beginners", channel: "Hello Padel Academy", ytId: "fPw99nVS4QM", coach: "Mauri Andrini", desc: "Drill volley mudah untuk pemula" },
    ]
  },
  { id: 3, cat: "Bandeja", name: "Bandeja Master", level: "Advanced", duration: 20, reps: "30 shots", desc: "Kuasai shot signature padel — bandeja. Slice overhead untuk kontrol rally dari net.", steps: ["Posisi sideways, racket di atas kepala", "Slice dengan open face racket", "Contact di depan badan", "Arahkan ke sudut, spin ke dinding", "Recovery cepat ke net"], tips: "Bandeja bukan smash! Tujuannya kontrol.", muscles: ["Bahu", "Core", "Rotator Cuff"], icon: "🌀",
    videos: [
      { title: "The Perfect Bandeja", channel: "The Padel School", ytId: "OaB9tLpGNj4", coach: "Sandy Farquharson", desc: "Teknik bandeja step-by-step dari pro coach" },
      { title: "Bandeja vs Vibora Explained", channel: "Decent Padel", ytId: "j8kU_R7MbUo", coach: "Decent Padel", desc: "Kapan pakai bandeja vs vibora" },
      { title: "Bandeja Drills with Pro", channel: "Padel Tonic", ytId: "b6KWK8SxuuQ", coach: "Rubén Cuevas", desc: "Latihan bandeja bersama pemain profesional" },
    ]
  },
  { id: 4, cat: "Defense", name: "Lob Recovery", level: "Beginner", duration: 12, reps: "15 lobs/side", desc: "Latih defensive lob saat tertekan. Beli waktu untuk reposition.", steps: ["Partner smash dari net", "Open face, push bola tinggi & deep", "Target di belakang service line", "Recovery ke posisi tengah", "Siap rally berikutnya"], tips: "Lebih baik terlalu tinggi daripada rendah.", muscles: ["Kaki", "Core", "Bahu"], icon: "🛡️",
    videos: [
      { title: "How to Hit the Perfect Lob", channel: "The Padel School", ytId: "L3Kli7hJbJY", coach: "Sandy Farquharson", desc: "Teknik lob defensif yang efektif" },
      { title: "Defending in Padel", channel: "Padel Academy 305", ytId: "PVxbB_UbwHk", coach: "Julian Wortelboer", desc: "Strategi bertahan dan recovery" },
    ]
  },
  { id: 5, cat: "Wall Play", name: "Glass Wall Returns", level: "Intermediate", duration: 15, reps: "25 returns", desc: "Master membaca bola dari dinding kaca — skill kunci padel.", steps: ["Partner feed ke dinding belakang", "Baca trajectory bola", "Tunggu bounce dari dinding", "Hit di comfortable height", "Aim cross-court"], tips: "Kesabaran! Tunggu bola datang ke kamu.", muscles: ["Kaki", "Core", "Mata"], icon: "🧱",
    videos: [
      { title: "Back Wall Basics", channel: "The Padel School", ytId: "CKwcTMFGZ-g", coach: "Sandy Farquharson", desc: "Dasar bermain dari dinding belakang" },
      { title: "Reading the Glass Wall", channel: "Hello Padel Academy", ytId: "Xp8kkv3RZhg", coach: "Mauri Andrini", desc: "Cara membaca pantulan bola dari kaca" },
    ]
  },
  { id: 6, cat: "Smash", name: "Vibora Spin", level: "Advanced", duration: 18, reps: "20 smashes", desc: "Vibora — smash side spin. Bola melompat tak terduga dari dinding.", steps: ["Posisi sideways", "Racket: luar ke dalam (sidespin)", "Contact di samping bola", "Snap pergelangan extra spin", "Arahkan ke badan/sudut lawan"], tips: "Mix dengan bandeja untuk keep lawan guessing.", muscles: ["Bahu", "Pergelangan", "Core"], icon: "🔥",
    videos: [
      { title: "How to Hit the Vibora", channel: "The Padel School", ytId: "8n_bTWzFm9M", coach: "Sandy Farquharson", desc: "Panduan lengkap vibora dari pro" },
      { title: "Vibora Masterclass", channel: "NOX Padel", ytId: "v2g10HhSWRk", coach: "Agustín Tapia", desc: "Belajar vibora dari pemain #1 dunia" },
      { title: "Smash or Vibora?", channel: "Decent Padel", ytId: "wKt1nfRYYaI", coach: "Decent Padel", desc: "Kapan smash vs vibora? Tactical guide" },
    ]
  },
  { id: 7, cat: "Footwork", name: "Split Step & Movement", level: "Beginner", duration: 10, reps: "5 min continuous", desc: "Footwork dasar: split step, lateral movement, dan recovery.", steps: ["Split step sebelum lawan pukul", "Lateral shuffle ke bola", "Adjust dengan langkah kecil", "Hit dalam balanced stance", "Recovery ke posisi awal"], tips: "Kaki yang baik = 80% padel yang baik.", muscles: ["Kaki", "Glutes", "Core"], icon: "👣",
    videos: [
      { title: "Footwork Fundamentals", channel: "The Padel School", ytId: "X4_VxDgQfEM", coach: "Sandy Farquharson", desc: "Dasar footwork untuk semua level" },
      { title: "Movement Drills", channel: "Padel Academy 305", ytId: "gkQBd5NjE9o", coach: "Julian Wortelboer", desc: "Drill pergerakan di lapangan padel" },
    ]
  },
  { id: 8, cat: "Tactics", name: "Net Domination", level: "Intermediate", duration: 20, reps: "Match play", desc: "Kuasai net position — kunci memenangkan rally di padel.", steps: ["Serve & approach ke net", "Posisi 2m dari net, cover tengah", "Volley ke kaki lawan atau sudut", "Jika di-lob, bandeja/vibora", "Maintain net position"], tips: "Tim di net menang 70% rally. Jangan mundur kecuali terpaksa!", muscles: ["Kaki", "Core", "Mental"], icon: "🧠",
    videos: [
      { title: "How to Win at the Net", channel: "The Padel School", ytId: "IhKDbLrcDrM", coach: "Sandy Farquharson", desc: "Strategi menguasai net position" },
      { title: "Tactical Positioning", channel: "Padel Academy 305", ytId: "TBwVEBJh_aI", coach: "Julian Wortelboer", desc: "Taktik posisi di padel doubles" },
    ]
  },
];

const TECHNIQUES = [
  { id: 1, name: "Continental Grip", cat: "Fundamentals", difficulty: 1, desc: "Grip dasar padel. Pegang seperti palu.", keyPoints: ["Knuckle telunjuk di bevel atas", "Grip relaxed", "Sama untuk FH & BH volley"], common_mistakes: ["Grip terlalu kencang", "Ganti grip saat rally"] },
  { id: 2, name: "Split Step", cat: "Footwork", difficulty: 1, desc: "Hop kecil sebelum lawan pukul bola.", keyPoints: ["Hop ringan saat lawan pukul", "Mendarat di balls of feet", "Siap ke segala arah"], common_mistakes: ["Terlalu lambat", "Flat-footed"] },
  { id: 3, name: "Net Position", cat: "Tactics", difficulty: 2, desc: "Net = power position di padel.", keyPoints: ["Maju setelah serve/return dalam", "Jaga ~2m dari net", "Cover lorong dengan partner"], common_mistakes: ["Terlalu dekat net", "Terlalu jauh"] },
  { id: 4, name: "Chiquita", cat: "Advanced", difficulty: 3, desc: "Soft dink melewati net rendah.", keyPoints: ["Backswing minimal", "Bola jatuh di kaki lawan", "Saat lawan terlalu dekat net"], common_mistakes: ["Terlalu keras", "Terlalu tinggi"] },
];

const GEAR = [
  { cat: "Racket", items: [
    { name: "Bullpadel Vertex 04", type: "Power", level: "Adv", price: "Rp 3.5jt", rating: 4.8, desc: "Diamond shape, carbon. Agresif smash." },
    { name: "Head Alpha Pro", type: "Control", level: "Int", price: "Rp 2.8jt", rating: 4.6, desc: "Round shape, sweet spot besar." },
    { name: "Adidas Metalbone", type: "Power", level: "Adv", price: "Rp 4.2jt", rating: 4.9, desc: "Carbon 3K, max power. Pro choice." },
  ]},
  { cat: "Sepatu", items: [
    { name: "Asics Gel-Padel Pro 5", type: "Clay", level: "All", price: "Rp 1.8jt", rating: 4.7, desc: "Grip herringbone, gel cushioning." },
    { name: "Nike Air Zoom Vapor", type: "All", level: "All", price: "Rp 2.2jt", rating: 4.5, desc: "Lightweight, responsive." },
    { name: "Joma Slam", type: "Clay", level: "All", price: "Rp 1.2jt", rating: 4.4, desc: "Value terbaik, durabilitas tinggi." },
  ]},
  { cat: "Apparel", items: [
    { name: "NOX Dry-Fit Polo", type: "Top", level: "All", price: "Rp 450rb", rating: 4.3, desc: "Quick-dry, UV protection." },
    { name: "Bullpadel Short", type: "Bottom", level: "All", price: "Rp 380rb", rating: 4.5, desc: "Stretch fabric, ball pocket." },
    { name: "Head Wristband", type: "Acc", level: "All", price: "Rp 120rb", rating: 4.2, desc: "Absorbent, jaga grip kering." },
  ]},
];

const WARMUPS = [
  { name: "Arm Circles", dur: "30s", icon: "🔄" }, { name: "Lunges", dur: "10/kaki", icon: "🦵" },
  { name: "Side Shuffle", dur: "1min", icon: "↔️" }, { name: "Wrist Rotation", dur: "30s", icon: "✋" },
  { name: "Light Rally", dur: "5min", icon: "🏓" },
];

// ── Components ──
const Badge = ({ children, color = C.accent }) => <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 20, background: color + "20", color, fontSize: 11, fontWeight: 600 }}>{children}</span>;
const Stars = ({ r }) => <span style={{ color: C.yellow, fontSize: 12 }}>{"★".repeat(Math.floor(r))}<span style={{ color: C.textMuted, marginLeft: 4, fontSize: 11 }}>{r}</span></span>;

// ── Scoreboard Component ──
function LiveScoreboard({ game, onScore, onUndo, onFinish, onReset }) {
  const m = GAME_MODES.find(g => g.id === game.mode);
  const isSimple = m.isAmericano || m.isMexicano;
  const isTB = m.isSuperTB;
  const isStd = !isSimple && !isTB;
  const elapsed = Math.floor((Date.now() - game.started) / 1000);
  const [time, setTime] = useState(elapsed);
  useEffect(() => { const t = setInterval(() => setTime(Math.floor((Date.now() - game.started) / 1000)), 1000); return () => clearInterval(t); }, [game.started]);
  const fmt = (s) => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;

  const renderTeamScore = (teamNum) => {
    const t = teamNum === 1 ? game.team1 : game.team2;
    const isServing = game.server === teamNum;
    return (
      <div onClick={() => !game.finished && onScore(teamNum)} style={{
        flex: 1, padding: "18px 12px", cursor: game.finished ? "default" : "pointer",
        background: game.finished ? C.surface : teamNum === 1 ? "rgba(0,229,160,0.06)" : "rgba(59,130,246,0.06)",
        borderRadius: 16, textAlign: "center", transition: "all 0.15s",
        border: `2px solid ${game.finished ? C.border : teamNum === 1 ? C.borderAccent : "rgba(59,130,246,0.2)"}`,
        position: "relative", userSelect: "none"
      }}>
        {isServing && !game.finished && <div style={{ position: "absolute", top: 8, right: 10, fontSize: 12 }}>🎾</div>}
        <div style={{ fontSize: 12, fontWeight: 700, color: C.textMuted, marginBottom: 4, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
          <input value={t.name} onChange={e => { t.name = e.target.value; }} onClick={e => e.stopPropagation()}
            style={{ background: "transparent", border: "none", color: C.textMuted, fontSize: 12, fontWeight: 700, textAlign: "center", width: 80, outline: "none" }} />
        </div>

        {/* Set scores for standard */}
        {isStd && (
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 6 }}>
            {t.games.map((g, i) => (
              <div key={i} style={{
                background: i === game.currentSet ? C.accentGlow : C.surface,
                borderRadius: 6, padding: "2px 8px", fontSize: 14, fontWeight: 800,
                color: i === game.currentSet ? C.text : C.textDim,
                border: `1px solid ${i === game.currentSet ? C.borderAccent : C.border}`
              }}>{g}</div>
            ))}
          </div>
        )}

        {/* Point display */}
        <div style={{
          fontSize: isSimple ? 56 : isTB ? 52 : 44, fontWeight: 900, letterSpacing: -2,
          color: game.finished ? (
            isSimple ? (teamNum === 1 ? (game.team1.points > game.team2.points ? C.accent : C.red) : (game.team2.points > game.team1.points ? C.accent : C.red))
            : C.text
          ) : C.text,
          fontFamily: "'Manrope', sans-serif", lineHeight: 1.1
        }}>
          {isSimple || isTB ? (teamNum === 1 ? game.team1.points : game.team2.points) : getPointDisplay(game, teamNum)}
        </div>

        {isStd && (
          <div style={{ fontSize: 10, color: C.textDim, marginTop: 4 }}>
            {game.tiebreak ? "TIEBREAK" : `Set ${game.currentSet + 1}`} · {t.sets || 0} set won
          </div>
        )}
        {!game.finished && <div style={{ fontSize: 10, color: C.textDim, marginTop: 6, opacity: 0.6 }}>TAP TO SCORE</div>}
      </div>
    );
  };

  return (
    <div>
      {/* Mode header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 20 }}>{m.icon}</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{m.name}</div>
            <div style={{ fontSize: 11, color: C.textDim }}>{fmt(time)} elapsed</div>
          </div>
        </div>
        {game.finished && <Badge color={C.yellow}>MATCH COMPLETE</Badge>}
      </div>

      {/* Scoreboard */}
      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        {renderTeamScore(1)}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 800, color: C.textDim, minWidth: 24 }}>
          {game.finished ? "🏆" : "vs"}
        </div>
        {renderTeamScore(2)}
      </div>

      {/* Americano/Mexicano progress */}
      {isSimple && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.textDim, marginBottom: 4 }}>
            <span>Progress</span>
            <span>{game.team1.points + game.team2.points} / {m.pointsPerRound} poin</span>
          </div>
          <div style={{ height: 6, background: C.surface, borderRadius: 3, overflow: "hidden", display: "flex" }}>
            <div style={{ width: `${(game.team1.points / m.pointsPerRound) * 100}%`, background: C.accent, transition: "width 0.3s" }} />
            <div style={{ width: `${(game.team2.points / m.pointsPerRound) * 100}%`, background: C.blue, transition: "width 0.3s" }} />
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onUndo} disabled={!game.history?.length} style={{
          flex: 1, padding: "10px", borderRadius: 10, border: `1px solid ${C.border}`,
          background: "transparent", color: game.history?.length ? C.textMuted : C.textDim,
          fontSize: 12, fontWeight: 700, cursor: "pointer", opacity: game.history?.length ? 1 : 0.4
        }}>↩ Undo</button>
        {game.finished ? (
          <>
            <button onClick={onFinish} style={{ flex: 2, padding: "10px", borderRadius: 10, border: "none", background: C.accent, color: C.bg, fontSize: 13, fontWeight: 800, cursor: "pointer" }}>💾 Simpan ke History</button>
            <button onClick={onReset} style={{ flex: 1, padding: "10px", borderRadius: 10, border: `1px solid ${C.border}`, background: "transparent", color: C.textMuted, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>↺ New</button>
          </>
        ) : (
          <button onClick={onReset} style={{ flex: 1, padding: "10px", borderRadius: 10, border: `1px solid ${C.red}30`, background: "transparent", color: C.red, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>✕ Reset</button>
        )}
      </div>

      {/* Point-by-point mini log */}
      {game.history?.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ fontSize: 11, color: C.textDim, cursor: "pointer", padding: "6px 0" }}>
            📋 Point log ({game.history.length} points)
          </summary>
          <div style={{ maxHeight: 120, overflowY: "auto", marginTop: 6 }}>
            {game.history.slice().reverse().slice(0, 20).map((h, i) => {
              const idx = game.history.length - i;
              return (
                <div key={i} style={{ fontSize: 10, color: C.textDim, padding: "2px 0", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between" }}>
                  <span>#{idx}</span>
                  <span>{h.team1?.points ?? "?"} - {h.team2?.points ?? "?"}</span>
                  <span>Serve: {h.server === 1 ? "T1" : "T2"}</span>
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}

// ── Court SVG ──
function CourtSVG({ highlight }) {
  return (
    <svg viewBox="0 0 200 300" style={{ width: "100%", maxWidth: 150, height: "auto" }}>
      <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1a5c3a" /><stop offset="100%" stopColor="#0f3d25" /></linearGradient></defs>
      <rect x="10" y="10" width="180" height="280" rx="4" fill="url(#cg)" stroke="#2d8a5e" strokeWidth="2" />
      <line x1="10" y1="150" x2="190" y2="150" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <line x1="100" y1="10" x2="100" y2="290" stroke="#fff" strokeWidth="0.8" opacity="0.4" />
      <line x1="10" y1="80" x2="190" y2="80" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
      <line x1="10" y1="220" x2="190" y2="220" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
      <rect x="5" y="147" width="190" height="6" rx="1" fill={C.accent} opacity="0.3" />
      {highlight === "net" && <rect x="10" y="120" width="180" height="60" rx="3" fill={C.yellow} opacity="0.15" />}
    </svg>
  );
}

// ── Splash ──
function Splash({ onDone }) {
  const [p, setP] = useState(0);
  useEffect(() => { const t = setInterval(() => setP(v => { if (v >= 100) { clearInterval(t); setTimeout(onDone, 200); return 100; } return v + Math.random() * 18 + 5; }), 100); return () => clearInterval(t); }, [onDone]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 10000, background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 80, height: 80, borderRadius: 20, background: `linear-gradient(135deg, ${C.accent}, ${C.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, boxShadow: `0 8px 32px ${C.accentGlow}`, animation: "pulse 1.5s ease infinite" }}>🏓</div>
      <div style={{ marginTop: 20, fontSize: 28, fontWeight: 800, color: C.text }}>Padel<span style={{ color: C.accent }}>Pro</span></div>
      <div style={{ fontSize: 11, color: C.textDim, marginTop: 4, letterSpacing: 2, textTransform: "uppercase" }}>PWA v3.0 · Live Scoring</div>
      <div style={{ width: 180, height: 3, background: C.surface, borderRadius: 2, marginTop: 24, overflow: "hidden" }}>
        <div style={{ height: "100%", background: C.accent, borderRadius: 2, width: `${Math.min(p, 100)}%`, transition: "width 0.1s" }} />
      </div>
    </div>
  );
}

// ── Bottom Nav ──
function BNav({ tabs, active, onChange }) {
  return (
    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 900, background: `${C.surface}ee`, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-around", padding: "4px 0 env(safe-area-inset-bottom, 6px)", maxWidth: 480, margin: "0 auto" }}>
      {tabs.map(t => {
        const a = active === t.id;
        return (
          <button key={t.id} onClick={() => onChange(t.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, background: "none", border: "none", cursor: "pointer", padding: "5px 8px", color: a ? C.accent : C.textDim, transition: "all 0.2s", position: "relative" }}>
            {a && <div style={{ position: "absolute", top: -1, width: 16, height: 2, borderRadius: 1, background: C.accent }} />}
            <span style={{ fontSize: 18, transform: a ? "scale(1.15)" : "scale(1)", transition: "transform 0.2s" }}>{t.icon}</span>
            <span style={{ fontSize: 9, fontWeight: a ? 700 : 500 }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── MAIN APP ──
export default function PadelPro() {
  const [showSplash, setShowSplash] = useState(true);
  const [showInstall, setShowInstall] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [tab, setTab] = useState("home");
  const [selDrill, setSelDrill] = useState(null);
  const [selTech, setSelTech] = useState(null);
  const [drillCat, setDrillCat] = useState("All");
  const [gearCat, setGearCat] = useState("Racket");
  const [showMF, setShowMF] = useState(false);
  const [mf, setMF] = useState({ opponent: "", myScore: "", oppScore: "", notes: "" });
  const [timerOn, setTimerOn] = useState(false);
  const [timerS, setTimerS] = useState(0);
  const [warmDone, setWarmDone] = useState([]);

  // Scoring states
  const [scoreMode, setScoreMode] = useState(null); // null = selection, string = active mode
  const [liveGame, setLiveGame] = useState(null);

  // Persisted
  const [matchLog, setMatchLog, ml] = usePersist(SK.matches, []);
  const [streak, setStreak, sl] = usePersist(SK.streak, { count: 0, lastDate: null });
  const [favs, setFavs, fl] = usePersist(SK.favorites, []);
  const [profile, setProfile, pl] = usePersist(SK.profile, { name: "", level: "Beginner" });
  const [savedGames, setSavedGames, sgl] = usePersist(SK.liveGames, []);

  const intRef = useRef(null);
  const loaded = ml && sl && fl && pl && sgl;

  useEffect(() => { const a = () => setIsOnline(true), b = () => setIsOnline(false); window.addEventListener("online", a); window.addEventListener("offline", b); setIsOnline(navigator.onLine); return () => { window.removeEventListener("online", a); window.removeEventListener("offline", b); }; }, []);
  useEffect(() => { if (!showSplash) { const t = setTimeout(() => setShowInstall(true), 3000); return () => clearTimeout(t); } }, [showSplash]);
  useEffect(() => { if (timerOn) intRef.current = setInterval(() => setTimerS(s => s + 1), 1000); else clearInterval(intRef.current); return () => clearInterval(intRef.current); }, [timerOn]);

  const fmt = s => `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  const togFav = id => setFavs(p => p.includes(id) ? p.filter(f => f !== id) : [...p, id]);

  const tabs = [
    { id: "home", icon: "🏠", label: "Home" },
    { id: "score", icon: "📊", label: "Skor" },
    { id: "drills", icon: "🏋️", label: "Drills" },
    { id: "technique", icon: "📖", label: "Teknik" },
    { id: "match", icon: "🏆", label: "Match" },
    { id: "gear", icon: "🎾", label: "Gear" },
  ];

  const dCats = ["All", "⭐ Fav", ...new Set(DRILLS.map(d => d.cat))];
  const fDrills = drillCat === "All" ? DRILLS : drillCat === "⭐ Fav" ? DRILLS.filter(d => favs.includes(d.id)) : DRILLS.filter(d => d.cat === drillCat);

  const addMatch = () => {
    if (!mf.opponent || !mf.myScore || !mf.oppScore) return;
    const won = parseInt(mf.myScore) > parseInt(mf.oppScore);
    setMatchLog(p => [{ ...mf, id: Date.now(), won, date: new Date().toLocaleDateString("id-ID") }, ...p]);
    setMF({ opponent: "", myScore: "", oppScore: "", notes: "" }); setShowMF(false);
    const today = new Date().toISOString().split("T")[0];
    if (streak.lastDate !== today) { const y = new Date(Date.now() - 86400000).toISOString().split("T")[0]; setStreak({ count: streak.lastDate === y ? streak.count + 1 : 1, lastDate: today }); }
  };

  const wr = matchLog.length > 0 ? Math.round((matchLog.filter(m => m.won).length / matchLog.length) * 100) : 0;

  // Scoring handlers
  const startGame = (modeId) => { setScoreMode(modeId); setLiveGame(createGameState(modeId)); };
  const handleScore = (team) => { if (liveGame && !liveGame.finished) setLiveGame(scorePoint(liveGame, team)); };
  const handleUndo = () => {
    if (liveGame?.history?.length) {
      const prev = liveGame.history[liveGame.history.length - 1];
      prev.history = liveGame.history.slice(0, -1);
      setLiveGame(prev);
    }
  };
  const handleFinishGame = () => {
    if (!liveGame) return;
    const m = GAME_MODES.find(g => g.id === liveGame.mode);
    const t1 = liveGame.team1, t2 = liveGame.team2;
    const isSimple = m.isAmericano || m.isMexicano || m.isSuperTB;
    const myS = isSimple ? t1.points : (t1.games ? t1.games.join("-") : t1.sets);
    const opS = isSimple ? t2.points : (t2.games ? t2.games.join("-") : t2.sets);
    const won = isSimple ? t1.points > t2.points : (t1.sets > t2.sets);
    const entry = {
      id: Date.now(), opponent: t2.name, myScore: String(myS), oppScore: String(opS),
      won, date: new Date().toLocaleDateString("id-ID"),
      notes: `${m.name} — ${fmt(Math.floor((Date.now() - liveGame.started) / 1000))}`,
      mode: liveGame.mode
    };
    setMatchLog(p => [entry, ...p]);
    setSavedGames(p => [{ ...liveGame, history: [] }, ...p].slice(0, 50));
    setScoreMode(null); setLiveGame(null);
  };
  const handleResetGame = () => { if (scoreMode) setLiveGame(createGameState(scoreMode)); else { setScoreMode(null); setLiveGame(null); } };

  if (showSplash) return <Splash onDone={() => setShowSplash(false)} />;

  // ── SCORE TAB ──
  const renderScore = () => {
    if (liveGame) {
      return <LiveScoreboard game={liveGame} onScore={handleScore} onUndo={handleUndo} onFinish={handleFinishGame} onReset={() => { setScoreMode(null); setLiveGame(null); }} />;
    }
    return (
      <div>
        <div style={{ fontSize: 13, color: C.textMuted, marginBottom: 14, lineHeight: 1.6 }}>
          Pilih format skor dan tap layar untuk menambah poin. Semua format padel tersedia!
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {GAME_MODES.map(m => (
            <button key={m.id} onClick={() => startGame(m.id)} style={{
              background: C.card, borderRadius: 14, padding: 16,
              border: `1px solid ${C.border}`, cursor: "pointer", textAlign: "left",
              transition: "all 0.2s", display: "flex", gap: 14, alignItems: "center"
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: 12, flexShrink: 0,
                background: m.color + "20", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 24, border: `1px solid ${m.color}30`
              }}>{m.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{m.name}</div>
                <div style={{ fontSize: 12, color: C.textDim, marginTop: 2 }}>{m.desc}</div>
              </div>
              <div style={{ fontSize: 18, color: C.textDim }}>→</div>
            </button>
          ))}
        </div>

        {/* Recent live games */}
        {savedGames.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 8 }}>🕐 Game Terakhir (Live Score)</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {savedGames.slice(0, 5).map((g, i) => {
                const gm = GAME_MODES.find(x => x.id === g.mode);
                const isS = gm?.isAmericano || gm?.isMexicano || gm?.isSuperTB;
                return (
                  <div key={i} style={{ background: C.card, borderRadius: 10, padding: 12, border: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 16 }}>{gm?.icon}</span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{g.team1.name} vs {g.team2.name}</div>
                        <div style={{ fontSize: 10, color: C.textDim }}>{gm?.name}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: C.accent }}>
                      {isS ? `${g.team1.points}-${g.team2.points}` : (g.team1.games ? g.team1.games.join(",") + " / " + g.team2.games.join(",") : "?")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── HOME ──
  const renderHome = () => (
    <div>
      <div style={{ background: `linear-gradient(135deg, ${C.card}, ${C.surface})`, borderRadius: 16, padding: 18, marginBottom: 16, border: `1px solid ${C.border}`, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -30, right: -30, width: 120, height: 120, borderRadius: "50%", background: C.accentGlow, filter: "blur(40px)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative" }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${C.accent}, ${C.blue})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 800, color: C.bg }}>{profile.name ? profile.name[0].toUpperCase() : "P"}</div>
          <div style={{ flex: 1 }}>
            {profile.name ? (
              <><div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{profile.name}</div><div style={{ fontSize: 12, color: C.textMuted }}>{profile.level}</div></>
            ) : (
              <><div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Selamat Datang!</div>
              <input placeholder="Ketik nama..." onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} style={{ marginTop: 4, width: "100%", padding: "6px 10px", borderRadius: 8, background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontSize: 13, outline: "none" }} /></>
            )}
          </div>
          {streak.count > 0 && <div style={{ textAlign: "center" }}><div style={{ fontSize: 24 }}>🔥</div><div style={{ fontSize: 18, fontWeight: 800, color: C.orange }}>{streak.count}</div><div style={{ fontSize: 9, color: C.textDim }}>streak</div></div>}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
        {[{ v: matchLog.length, l: "Match", c: C.accent }, { v: `${wr}%`, l: "Win Rate", c: C.yellow }, { v: DRILLS.reduce((a, d) => a + (d.videos?.length || 0), 0), l: "Videos", c: C.red }, { v: savedGames.length, l: "Live", c: C.purple }].map((s, i) => (
          <div key={i} style={{ background: C.card, borderRadius: 12, padding: "12px 6px", textAlign: "center", border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 9, color: C.textDim }}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Quick start - featuring SCORE prominently */}
      <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 10 }}>Quick Start</div>
      <button onClick={() => setTab("score")} style={{
        width: "100%", padding: 18, borderRadius: 16, border: `2px solid ${C.borderAccent}`,
        background: `linear-gradient(135deg, ${C.accentGlow}, ${C.accentGlow2})`,
        cursor: "pointer", textAlign: "left", marginBottom: 12, display: "flex", alignItems: "center", gap: 14
      }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${C.accent}, ${C.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>📊</div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: C.accent }}>Live Scoring</div>
          <div style={{ fontSize: 12, color: C.textMuted }}>7 format: Standard, Golden Point, Americano, Mexicano...</div>
        </div>
      </button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
        {[{ icon: "🏋️", label: "Drills", t: "drills" }, { icon: "🏆", label: "Match Log", t: "match" }, { icon: "🎾", label: "Gear", t: "gear" }].map((a, i) => (
          <button key={i} onClick={() => setTab(a.t)} style={{ background: C.card, borderRadius: 12, padding: 14, border: `1px solid ${C.border}`, cursor: "pointer", textAlign: "center" }}>
            <div style={{ fontSize: 24, marginBottom: 4 }}>{a.icon}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{a.label}</div>
          </button>
        ))}
      </div>

      <div style={{ background: `linear-gradient(135deg, ${C.accentGlow2}, transparent)`, borderRadius: 14, padding: 16, border: `1px solid ${C.borderAccent}` }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: C.yellow, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>💡 Tip</div>
        <div style={{ fontSize: 13, color: C.textMuted, lineHeight: 1.6 }}>Tim yang menguasai <span style={{ color: C.accent, fontWeight: 600 }}>net position</span> menang 70% rally di padel!</div>
      </div>
    </div>
  );

  // ── DRILLS ──
  const renderDrills = () => (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, background: C.card, borderRadius: 12, padding: "10px 14px", border: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: "monospace", color: timerOn ? C.accent : C.text, letterSpacing: 2, flex: 1 }}>{fmt(timerS)}</div>
        <button onClick={() => setTimerOn(!timerOn)} style={{ padding: "6px 14px", borderRadius: 8, border: "none", cursor: "pointer", background: timerOn ? C.red : C.accent, color: timerOn ? "#fff" : C.bg, fontSize: 12, fontWeight: 700 }}>{timerOn ? "⏸" : "▶"}</button>
        <button onClick={() => { setTimerOn(false); setTimerS(0); }} style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${C.border}`, background: "transparent", color: C.textDim, fontSize: 12, cursor: "pointer" }}>↺</button>
      </div>
      <details style={{ marginBottom: 12 }}>
        <summary style={{ fontSize: 12, fontWeight: 700, color: C.accent, cursor: "pointer", padding: "6px 12px", background: C.accentGlow2, borderRadius: 10, border: `1px solid ${C.borderAccent}`, display: "flex", justifyContent: "space-between" }}>
          <span>🔥 Warmup</span><span style={{ color: C.textDim }}>{warmDone.length}/{WARMUPS.length}</span>
        </summary>
        <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
          {WARMUPS.map((w, i) => { const d = warmDone.includes(i); return (
            <div key={i} onClick={() => setWarmDone(p => d ? p.filter(x => x !== i) : [...p, i])} style={{ background: d ? C.accentGlow2 : C.card, borderRadius: 8, padding: 8, border: `1px solid ${d ? C.borderAccent : C.border}`, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, opacity: d ? 0.6 : 1 }}>
              <span style={{ fontSize: 14 }}>{d ? "✅" : w.icon}</span>
              <span style={{ fontSize: 12, fontWeight: 600, color: C.text, textDecoration: d ? "line-through" : "none", flex: 1 }}>{w.name}</span>
              <span style={{ fontSize: 10, color: C.textDim }}>{w.dur}</span>
            </div>
          ); })}
        </div>
      </details>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 12 }}>
        {dCats.map(c => <button key={c} onClick={() => setDrillCat(c)} style={{ padding: "5px 10px", borderRadius: 16, border: `1px solid ${drillCat === c ? C.accent : C.border}`, background: drillCat === c ? C.accentGlow : "transparent", color: drillCat === c ? C.accent : C.textMuted, fontSize: 10, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>{c}</button>)}
      </div>
      {fDrills.length === 0 ? <div style={{ textAlign: "center", padding: 24, color: C.textDim, fontSize: 12 }}>⭐ Belum ada favorit. Tap ❤️!</div> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {fDrills.map(d => (
            <div key={d.id} style={{ background: selDrill?.id === d.id ? C.cardHover : C.card, borderRadius: 14, padding: 14, border: `1px solid ${selDrill?.id === d.id ? C.borderAccent : C.border}`, transition: "all 0.2s" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }} onClick={() => setSelDrill(selDrill?.id === d.id ? null : d)} role="button">
                <div style={{ flex: 1, cursor: "pointer" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}><span style={{ fontSize: 18 }}>{d.icon}</span><span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{d.name}</span></div>
                  <div style={{ display: "flex", gap: 4, marginBottom: 3 }}><Badge>{d.cat}</Badge><Badge color={d.level === "Beginner" ? C.blue : d.level === "Intermediate" ? C.yellow : C.red}>{d.level}</Badge>{d.videos && <Badge color={C.red}>🎬 {d.videos.length} video</Badge>}</div>
                  <div style={{ fontSize: 10, color: C.textDim }}>{d.duration}m · {d.reps}</div>
                </div>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <button onClick={e => { e.stopPropagation(); togFav(d.id); }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, padding: 2 }}>{favs.includes(d.id) ? "❤️" : "🤍"}</button>
                  <span style={{ fontSize: 14, color: C.textDim, transform: selDrill?.id === d.id ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▾</span>
                </div>
              </div>
              {selDrill?.id === d.id && (
                <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}`, animation: "fadeIn 0.3s" }}>
                  <p style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, margin: "0 0 12px" }}>{d.desc}</p>

                  {/* VIDEO TUTORIALS */}
                  {d.videos && d.videos.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: C.red, marginBottom: 8, textTransform: "uppercase", letterSpacing: 1, display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: 14 }}>🎬</span> Video Tutorial dari Ahli
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {d.videos.map((v, vi) => (
                          <div key={vi} style={{ borderRadius: 12, overflow: "hidden", border: `1px solid ${C.border}`, background: C.surface }}>
                            <div style={{ position: "relative", paddingBottom: "56.25%", height: 0, overflow: "hidden", background: "#000" }}>
                              <iframe
                                src={`https://www.youtube.com/embed/${v.ytId}?rel=0&modestbranding=1`}
                                title={v.title}
                                style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: "none" }}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                            <div style={{ padding: "10px 12px" }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 2 }}>{v.title}</div>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                                <span style={{ fontSize: 10, background: C.red + "20", color: C.red, padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>▶ YouTube</span>
                                <span style={{ fontSize: 10, color: C.accent, fontWeight: 600 }}>{v.channel}</span>
                              </div>
                              <div style={{ fontSize: 11, color: C.textDim, lineHeight: 1.4 }}>
                                👤 {v.coach} — {v.desc}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ background: C.surface, borderRadius: 10, padding: 12, marginBottom: 10 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: C.accent, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>Steps</div>
                    {d.steps.map((s, i) => <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6, fontSize: 12, color: C.text, lineHeight: 1.4 }}><span style={{ color: C.accent, fontWeight: 700 }}>{i+1}.</span> {s}</div>)}
                  </div>
                  <div style={{ background: C.accentGlow2, borderRadius: 10, padding: 10, border: `1px solid ${C.borderAccent}` }}>
                    <div style={{ fontSize: 10, fontWeight: 700, color: C.yellow }}>💡 TIP</div>
                    <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.5 }}>{d.tips}</div>
                  </div>
                  <div style={{ display: "flex", gap: 4, marginTop: 8, flexWrap: "wrap" }}>
                    {d.muscles.map(m => <Badge key={m} color={C.purple}>{m}</Badge>)}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ── TECHNIQUE ──
  const renderTech = () => (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <CourtSVG highlight={selTech?.cat === "Tactics" ? "net" : null} />
        <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 700, color: C.accent, marginBottom: 4 }}>Padel Court</div><div style={{ fontSize: 11, color: C.textDim, lineHeight: 1.5 }}>20x10m, dinding kaca = bagian dari permainan!</div></div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {TECHNIQUES.map(t => (
          <div key={t.id} onClick={() => setSelTech(selTech?.id === t.id ? null : t)} style={{ background: selTech?.id === t.id ? C.cardHover : C.card, borderRadius: 14, padding: 14, cursor: "pointer", border: `1px solid ${selTech?.id === t.id ? C.borderAccent : C.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{t.name}</div><div style={{ display: "flex", gap: 4, marginTop: 3 }}><Badge>{t.cat}</Badge><span style={{ fontSize: 11, color: C.yellow }}>{"●".repeat(t.difficulty)}{"○".repeat(3-t.difficulty)}</span></div></div>
              <span style={{ fontSize: 14, color: C.textDim, transform: selTech?.id === t.id ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▾</span>
            </div>
            {selTech?.id === t.id && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}`, animation: "fadeIn 0.3s" }}>
                <p style={{ fontSize: 12, color: C.textMuted, lineHeight: 1.5, margin: "0 0 10px" }}>{t.desc}</p>
                <div style={{ marginBottom: 10 }}><div style={{ fontSize: 11, fontWeight: 700, color: C.accent, marginBottom: 4 }}>✅ Key Points</div>
                  {t.keyPoints.map((p, i) => <div key={i} style={{ fontSize: 12, color: C.text, marginBottom: 3, paddingLeft: 12 }}>→ {p}</div>)}</div>
                <div style={{ background: "rgba(239,68,68,0.06)", borderRadius: 10, padding: 10, border: "1px solid rgba(239,68,68,0.12)" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: C.red, marginBottom: 4 }}>❌ Kesalahan Umum</div>
                  {t.common_mistakes.map((m, i) => <div key={i} style={{ fontSize: 11, color: C.textMuted, marginBottom: 2 }}>• {m}</div>)}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  // ── MATCH LOG ──
  const renderMatch = () => (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 14 }}>
        {[{ l: "Matches", v: matchLog.length, i: "🏆" }, { l: "Win Rate", v: `${wr}%`, i: "📊" }, { l: "Wins", v: matchLog.filter(m => m.won).length, i: "✅" }].map((s, i) => (
          <div key={i} style={{ background: C.card, borderRadius: 12, padding: 12, textAlign: "center", border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 18, marginBottom: 2 }}>{s.i}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{s.v}</div>
            <div style={{ fontSize: 10, color: C.textDim }}>{s.l}</div>
          </div>
        ))}
      </div>
      <button onClick={() => setShowMF(!showMF)} style={{ width: "100%", padding: 10, borderRadius: 12, border: `1px dashed ${C.borderAccent}`, background: C.accentGlow2, color: C.accent, fontSize: 13, fontWeight: 700, cursor: "pointer", marginBottom: 14 }}>
        {showMF ? "✕ Batal" : "+ Manual Entry"}
      </button>
      <div style={{ textAlign: "center", marginBottom: 14 }}>
        <button onClick={() => setTab("score")} style={{ padding: "8px 20px", borderRadius: 10, border: `1px solid ${C.borderAccent}`, background: C.accentGlow, color: C.accent, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>📊 Atau gunakan Live Scoring →</button>
      </div>
      {showMF && (
        <div style={{ background: C.card, borderRadius: 14, padding: 14, marginBottom: 14, border: `1px solid ${C.borderAccent}`, animation: "fadeIn 0.3s" }}>
          {[{ k: "opponent", l: "Lawan", p: "Nama", t: "text" }, { k: "myScore", l: "Skor Kamu", p: "6", t: "number" }, { k: "oppScore", l: "Skor Lawan", p: "4", t: "number" }, { k: "notes", l: "Catatan", p: "Notes...", t: "text" }].map(f => (
            <div key={f.k} style={{ marginBottom: 8 }}>
              <label style={{ fontSize: 10, color: C.textDim, fontWeight: 600, display: "block", marginBottom: 3 }}>{f.l}</label>
              <input type={f.t} value={mf[f.k]} placeholder={f.p} onChange={e => setMF(p => ({ ...p, [f.k]: e.target.value }))} style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 12, outline: "none", boxSizing: "border-box" }} />
            </div>
          ))}
          <button onClick={addMatch} style={{ width: "100%", padding: 10, borderRadius: 10, border: "none", background: C.accent, color: C.bg, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>💾 Simpan</button>
        </div>
      )}
      {matchLog.length === 0 ? <div style={{ textAlign: "center", padding: 24, color: C.textDim }}>🎾<br /><span style={{ fontSize: 12 }}>Belum ada match</span></div> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {matchLog.map(m => (
            <div key={m.id} style={{ background: C.card, borderRadius: 12, padding: 12, border: `1px solid ${C.border}`, borderLeft: `3px solid ${m.won ? C.accent : C.red}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div><div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>vs {m.opponent}</div><div style={{ fontSize: 10, color: C.textDim }}>{m.date} {m.mode ? `· ${GAME_MODES.find(g => g.id === m.mode)?.icon || ""} ${GAME_MODES.find(g => g.id === m.mode)?.name || ""}` : ""}</div></div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: m.won ? C.accent : C.red }}>{m.myScore} - {m.oppScore}</div>
                  <Badge color={m.won ? C.accent : C.red}>{m.won ? "W" : "L"}</Badge>
                </div>
              </div>
              {m.notes && <div style={{ fontSize: 11, color: C.textMuted, marginTop: 6, fontStyle: "italic" }}>💬 {m.notes}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ── GEAR ──
  const renderGear = () => (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        {GEAR.map(g => <button key={g.cat} onClick={() => setGearCat(g.cat)} style={{ flex: 1, padding: "8px 6px", borderRadius: 10, border: `1px solid ${gearCat === g.cat ? C.accent : C.border}`, background: gearCat === g.cat ? C.accentGlow : "transparent", color: gearCat === g.cat ? C.accent : C.textDim, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{g.cat === "Racket" ? "🏓" : g.cat === "Sepatu" ? "👟" : "👕"} {g.cat}</button>)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {GEAR.find(g => g.cat === gearCat)?.items.map((it, i) => (
          <div key={i} style={{ background: C.card, borderRadius: 14, padding: 14, border: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
              <div><div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{it.name}</div><Stars r={it.rating} /></div>
              <div style={{ background: C.accentGlow, color: C.accent, padding: "3px 8px", borderRadius: 8, fontSize: 12, fontWeight: 800 }}>{it.price}</div>
            </div>
            <div style={{ display: "flex", gap: 4, marginBottom: 6 }}><Badge>{it.type}</Badge><Badge color={C.blue}>{it.level}</Badge></div>
            <div style={{ fontSize: 11, color: C.textMuted, lineHeight: 1.4 }}>{it.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ background: C.bg, minHeight: "100vh", color: C.text, fontFamily: "'Manrope', sans-serif", maxWidth: 480, margin: "0 auto", overflowX: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 3px; } ::-webkit-scrollbar-thumb { background: ${C.textDim}; border-radius: 3px; }
        input::placeholder { color: ${C.textDim}; }
        details > summary { list-style: none; } details > summary::-webkit-details-marker { display: none; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
        @keyframes slideUp { from { transform: translateY(80px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      `}</style>

      {!isOnline && <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999, background: C.orange, padding: "5px 16px", textAlign: "center", fontSize: 11, fontWeight: 700, color: "#fff" }}>📴 Offline — data tersimpan lokal</div>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 16px 2px", fontSize: 10, fontWeight: 600, color: C.textDim }}>
        <span>{new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {streak.count > 0 && <span style={{ color: C.orange }}>🔥{streak.count}d</span>}
          <span style={{ color: isOnline ? C.accent : C.orange }}>{isOnline ? "●" : "○"}</span>
        </div>
      </div>

      <div style={{ padding: "6px 16px 12px", background: `linear-gradient(180deg, ${C.accentGlow2} 0%, transparent 100%)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: `linear-gradient(135deg, ${C.accent}, ${C.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, boxShadow: `0 2px 8px ${C.accentGlow}` }}>🏓</div>
            <div><div style={{ fontSize: 18, fontWeight: 800 }}>Padel<span style={{ color: C.accent }}>Pro</span></div><div style={{ fontSize: 9, color: C.textDim, letterSpacing: 1.5, textTransform: "uppercase" }}>Live Score · Coach · Track</div></div>
          </div>
          <div style={{ background: C.accentGlow, padding: "3px 8px", borderRadius: 6, fontSize: 9, fontWeight: 800, color: C.accent, border: `1px solid ${C.borderAccent}` }}>v3.0</div>
        </div>
      </div>

      <div style={{ padding: "4px 16px 85px" }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
          {tabs.find(t => t.id === tab)?.icon} {tab === "home" ? "Dashboard" : tab === "score" ? "Live Scoring" : tabs.find(t => t.id === tab)?.label}
        </div>
        {!loaded ? <div style={{ textAlign: "center", padding: 30, color: C.textDim, fontSize: 12 }}>Loading...</div> : (
          <>
            {tab === "home" && renderHome()}
            {tab === "score" && renderScore()}
            {tab === "drills" && renderDrills()}
            {tab === "technique" && renderTech()}
            {tab === "match" && renderMatch()}
            {tab === "gear" && renderGear()}
          </>
        )}
      </div>

      <BNav tabs={tabs} active={tab} onChange={setTab} />

      {showInstall && (
        <div style={{ position: "fixed", bottom: 65, left: 12, right: 12, maxWidth: 456, margin: "0 auto", zIndex: 1000, borderRadius: 14, background: `linear-gradient(135deg, ${C.card}, ${C.surface})`, border: `1px solid ${C.borderAccent}`, boxShadow: `0 8px 32px rgba(0,0,0,0.5)`, animation: "slideUp 0.4s cubic-bezier(0.16,1,0.3,1)", padding: 14 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: `linear-gradient(135deg, ${C.accent}, ${C.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🏓</div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>Install PadelPro</div><div style={{ fontSize: 11, color: C.textMuted }}>Offline, cepat, auto-save</div></div>
            <button onClick={() => setShowInstall(false)} style={{ background: "none", border: "none", color: C.textDim, fontSize: 16, cursor: "pointer" }}>✕</button>
          </div>
        </div>
      )}
    </div>
  );
}
