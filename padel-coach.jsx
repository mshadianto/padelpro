import { useState, useEffect, useRef, useCallback } from "react";

const COLORS = {
  bg: "#0a0e17",
  surface: "#111827",
  card: "#1a2235",
  cardHover: "#1f2b42",
  accent: "#00e5a0",
  accentDim: "#00b37d",
  accentGlow: "rgba(0,229,160,0.15)",
  accentGlow2: "rgba(0,229,160,0.08)",
  yellow: "#fbbf24",
  orange: "#f97316",
  red: "#ef4444",
  blue: "#3b82f6",
  purple: "#a78bfa",
  pink: "#ec4899",
  text: "#f1f5f9",
  textMuted: "#94a3b8",
  textDim: "#64748b",
  border: "rgba(255,255,255,0.06)",
  borderAccent: "rgba(0,229,160,0.2)",
};

// ── Persistent Storage Helpers ──
const STORAGE_KEYS = {
  matches: "padelpro:matches",
  streak: "padelpro:streak",
  favorites: "padelpro:favorites",
  profile: "padelpro:profile",
};

function usePersistedState(key, defaultValue) {
  const [value, setValue] = useState(defaultValue);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const result = await window.storage.get(key);
        if (result && result.value) {
          setValue(JSON.parse(result.value));
        }
      } catch (e) { /* key doesn't exist yet */ }
      setLoaded(true);
    })();
  }, [key]);

  const setPersisted = useCallback(async (newVal) => {
    const resolved = typeof newVal === "function" ? newVal(value) : newVal;
    setValue(resolved);
    try {
      await window.storage.set(key, JSON.stringify(resolved));
    } catch (e) { console.error("Storage error:", e); }
  }, [key, value]);

  return [value, setPersisted, loaded];
}

// ── Data ──
const DRILLS = [
  { id: 1, cat: "Serve", name: "Flat Power Serve", level: "Intermediate", duration: 15, reps: "20 serves", desc: "Latih servis flat dengan power maksimal. Fokus pada toss yang konsisten dan contact point tertinggi.", steps: ["Berdiri di baseline, kaki selebar bahu", "Toss bola sedikit ke depan & ke kanan", "Swing racket dari belakang kepala", "Contact di titik tertinggi, snap pergelangan", "Follow through ke arah target"], tips: "Jangan terlalu keras di awal. Fokus placement dulu, power akan datang.", muscles: ["Bahu", "Core", "Pergelangan"], icon: "🎯" },
  { id: 2, cat: "Volley", name: "Reflex Volley Drill", level: "Beginner", duration: 10, reps: "3 set x 2 min", desc: "Tingkatkan reflex volley di net dengan partner. Drill ini melatih reaksi cepat dan soft hands.", steps: ["Berdiri 2m dari net, partner di seberang", "Partner feed bola bergantian forehand/backhand", "Block volley dengan continental grip", "Fokus: racket di depan badan, langkah kecil", "Tingkatkan kecepatan feed bertahap"], tips: "Jangan swing! Volley padel itu tentang block dan redirect, bukan power.", muscles: ["Forearm", "Bahu", "Kaki"], icon: "⚡" },
  { id: 3, cat: "Bandeja", name: "Bandeja Masterclass", level: "Advanced", duration: 20, reps: "30 shots", desc: "Kuasai shot signature padel — bandeja. Slice overhead yang mengontrol rally dari net.", steps: ["Posisi sideways, racket di atas kepala", "Slice bola dengan open face racket", "Contact di depan badan, jangan terlalu tinggi", "Arahkan ke sudut lawan, spin ke dinding", "Recovery cepat ke posisi net"], tips: "Bandeja bukan smash! Tujuannya kontrol, bukan power. Biarkan bola bouncing ke glass.", muscles: ["Bahu", "Core", "Rotator Cuff"], icon: "🌀" },
  { id: 4, cat: "Defense", name: "Lob Recovery", level: "Beginner", duration: 12, reps: "15 lobs per side", desc: "Latih defensive lob saat tertekan. Beli waktu untuk reposition dan ambil kembali kontrol rally.", steps: ["Partner smash/bandeja dari net", "Open face racket, push bola tinggi & deep", "Target: bola mendarat di belakang service line", "Segera recovery ke posisi tengah", "Siap untuk rally berikutnya"], tips: "Lob yang bagus itu tinggi dan deep. Lebih baik terlalu tinggi daripada terlalu rendah.", muscles: ["Kaki", "Core", "Bahu"], icon: "🛡️" },
  { id: 5, cat: "Wall Play", name: "Glass Wall Returns", level: "Intermediate", duration: 15, reps: "25 returns", desc: "Master membaca bola dari dinding kaca — skill kunci yang membedakan padel dari tenis.", steps: ["Partner feed bola ke dinding belakang", "Baca trajectory: sudut masuk = sudut keluar", "Tunggu bola bounce dari dinding", "Hit setelah bola turun ke comfortable height", "Aim cross-court untuk membuka lapangan"], tips: "Kesabaran! Pemain baru selalu terlalu cepat memukul. Tunggu bola datang ke kamu.", muscles: ["Kaki", "Core", "Mata"], icon: "🧱" },
  { id: 6, cat: "Smash", name: "Vibora Spin Smash", level: "Advanced", duration: 18, reps: "20 smashes", desc: "Vibora — smash dengan side spin yang bikin bola melompat tak terduga dari dinding.", steps: ["Posisi sideways seperti bandeja", "Racket path: luar ke dalam (sidespin)", "Contact sedikit di samping bola", "Snap pergelangan untuk extra spin", "Arahkan ke badan lawan atau sudut"], tips: "Vibora efektif karena unpredictable. Mix dengan bandeja biasa untuk keep lawan guessing.", muscles: ["Bahu", "Pergelangan", "Core"], icon: "🔥" },
];

