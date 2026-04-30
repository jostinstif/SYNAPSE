/* global React, MODELS, relTime */
const { useState, useMemo } = React;

/* ════════════════════════════════════════
   HISTORY VIEW — search + filters + stats
   ════════════════════════════════════════ */
function HistoryView({ history, onLoad, onDelete }) {
  const [query, setQuery] = useState("");
  const [filterSpec, setFilterSpec] = useState("all");
  const [filterModel, setFilterModel] = useState("all");

  const specOptions = useMemo(() => {
    const set = new Set(history.map(h => h.specialty));
    return ["all", ...Array.from(set)];
  }, [history]);

  const filtered = useMemo(() => {
    return history.filter(h => {
      if (filterSpec !== "all" && h.specialty !== filterSpec) return false;
      if (filterModel !== "all" && h.model !== filterModel) return false;
      if (query) {
        const q = query.toLowerCase();
        const hay = `${h.specialty} ${h.inputPreview} ${h.cards.map(c => c.front + c.back).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, query, filterSpec, filterModel]);

  // Stats
  const totalCards = history.reduce((a, h) => a + h.cards.length, 0);
  const bySpec = history.reduce((acc, h) => { acc[h.specialty] = (acc[h.specialty] || 0) + h.cards.length; return acc; }, {});
  const topSpec = Object.entries(bySpec).sort((a,b) => b[1]-a[1])[0];
  const streak = computeStreak(history);

  if (history.length === 0) {
    return (
      <div className="glass fade-up" style={{ borderRadius: 20, padding: 56, textAlign: "center" }}>
        <div className="serif" style={{ fontSize: 22, color: "var(--text-m)", marginBottom: 10, fontStyle: "italic" }}>El archivo está vacío</div>
        <div style={{ fontSize: 14, color: "var(--text-d)", lineHeight: 1.6 }}>
          Tus sesiones aparecerán aquí. Cada sesión guarda las cartas, el modelo y la configuración.
        </div>
      </div>
    );
  }

  return (
    <div className="fade-up">
      {/* Stats strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 22 }}>
        <StatCard label="Sesiones" value={history.length} accent="var(--violet)" />
        <StatCard label="Cartas creadas" value={totalCards} accent="var(--cyan)" />
        <StatCard label="Top especialidad" value={topSpec ? topSpec[0] : "—"} sub={topSpec ? `${topSpec[1]} cartas` : ""} accent="var(--pink)" small />
        <StatCard label="Racha" value={streak} sub={streak === 1 ? "día" : "días"} accent="var(--emerald)" />
      </div>

      {/* Search + filters */}
      <div className="glass" style={{ borderRadius: 14, padding: 12, marginBottom: 18, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1 1 200px", minWidth: 200 }}>
          <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-d)", fontSize: 13 }}>⌕</span>
          <input className="input" placeholder="Buscar en cartas, especialidad, material..." value={query} onChange={e => setQuery(e.target.value)}
            style={{ paddingLeft: 32, paddingTop: 9, paddingBottom: 9, fontSize: 13, background: "rgba(10,8,28,0.4)" }} />
        </div>
        <select value={filterSpec} onChange={e => setFilterSpec(e.target.value)} className="input"
          style={{ width: "auto", minWidth: 140, padding: "9px 12px", fontSize: 12, fontFamily: "inherit", background: "rgba(10,8,28,0.4)" }}>
          {specOptions.map(s => <option key={s} value={s}>{s === "all" ? "Todas las especialidades" : s}</option>)}
        </select>
        <select value={filterModel} onChange={e => setFilterModel(e.target.value)} className="input"
          style={{ width: "auto", minWidth: 130, padding: "9px 12px", fontSize: 12, fontFamily: "inherit", background: "rgba(10,8,28,0.4)" }}>
          <option value="all">Todos los modelos</option>
          <option value="sonnet">Sonnet 4.6</option>
          <option value="opus">Opus 4.6</option>
        </select>
      </div>

      <div className="mono" style={{ fontSize: 10, color: "var(--text-dd)", letterSpacing: "0.18em", marginBottom: 12 }}>
        {filtered.length} {filtered.length === 1 ? "RESULTADO" : "RESULTADOS"}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {filtered.map(entry => (
          <HistoryEntry key={entry.id} entry={entry} onLoad={() => onLoad(entry)} onDelete={() => onDelete(entry.id)} />
        ))}
        {filtered.length === 0 && (
          <div style={{ padding: 32, textAlign: "center", color: "var(--text-d)", fontSize: 13 }}>
            Sin coincidencias. Ajusta filtros.
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, accent, small }) {
  return (
    <div className="glass" style={{ borderRadius: 14, padding: 14, position: "relative", overflow: "hidden" }}>
      <div className="specular" />
      <div className="mono" style={{ fontSize: 9, color: "var(--text-dd)", letterSpacing: "0.18em", marginBottom: 6, position: "relative" }}>{label}</div>
      <div className="serif" style={{ fontSize: small ? 18 : 28, fontWeight: 600, color: accent, lineHeight: 1.1, position: "relative", letterSpacing: "-0.02em" }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: "var(--text-d)", marginTop: 4, position: "relative" }}>{sub}</div>}
    </div>
  );
}

function HistoryEntry({ entry, onLoad, onDelete }) {
  const m = MODELS[entry.model] || MODELS.sonnet;
  return (
    <div className="glass" style={{ borderRadius: 14, padding: 14, display: "flex", gap: 14, alignItems: "center", cursor: "pointer", transition: "border-color .2s" }}
      onClick={onLoad}
      onMouseEnter={e => e.currentTarget.style.borderColor = "var(--glass-border-strong)"}
      onMouseLeave={e => e.currentTarget.style.borderColor = ""}>
      <div style={{ width: 4, alignSelf: "stretch", borderRadius: 2, background: `linear-gradient(180deg, ${m.color}, transparent)`, boxShadow: `0 0 8px ${m.color}` }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{entry.specialty}</span>
          <span className="mono" style={{ fontSize: 9, padding: "1px 6px", borderRadius: 4, background: `${m.color}22`, color: m.color, letterSpacing: "0.05em" }}>{m.label}</span>
          <span className="mono" style={{ fontSize: 9, padding: "1px 6px", borderRadius: 4, background: "rgba(167,139,250,0.08)", color: "var(--text-d)", letterSpacing: "0.05em" }}>{entry.mode === "deep" ? "DEEP" : "QUICK"}</span>
          <span className="mono" style={{ fontSize: 10, color: "var(--text-dd)" }}>· {relTime(entry.date)}</span>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-d)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.inputPreview}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="mono" style={{ fontSize: 11, color: "var(--text-m)" }}>{entry.cards.length} cartas</span>
        <button className="btn" onClick={e => { e.stopPropagation(); onDelete(); }}
          style={{ width: 26, height: 26, borderRadius: 7, background: "transparent", border: "1px solid rgba(251,113,133,0.18)", color: "var(--rose)", fontSize: 13, padding: 0 }}>×</button>
      </div>
    </div>
  );
}

function computeStreak(history) {
  if (!history.length) return 0;
  const days = new Set(history.map(h => new Date(h.date).toDateString()));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    if (days.has(d.toDateString())) streak++;
    else if (i > 0) break;
  }
  return streak;
}

window.HistoryView = HistoryView;

/* ════════════════════════════════════════
   CMD-K PALETTE
   ════════════════════════════════════════ */
function KBar({ open, onClose, onAction }) {
  const [q, setQ] = useState("");
  const inputRef = React.useRef(null);

  React.useEffect(() => {
    if (open) {
      setQ("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const items = [
    { id: "go-generate", label: "Ir a Forjar", group: "Navegación", icon: "✦", action: () => onAction({ type: "view", view: "generate" }) },
    { id: "go-practice", label: "Ir a Practicar", group: "Navegación", icon: "◈", action: () => onAction({ type: "view", view: "practice" }) },
    { id: "go-history", label: "Ir a Archivo", group: "Navegación", icon: "❋", action: () => onAction({ type: "view", view: "history" }) },
    { id: "mode-quick", label: "Modo Quick (4-5 cartas)", group: "Modo", icon: "⚡", action: () => onAction({ type: "mode", mode: "quick" }) },
    { id: "mode-deep", label: "Modo Deep (6-8 cartas)", group: "Modo", icon: "✦", action: () => onAction({ type: "mode", mode: "deep" }) },
    { id: "model-sonnet", label: "Modelo: Sonnet 4.6", group: "Modelo", icon: "◐", action: () => onAction({ type: "model", model: "sonnet" }) },
    { id: "model-opus", label: "Modelo: Opus 4.6", group: "Modelo", icon: "●", action: () => onAction({ type: "model", model: "opus" }) },
    ...window.SPECIALTIES.map(s => ({ id: `spec-${s}`, label: s, group: "Especialidad", icon: "◇", action: () => onAction({ type: "specialty", specialty: s }) })),
  ];

  const ql = q.toLowerCase();
  const filtered = ql ? items.filter(i => i.label.toLowerCase().includes(ql) || i.group.toLowerCase().includes(ql)) : items.slice(0, 12);

  return (
    <div className="kbar-overlay" onClick={onClose}>
      <div className="kbar glass glass-strong" onClick={e => e.stopPropagation()}>
        <div style={{ position: "relative", borderBottom: "1px solid rgba(167,139,250,0.15)" }}>
          <span style={{ position: "absolute", left: 18, top: "50%", transform: "translateY(-50%)", color: "var(--violet)", fontSize: 16 }}>⌘</span>
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)}
            placeholder="Saltar a vista, especialidad, modelo, modo..."
            style={{
              width: "100%", padding: "18px 20px 18px 48px", border: "none", outline: "none",
              background: "transparent", color: "var(--text)", fontSize: 16, fontFamily: "inherit",
              boxSizing: "border-box",
            }} />
          <span className="mono" style={{ position: "absolute", right: 18, top: "50%", transform: "translateY(-50%)", fontSize: 10, color: "var(--text-dd)", letterSpacing: "0.18em" }}>ESC</span>
        </div>
        <div style={{ maxHeight: 420, overflow: "auto", padding: 8 }}>
          {filtered.length === 0 && (
            <div style={{ padding: 28, textAlign: "center", color: "var(--text-d)", fontSize: 13 }}>Sin coincidencias.</div>
          )}
          {Object.entries(groupBy(filtered, "group")).map(([group, arr]) => (
            <div key={group} style={{ marginBottom: 4 }}>
              <div className="mono" style={{ fontSize: 9, color: "var(--text-dd)", letterSpacing: "0.18em", padding: "10px 12px 6px" }}>{group.toUpperCase()}</div>
              {arr.slice(0, 8).map(it => (
                <button key={it.id} className="btn" onClick={() => { it.action(); onClose(); }}
                  style={{ width: "100%", textAlign: "left", padding: "10px 12px", borderRadius: 10, background: "transparent", border: "none", color: "var(--text-m)", fontSize: 13, display: "flex", alignItems: "center", gap: 12, fontFamily: "inherit" }}
                  onMouseEnter={e => { e.currentTarget.style.background = "rgba(167,139,250,0.10)"; e.currentTarget.style.color = "var(--text)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "var(--text-m)"; }}>
                  <span style={{ color: "var(--violet)", width: 16 }}>{it.icon}</span>
                  <span>{it.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function groupBy(arr, key) {
  return arr.reduce((acc, x) => { (acc[x[key]] ||= []).push(x); return acc; }, {});
}

window.KBar = KBar;