const TECHNIQUES = [
  { id: 1, name: "Continental Grip", cat: "Fundamentals", difficulty: 1, desc: "Grip dasar untuk semua shot padel. Pegang racket seperti memegang palu.", keyPoints: ["Knuckle jari telunjuk di bevel atas", "Grip relaxed, jangan terlalu kencang", "Sama untuk forehand & backhand volley"], common_mistakes: ["Grip terlalu kencang → kurang feel", "Ganti grip saat rally → kehilangan waktu"] },
  { id: 2, name: "Split Step", cat: "Footwork", difficulty: 1, desc: "Hop kecil sebelum lawan contact bola. Fondasi semua movement di padel.", keyPoints: ["Hop ringan saat lawan akan pukul", "Mendarat di balls of feet", "Siap bergerak ke segala arah"], common_mistakes: ["Terlalu lambat split → terlambat react", "Flat-footed → lambat bergerak"] },
  { id: 3, name: "Net Position", cat: "Tactics", difficulty: 2, desc: "Di padel, net = power position. Kuasai kapan maju dan dimana berdiri.", keyPoints: ["Maju ke net setelah serve/return dalam", "Jaga jarak ~2m dari net", "Cover lorong tengah dengan partner"], common_mistakes: ["Terlalu dekat net → lob gampang", "Terlalu jauh → volley sulit"] },
  { id: 4, name: "Chiquita", cat: "Advanced Shots", difficulty: 3, desc: "Soft dink shot yang melewati net rendah, memaksa lawan volley dari bawah.", keyPoints: ["Backswing minimal, soft touch", "Aim: bola jatuh di kaki lawan", "Gunakan saat lawan terlalu dekat net"], common_mistakes: ["Terlalu keras → easy volley untuk lawan", "Terlalu tinggi → lawan smash"] },
];

const GEAR_RECS = [
  { cat: "Racket", items: [
    { name: "Bullpadel Vertex 04", type: "Power", level: "Advanced", price: "Rp 3.5jt", rating: 4.8, desc: "Diamond shape, carbon frame. Untuk pemain agresif yang suka smash." },
    { name: "Head Alpha Pro", type: "Control", level: "Intermediate", price: "Rp 2.8jt", rating: 4.6, desc: "Round shape, sweet spot besar. Perfect untuk all-round player." },
    { name: "Adidas Metalbone", type: "Power", level: "Advanced", price: "Rp 4.2jt", rating: 4.9, desc: "Carbon 3K, maximum power. Racket pilihan pro players." },
  ]},
  { cat: "Sepatu", items: [
    { name: "Asics Gel-Padel Pro 5", type: "Clay Court", level: "All", price: "Rp 1.8jt", rating: 4.7, desc: "Grip herringbone superior, cushioning gel. Best seller padel shoes." },
    { name: "Nike Air Zoom Vapor", type: "All Court", level: "All", price: "Rp 2.2jt", rating: 4.5, desc: "Lightweight, responsive. Cocok untuk pemain yang suka bergerak cepat." },
    { name: "Joma Slam", type: "Clay Court", level: "All", price: "Rp 1.2jt", rating: 4.4, desc: "Value terbaik. Durabilitas tinggi, grip bagus di artificial grass." },
  ]},
  { cat: "Apparel", items: [
    { name: "NOX Dry-Fit Polo", type: "Top", level: "All", price: "Rp 450rb", rating: 4.3, desc: "Quick-dry fabric, UV protection. Desain sporty untuk padel." },
    { name: "Bullpadel Training Short", type: "Bottom", level: "All", price: "Rp 380rb", rating: 4.5, desc: "Stretch fabric, built-in ball pocket. Nyaman untuk movement intensif." },
    { name: "Head Performance Wristband", type: "Accessory", level: "All", price: "Rp 120rb", rating: 4.2, desc: "Absorbent cotton blend. Jaga grip tetap kering selama match." },
  ]},
];

const WARMUPS = [
  { name: "Arm Circles", duration: "30 detik", icon: "🔄", desc: "Putar lengan ke depan & belakang" },
  { name: "Lunges", duration: "10 per kaki", icon: "🦵", desc: "Walking lunges untuk paha & glutes" },
  { name: "Side Shuffle", duration: "1 menit", icon: "↔️", desc: "Geser samping, low stance" },
  { name: "Wrist Rotation", duration: "30 detik", icon: "✋", desc: "Putar pergelangan, cegah cedera" },
  { name: "Light Rally", duration: "5 menit", icon: "🏓", desc: "Rally pelan untuk feel bola" },
];

// ── Sub-components ──
function Badge({ children, color = COLORS.accent }) {
  return <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 20, background: color + "20", color, fontSize: 11, fontWeight: 600, letterSpacing: 0.5 }}>{children}</span>;
}

function StarRating({ rating }) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return <span style={{ color: COLORS.yellow, fontSize: 12, letterSpacing: 1 }}>{"★".repeat(full)}{half ? "½" : ""}{"☆".repeat(5 - full - (half ? 1 : 0))}<span style={{ color: COLORS.textMuted, marginLeft: 4, fontSize: 11 }}>{rating}</span></span>;
}

function CourtSVG({ highlight }) {
  return (
    <svg viewBox="0 0 200 300" style={{ width: "100%", maxWidth: 160, height: "auto" }}>
      <defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#1a5c3a" /><stop offset="100%" stopColor="#0f3d25" /></linearGradient></defs>
      <rect x="10" y="10" width="180" height="280" rx="4" fill="url(#cg)" stroke="#2d8a5e" strokeWidth="2" />
      <line x1="10" y1="150" x2="190" y2="150" stroke="#fff" strokeWidth="1.5" opacity="0.7" />
      <line x1="100" y1="10" x2="100" y2="290" stroke="#fff" strokeWidth="0.8" opacity="0.4" />
      <line x1="10" y1="80" x2="190" y2="80" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
      <line x1="10" y1="220" x2="190" y2="220" stroke="#fff" strokeWidth="0.8" opacity="0.5" />
      <rect x="5" y="147" width="190" height="6" rx="1" fill={COLORS.accent} opacity="0.3" />
      <rect x="8" y="8" width="184" height="4" rx="1" fill="rgba(255,255,255,0.15)" />
      <rect x="8" y="288" width="184" height="4" rx="1" fill="rgba(255,255,255,0.15)" />
      {highlight === "net" && <rect x="10" y="120" width="180" height="60" rx="3" fill={COLORS.yellow} opacity="0.15" />}
      {highlight === "defense" && <rect x="10" y="220" width="180" height="70" rx="3" fill={COLORS.blue} opacity="0.15" />}
    </svg>
  );
}

// ── Splash Screen ──
function SplashScreen({ onDone }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setProgress(p => {
      if (p >= 100) { clearInterval(t); setTimeout(onDone, 300); return 100; }
      return p + Math.random() * 15 + 5;
    }), 120);
    return () => clearInterval(t);
  }, [onDone]);
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 10000, background: COLORS.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 80, height: 80, borderRadius: 20, background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 40, boxShadow: `0 8px 32px ${COLORS.accentGlow}`, animation: "pulse 1.5s ease infinite" }}>🏓</div>
      <div style={{ marginTop: 20, fontSize: 28, fontWeight: 800, color: COLORS.text, letterSpacing: -1 }}>Padel<span style={{ color: COLORS.accent }}>Pro</span></div>
      <div style={{ fontSize: 12, color: COLORS.textDim, marginTop: 4, letterSpacing: 2, textTransform: "uppercase" }}>Progressive Web App</div>
      <div style={{ width: 180, height: 3, background: COLORS.surface, borderRadius: 2, marginTop: 24, overflow: "hidden" }}>
        <div style={{ height: "100%", background: COLORS.accent, borderRadius: 2, width: `${Math.min(progress, 100)}%`, transition: "width 0.15s ease" }} />
      </div>
      <div style={{ fontSize: 10, color: COLORS.textDim, marginTop: 8 }}>
        {progress < 30 ? "Memuat aset..." : progress < 60 ? "Menyiapkan cache offline..." : progress < 90 ? "Sinkronisasi data..." : "Siap!"}
      </div>
    </div>
  );
}

// ── PWA Install Banner ──
function PWAInstallBanner({ onDismiss }) {
  const [platform] = useState(() => {
    const ua = navigator.userAgent || "";
    if (/iPad|iPhone|iPod/.test(ua)) return "ios";
    if (/android/i.test(ua)) return "android";
    return "desktop";
  });
  return (
    <div style={{ position: "fixed", bottom: 70, left: 12, right: 12, maxWidth: 456, margin: "0 auto", zIndex: 1000, borderRadius: 16, overflow: "hidden", background: `linear-gradient(135deg, ${COLORS.card} 0%, ${COLORS.surface} 100%)`, border: `1px solid ${COLORS.borderAccent}`, boxShadow: `0 8px 32px rgba(0,0,0,0.5)`, animation: "slideUp 0.4s cubic-bezier(0.16,1,0.3,1)" }}>
      <div style={{ padding: 16 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div style={{ width: 48, height: 48, borderRadius: 12, flexShrink: 0, background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, boxShadow: `0 4px 12px ${COLORS.accentGlow}` }}>🏓</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: COLORS.text, marginBottom: 2 }}>Install PadelPro</div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.5 }}>Akses offline, loading cepat, & data tersimpan lokal!</div>
          </div>
          <button onClick={onDismiss} style={{ background: "none", border: "none", color: COLORS.textDim, fontSize: 18, cursor: "pointer", padding: 4 }}>✕</button>
        </div>
        <div style={{ marginTop: 12, background: COLORS.surface, borderRadius: 10, padding: 12, border: `1px solid ${COLORS.border}` }}>
          {platform === "ios" ? (
            <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.7 }}>
              <span style={{ color: COLORS.accent, fontWeight: 700 }}>iOS:</span> Tap <span style={{ background: COLORS.accentGlow, padding: "1px 6px", borderRadius: 4, color: COLORS.accent, fontWeight: 600 }}>⬆ Share</span> → <span style={{ background: COLORS.accentGlow, padding: "1px 6px", borderRadius: 4, color: COLORS.accent, fontWeight: 600 }}>Add to Home Screen</span>
            </div>
          ) : platform === "android" ? (
            <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.7 }}>
              <span style={{ color: COLORS.accent, fontWeight: 700 }}>Android:</span> Tap <span style={{ background: COLORS.accentGlow, padding: "1px 6px", borderRadius: 4, color: COLORS.accent, fontWeight: 600 }}>⋮ Menu</span> → <span style={{ background: COLORS.accentGlow, padding: "1px 6px", borderRadius: 4, color: COLORS.accent, fontWeight: 600 }}>Install App</span>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.7 }}>
              <span style={{ color: COLORS.accent, fontWeight: 700 }}>Desktop:</span> Klik <span style={{ background: COLORS.accentGlow, padding: "1px 6px", borderRadius: 4, color: COLORS.accent, fontWeight: 600 }}>⊕ Install</span> di address bar
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          {[{ icon: "📴", label: "Offline" }, { icon: "⚡", label: "Cepat" }, { icon: "🔔", label: "Notif" }, { icon: "💾", label: "Auto-save" }].map((f, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center", padding: "8px 4px", borderRadius: 8, background: COLORS.accentGlow2, border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 16, marginBottom: 2 }}>{f.icon}</div>
              <div style={{ fontSize: 10, color: COLORS.textDim, fontWeight: 600 }}>{f.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Bottom Nav ──
function BottomNav({ tabs, active, onChange }) {
  return (
    <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 900, background: `${COLORS.surface}ee`, backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", borderTop: `1px solid ${COLORS.border}`, display: "flex", justifyContent: "space-around", padding: "6px 0 env(safe-area-inset-bottom, 8px)", maxWidth: 480, margin: "0 auto" }}>
      {tabs.map(t => {
        const isActive = active === t.id;
        return (
          <button key={t.id} onClick={() => onChange(t.id)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, background: "none", border: "none", cursor: "pointer", padding: "6px 10px", color: isActive ? COLORS.accent : COLORS.textDim, transition: "all 0.2s", position: "relative" }}>
            {isActive && <div style={{ position: "absolute", top: -1, width: 20, height: 2, borderRadius: 1, background: COLORS.accent }} />}
            <span style={{ fontSize: 20, transition: "transform 0.2s", transform: isActive ? "scale(1.15)" : "scale(1)" }}>{t.icon}</span>
            <span style={{ fontSize: 10, fontWeight: isActive ? 700 : 500 }}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ────────────────────────────────────────
// ── MAIN APP ──
// ────────────────────────────────────────
export default function PadelPro() {
  const [showSplash, setShowSplash] = useState(true);
  const [showInstall, setShowInstall] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [tab, setTab] = useState("home");
  const [selectedDrill, setSelectedDrill] = useState(null);
  const [selectedTech, setSelectedTech] = useState(null);
  const [drillFilter, setDrillFilter] = useState("All");
  const [gearTab, setGearTab] = useState("Racket");
  const [showMatchForm, setShowMatchForm] = useState(false);
  const [matchForm, setMatchForm] = useState({ opponent: "", myScore: "", oppScore: "", notes: "" });
  const [timerActive, setTimerActive] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const [warmupDone, setWarmupDone] = useState([]);

  const [matchLog, setMatchLog, matchesLoaded] = usePersistedState(STORAGE_KEYS.matches, []);
  const [streak, setStreak, streakLoaded] = usePersistedState(STORAGE_KEYS.streak, { count: 0, lastDate: null });
  const [favorites, setFavorites, favsLoaded] = usePersistedState(STORAGE_KEYS.favorites, []);
  const [profile, setProfile, profileLoaded] = usePersistedState(STORAGE_KEYS.profile, { name: "", level: "Beginner", hand: "Right" });

  const intervalRef = useRef(null);
  const dataLoaded = matchesLoaded && streakLoaded && favsLoaded && profileLoaded;

  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    setIsOnline(navigator.onLine);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  useEffect(() => {
    if (!showSplash) { const t = setTimeout(() => setShowInstall(true), 2500); return () => clearTimeout(t); }
  }, [showSplash]);

  useEffect(() => {
    if (timerActive) { intervalRef.current = setInterval(() => setTimerSec(s => s + 1), 1000); }
    else { clearInterval(intervalRef.current); }
    return () => clearInterval(intervalRef.current);
  }, [timerActive]);

  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const toggleFav = (drillId) => setFavorites(prev => prev.includes(drillId) ? prev.filter(f => f !== drillId) : [...prev, drillId]);

  const tabs = [
    { id: "home", icon: "🏠", label: "Home" },
    { id: "drills", icon: "🏋️", label: "Drills" },
    { id: "technique", icon: "📖", label: "Teknik" },
    { id: "match", icon: "🏆", label: "Match" },
    { id: "gear", icon: "🎾", label: "Gear" },
  ];

  const drillCats = ["All", "⭐ Favorit", ...new Set(DRILLS.map(d => d.cat))];
  const filteredDrills = drillFilter === "All" ? DRILLS : drillFilter === "⭐ Favorit" ? DRILLS.filter(d => favorites.includes(d.id)) : DRILLS.filter(d => d.cat === drillFilter);

  const addMatch = () => {
    if (!matchForm.opponent || !matchForm.myScore || !matchForm.oppScore) return;
    const won = parseInt(matchForm.myScore) > parseInt(matchForm.oppScore);
    setMatchLog(prev => [{ ...matchForm, id: Date.now(), won, date: new Date().toLocaleDateString("id-ID") }, ...prev]);
    setMatchForm({ opponent: "", myScore: "", oppScore: "", notes: "" });
    setShowMatchForm(false);
    // Update streak
    const today = new Date().toISOString().split("T")[0];
    if (streak.lastDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
      setStreak({ count: streak.lastDate === yesterday ? streak.count + 1 : 1, lastDate: today });
    }
  };

  const winRate = matchLog.length > 0 ? Math.round((matchLog.filter(m => m.won).length / matchLog.length) * 100) : 0;

  if (showSplash) return <SplashScreen onDone={() => setShowSplash(false)} />;

  // ── HOME ──
  const renderHome = () => (
    <div>
      <div style={{ background: `linear-gradient(135deg, ${COLORS.card}, ${COLORS.surface})`, borderRadius: 16, padding: 18, marginBottom: 16, border: `1px solid ${COLORS.border}`, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -30, right: -30, width: 120, height: 120, borderRadius: "50%", background: COLORS.accentGlow, filter: "blur(40px)" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 14, position: "relative" }}>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.blue})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 800, color: COLORS.bg }}>{profile.name ? profile.name[0].toUpperCase() : "P"}</div>
          <div style={{ flex: 1 }}>
            {profile.name ? (
              <><div style={{ fontSize: 18, fontWeight: 800, color: COLORS.text }}>{profile.name}</div><div style={{ fontSize: 12, color: COLORS.textMuted }}>{profile.level} · {profile.hand} Hand</div></>
            ) : (
              <><div style={{ fontSize: 15, fontWeight: 700, color: COLORS.text }}>Selamat Datang!</div>
              <input placeholder="Ketik nama kamu..." onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} style={{ marginTop: 4, width: "100%", padding: "6px 10px", borderRadius: 8, background: COLORS.surface, border: `1px solid ${COLORS.border}`, color: COLORS.text, fontSize: 13, outline: "none" }} /></>
            )}
          </div>
          {streak.count > 0 && (
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 24 }}>🔥</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: COLORS.orange }}>{streak.count}</div>
              <div style={{ fontSize: 9, color: COLORS.textDim, textTransform: "uppercase" }}>streak</div>
            </div>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
        {[{ v: matchLog.length, l: "Match", c: COLORS.accent }, { v: `${winRate}%`, l: "Win Rate", c: COLORS.yellow }, { v: matchLog.filter(m => m.won).length, l: "Wins", c: COLORS.blue }, { v: favorites.length, l: "Favorit", c: COLORS.pink }].map((s, i) => (
          <div key={i} style={{ background: COLORS.card, borderRadius: 12, padding: "12px 8px", textAlign: "center", border: `1px solid ${COLORS.border}` }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 10, color: COLORS.textDim }}>{s.l}</div>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 10 }}>Quick Start</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
        {[{ icon: "🏋️", label: "Mulai Drill", desc: "Latihan hari ini", t: "drills" }, { icon: "🏆", label: "Catat Match", desc: "Log pertandingan", t: "match" }, { icon: "📖", label: "Belajar Teknik", desc: "Tingkatkan skill", t: "technique" }, { icon: "🎾", label: "Cek Gear", desc: "Rekomendasi alat", t: "gear" }].map((a, i) => (
          <button key={i} onClick={() => { setTab(a.t); if (a.t === "match") setShowMatchForm(true); }} style={{ background: COLORS.card, borderRadius: 14, padding: 16, border: `1px solid ${COLORS.border}`, cursor: "pointer", textAlign: "left", transition: "all 0.2s" }}>
            <div style={{ fontSize: 28, marginBottom: 6 }}>{a.icon}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text }}>{a.label}</div>
            <div style={{ fontSize: 11, color: COLORS.textDim }}>{a.desc}</div>
          </button>
        ))}
      </div>

      <div style={{ background: `linear-gradient(135deg, ${COLORS.accentGlow2}, transparent)`, borderRadius: 14, padding: 16, border: `1px solid ${COLORS.borderAccent}`, marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.yellow, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>💡 Tip Hari Ini</div>
        <div style={{ fontSize: 13, color: COLORS.textMuted, lineHeight: 1.6 }}>
          Di padel, <span style={{ color: COLORS.accent, fontWeight: 600 }}>posisi mengalahkan power</span>. Tim yang menguasai net menang 70% rally!
        </div>
      </div>

      <div style={{ padding: 16, background: COLORS.card, borderRadius: 14, border: `1px solid ${COLORS.border}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ background: COLORS.accentGlow, padding: "2px 8px", borderRadius: 6, fontSize: 10, color: COLORS.accent, fontWeight: 800, border: `1px solid ${COLORS.borderAccent}` }}>PWA</span>
          Progressive Web App
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {[{ icon: "📴", title: "Offline Ready", desc: "Semua fitur tanpa internet" }, { icon: "💾", title: "Auto-Save", desc: "Data match & progress aman" }, { icon: "📱", title: "Install ke HP", desc: "Tambahkan ke home screen" }, { icon: "🔄", title: "Background Sync", desc: "Sync otomatis saat online" }].map((f, i) => (
            <div key={i} style={{ background: COLORS.surface, borderRadius: 10, padding: 10, border: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 18, marginBottom: 4 }}>{f.icon}</div>
              <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.text }}>{f.title}</div>
              <div style={{ fontSize: 10, color: COLORS.textDim, lineHeight: 1.4 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // ── DRILLS ──
  const renderDrills = () => (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14, background: COLORS.card, borderRadius: 12, padding: "10px 14px", border: `1px solid ${COLORS.border}` }}>
        <div style={{ fontSize: 22, fontWeight: 800, fontFamily: "'Courier New', monospace", color: timerActive ? COLORS.accent : COLORS.text, letterSpacing: 2, flex: 1 }}>{formatTime(timerSec)}</div>
        <button onClick={() => setTimerActive(!timerActive)} style={{ padding: "6px 16px", borderRadius: 8, border: "none", cursor: "pointer", background: timerActive ? COLORS.red : COLORS.accent, color: timerActive ? "#fff" : COLORS.bg, fontSize: 12, fontWeight: 700 }}>{timerActive ? "⏸" : "▶"}</button>
        <button onClick={() => { setTimerActive(false); setTimerSec(0); }} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textDim, fontSize: 12, cursor: "pointer" }}>↺</button>
      </div>

      <details style={{ marginBottom: 14 }}>
        <summary style={{ fontSize: 13, fontWeight: 700, color: COLORS.accent, cursor: "pointer", padding: "8px 14px", background: COLORS.accentGlow2, borderRadius: 10, border: `1px solid ${COLORS.borderAccent}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>🔥 Pre-Game Warmup</span>
          <span style={{ fontSize: 11, color: COLORS.textDim }}>{warmupDone.length}/{WARMUPS.length}</span>
        </summary>
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
          {WARMUPS.map((w, i) => {
            const done = warmupDone.includes(i);
            return (
              <div key={i} onClick={() => setWarmupDone(prev => done ? prev.filter(x => x !== i) : [...prev, i])} style={{ background: done ? COLORS.accentGlow2 : COLORS.card, borderRadius: 10, padding: 10, border: `1px solid ${done ? COLORS.borderAccent : COLORS.border}`, cursor: "pointer", display: "flex", alignItems: "center", gap: 10, opacity: done ? 0.7 : 1, transition: "all 0.2s" }}>
                <div style={{ width: 24, height: 24, borderRadius: 6, background: done ? COLORS.accent : COLORS.surface, display: "flex", alignItems: "center", justifyContent: "center", fontSize: done ? 12 : 14, color: done ? COLORS.bg : undefined, border: done ? "none" : `1px solid ${COLORS.border}` }}>{done ? "✓" : w.icon}</div>
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: COLORS.text, textDecoration: done ? "line-through" : "none" }}>{w.name}</span>
                  <span style={{ fontSize: 11, color: COLORS.textDim, marginLeft: 6 }}>{w.duration}</span>
                </div>
              </div>
            );
          })}
          {warmupDone.length === WARMUPS.length && (
            <div style={{ background: COLORS.accentGlow2, borderRadius: 10, padding: 12, textAlign: "center", border: `1px solid ${COLORS.borderAccent}` }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: COLORS.accent }}>🔥 Warmup selesai! Siap masuk court!</span>
            </div>
          )}
        </div>
      </details>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14, overflowX: "auto", paddingBottom: 2 }}>
        {drillCats.map(c => (
          <button key={c} onClick={() => setDrillFilter(c)} style={{ padding: "6px 12px", borderRadius: 20, border: `1px solid ${drillFilter === c ? COLORS.accent : COLORS.border}`, background: drillFilter === c ? COLORS.accentGlow : "transparent", color: drillFilter === c ? COLORS.accent : COLORS.textMuted, fontSize: 11, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", transition: "all 0.2s" }}>{c}</button>
        ))}
      </div>

      {filteredDrills.length === 0 ? (
        <div style={{ textAlign: "center", padding: 30, color: COLORS.textDim }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>⭐</div>
          <div style={{ fontSize: 13 }}>Belum ada drill favorit. Tap ❤️ untuk menambahkan!</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filteredDrills.map(d => (
            <div key={d.id} style={{ background: selectedDrill?.id === d.id ? COLORS.cardHover : COLORS.card, borderRadius: 14, padding: 16, transition: "all 0.25s", border: `1px solid ${selectedDrill?.id === d.id ? COLORS.borderAccent : COLORS.border}`, boxShadow: selectedDrill?.id === d.id ? `0 4px 20px ${COLORS.accentGlow}` : "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }} onClick={() => setSelectedDrill(selectedDrill?.id === d.id ? null : d)} role="button">
                <div style={{ flex: 1, cursor: "pointer" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 20 }}>{d.icon}</span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: COLORS.text }}>{d.name}</span>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                    <Badge>{d.cat}</Badge>
                    <Badge color={d.level === "Beginner" ? COLORS.blue : d.level === "Intermediate" ? COLORS.yellow : COLORS.red}>{d.level}</Badge>
                  </div>
                  <div style={{ fontSize: 11, color: COLORS.textDim }}>{d.duration} min · {d.reps}</div>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button onClick={e => { e.stopPropagation(); toggleFav(d.id); }} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, padding: 4 }}>{favorites.includes(d.id) ? "❤️" : "🤍"}</button>
                  <span style={{ fontSize: 16, color: COLORS.textDim, transform: selectedDrill?.id === d.id ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▾</span>
                </div>
              </div>
              {selectedDrill?.id === d.id && (
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${COLORS.border}`, animation: "fadeIn 0.3s ease" }}>
                  <p style={{ fontSize: 13, color: COLORS.textMuted, lineHeight: 1.6, margin: "0 0 14px" }}>{d.desc}</p>
                  <div style={{ background: COLORS.surface, borderRadius: 10, padding: 14, marginBottom: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.accent, marginBottom: 8, textTransform: "uppercase", letterSpacing: 1 }}>Langkah-langkah</div>
                    {d.steps.map((s, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, marginBottom: 8, alignItems: "flex-start" }}>
                        <div style={{ minWidth: 22, height: 22, borderRadius: "50%", background: COLORS.accentGlow, color: COLORS.accent, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</div>
                        <div style={{ fontSize: 13, color: COLORS.text, lineHeight: 1.5 }}>{s}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: `linear-gradient(135deg, ${COLORS.accentGlow2}, transparent)`, borderRadius: 10, padding: 12, border: `1px solid ${COLORS.borderAccent}` }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.yellow, marginBottom: 4 }}>💡 PRO TIP</div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.5 }}>{d.tips}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 11, color: COLORS.textDim }}>Target otot:</span>
                    {d.muscles.map(m => <Badge key={m} color={COLORS.purple}>{m}</Badge>)}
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
  const renderTechnique = () => (
    <div>
      <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
        <CourtSVG highlight={selectedTech?.cat === "Tactics" ? "net" : selectedTech?.cat === "Footwork" ? "defense" : null} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.accent, marginBottom: 6 }}>Padel Court</div>
          <div style={{ fontSize: 11, color: COLORS.textDim, lineHeight: 1.6 }}>Lapangan 20x10m dengan dinding kaca. Dinding = bagian dari permainan!</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {TECHNIQUES.map(t => (
          <div key={t.id} onClick={() => setSelectedTech(selectedTech?.id === t.id ? null : t)} style={{ background: selectedTech?.id === t.id ? COLORS.cardHover : COLORS.card, borderRadius: 14, padding: 16, cursor: "pointer", transition: "all 0.2s", border: `1px solid ${selectedTech?.id === t.id ? COLORS.borderAccent : COLORS.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: COLORS.text }}>{t.name}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}><Badge>{t.cat}</Badge><span style={{ fontSize: 11, color: COLORS.yellow }}>{"●".repeat(t.difficulty)}{"○".repeat(3 - t.difficulty)}</span></div>
              </div>
              <span style={{ fontSize: 16, color: COLORS.textDim, transform: selectedTech?.id === t.id ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>▾</span>
            </div>
            {selectedTech?.id === t.id && (
              <div style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${COLORS.border}`, animation: "fadeIn 0.3s ease" }}>
                <p style={{ fontSize: 13, color: COLORS.textMuted, lineHeight: 1.6, margin: "0 0 12px" }}>{t.desc}</p>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.accent, marginBottom: 6 }}>✅ Key Points</div>
                  {t.keyPoints.map((p, i) => <div key={i} style={{ fontSize: 13, color: COLORS.text, marginBottom: 4, paddingLeft: 14, position: "relative" }}><span style={{ position: "absolute", left: 0, color: COLORS.accent }}>→</span> {p}</div>)}
                </div>
                <div style={{ background: "rgba(239,68,68,0.08)", borderRadius: 10, padding: 12, border: "1px solid rgba(239,68,68,0.15)" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.red, marginBottom: 6 }}>❌ Kesalahan Umum</div>
                  {t.common_mistakes.map((m, i) => <div key={i} style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 3 }}>• {m}</div>)}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  // ── MATCH ──
  const renderMatch = () => (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
        {[{ label: "Matches", value: matchLog.length, icon: "🏆" }, { label: "Win Rate", value: `${winRate}%`, icon: "📊" }, { label: "Wins", value: matchLog.filter(m => m.won).length, icon: "✅" }].map((s, i) => (
          <div key={i} style={{ background: COLORS.card, borderRadius: 12, padding: 14, textAlign: "center", border: `1px solid ${COLORS.border}` }}>
            <div style={{ fontSize: 20, marginBottom: 4 }}>{s.icon}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: COLORS.text }}>{s.value}</div>
            <div style={{ fontSize: 11, color: COLORS.textDim }}>{s.label}</div>
          </div>
        ))}
      </div>

      <button onClick={() => setShowMatchForm(!showMatchForm)} style={{ width: "100%", padding: "12px", borderRadius: 12, border: `1px dashed ${COLORS.borderAccent}`, background: COLORS.accentGlow2, color: COLORS.accent, fontSize: 14, fontWeight: 700, cursor: "pointer", marginBottom: 16 }}>
        {showMatchForm ? "✕ Batal" : "+ Catat Match Baru"}
      </button>

      {showMatchForm && (
        <div style={{ background: COLORS.card, borderRadius: 14, padding: 16, marginBottom: 16, border: `1px solid ${COLORS.borderAccent}`, animation: "fadeIn 0.3s ease" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text, marginBottom: 12 }}>📝 Log Match</div>
          {[{ key: "opponent", label: "Lawan", placeholder: "Nama lawan / tim", type: "text" }, { key: "myScore", label: "Skor Kamu", placeholder: "e.g. 6", type: "number" }, { key: "oppScore", label: "Skor Lawan", placeholder: "e.g. 4", type: "number" }, { key: "notes", label: "Catatan", placeholder: "Apa yang bisa ditingkatkan?", type: "text" }].map(f => (
            <div key={f.key} style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 11, color: COLORS.textDim, fontWeight: 600, display: "block", marginBottom: 4 }}>{f.label}</label>
              <input type={f.type} value={matchForm[f.key]} placeholder={f.placeholder} onChange={e => setMatchForm(p => ({ ...p, [f.key]: e.target.value }))} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.surface, color: COLORS.text, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
            </div>
          ))}
          <button onClick={addMatch} style={{ width: "100%", padding: "12px", borderRadius: 10, border: "none", background: COLORS.accent, color: COLORS.bg, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>💾 Simpan Match</button>
          <div style={{ fontSize: 10, color: COLORS.textDim, textAlign: "center", marginTop: 6 }}>Data tersimpan offline & sync otomatis</div>
        </div>
      )}

      {matchLog.length === 0 ? (
        <div style={{ textAlign: "center", padding: 30, color: COLORS.textDim }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🎾</div>
          <div style={{ fontSize: 13 }}>Belum ada match. Catat match pertamamu!</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {matchLog.map(m => (
            <div key={m.id} style={{ background: COLORS.card, borderRadius: 12, padding: 14, border: `1px solid ${COLORS.border}`, borderLeft: `3px solid ${m.won ? COLORS.accent : COLORS.red}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text }}>vs {m.opponent}</div>
                  <div style={{ fontSize: 11, color: COLORS.textDim, marginTop: 2 }}>{m.date}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: m.won ? COLORS.accent : COLORS.red }}>{m.myScore} - {m.oppScore}</div>
                  <Badge color={m.won ? COLORS.accent : COLORS.red}>{m.won ? "WIN" : "LOSS"}</Badge>
                </div>
              </div>
              {m.notes && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 8, fontStyle: "italic" }}>💬 {m.notes}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // ── GEAR ──
  const renderGear = () => (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 16 }}>
        {GEAR_RECS.map(g => (
          <button key={g.cat} onClick={() => setGearTab(g.cat)} style={{ flex: 1, padding: "10px 8px", borderRadius: 10, border: `1px solid ${gearTab === g.cat ? COLORS.accent : COLORS.border}`, background: gearTab === g.cat ? COLORS.accentGlow : "transparent", color: gearTab === g.cat ? COLORS.accent : COLORS.textDim, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
            {g.cat === "Racket" ? "🏓" : g.cat === "Sepatu" ? "👟" : "👕"} {g.cat}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {GEAR_RECS.find(g => g.cat === gearTab)?.items.map((item, i) => (
          <div key={i} style={{ background: COLORS.card, borderRadius: 14, padding: 16, border: `1px solid ${COLORS.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
              <div><div style={{ fontSize: 15, fontWeight: 700, color: COLORS.text }}>{item.name}</div><StarRating rating={item.rating} /></div>
              <div style={{ background: COLORS.accentGlow, color: COLORS.accent, padding: "4px 10px", borderRadius: 8, fontSize: 13, fontWeight: 800 }}>{item.price}</div>
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 8 }}><Badge>{item.type}</Badge><Badge color={COLORS.blue}>{item.level}</Badge></div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, lineHeight: 1.5 }}>{item.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.text, fontFamily: "'Manrope', 'Segoe UI', sans-serif", maxWidth: 480, margin: "0 auto", position: "relative", overflowX: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; -webkit-tap-highlight-color: transparent; }
        ::-webkit-scrollbar { width: 3px; height: 3px; }
        ::-webkit-scrollbar-thumb { background: ${COLORS.textDim}; border-radius: 3px; }
        input::placeholder { color: ${COLORS.textDim}; }
        details > summary { list-style: none; }
        details > summary::-webkit-details-marker { display: none; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
      `}</style>

      {/* Offline bar */}
      {!isOnline && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999, background: COLORS.orange, padding: "6px 16px", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 12, fontWeight: 700, color: "#fff" }}>
          📴 Kamu offline — data tersimpan lokal
        </div>
      )}

      {/* Status bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px 4px", fontSize: 11, fontWeight: 600, color: COLORS.textDim }}>
        <span>{new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {streak.count > 0 && <span style={{ color: COLORS.orange }}>🔥 {streak.count}d</span>}
          <span style={{ color: isOnline ? COLORS.accent : COLORS.orange }}>{isOnline ? "●" : "○"}</span>
          <span>🔋</span>
        </div>
      </div>

      {/* Header */}
      <div style={{ padding: "8px 16px 14px", background: `linear-gradient(180deg, ${COLORS.accentGlow2} 0%, transparent 100%)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accentDim})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, boxShadow: `0 2px 8px ${COLORS.accentGlow}` }}>🏓</div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.5 }}>Padel<span style={{ color: COLORS.accent }}>Pro</span></div>
              <div style={{ fontSize: 10, color: COLORS.textDim, letterSpacing: 1.5, textTransform: "uppercase" }}>Coach · Track · Improve</div>
            </div>
          </div>
          <div style={{ background: COLORS.accentGlow, padding: "4px 10px", borderRadius: 8, fontSize: 10, fontWeight: 800, color: COLORS.accent, border: `1px solid ${COLORS.borderAccent}` }}>PWA v2.0</div>
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: "8px 16px 90px" }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: COLORS.text, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          {tabs.find(t => t.id === tab)?.icon}
          {tab === "home" ? "Dashboard" : tabs.find(t => t.id === tab)?.label}
        </div>
        {!dataLoaded ? (
          <div style={{ textAlign: "center", padding: 40 }}><div style={{ fontSize: 13, color: COLORS.textDim }}>Memuat data offline...</div></div>
        ) : (
          <>
            {tab === "home" && renderHome()}
            {tab === "drills" && renderDrills()}
            {tab === "technique" && renderTechnique()}
            {tab === "match" && renderMatch()}
            {tab === "gear" && renderGear()}
          </>
        )}
      </div>

      <BottomNav tabs={tabs} active={tab} onChange={setTab} />
      {showInstall && <PWAInstallBanner onDismiss={() => setShowInstall(false)} />}
    </div>
  );
}
