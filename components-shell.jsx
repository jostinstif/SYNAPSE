/* global React, ClozeHL, ClozeHidden, TiltCard, MODELS, FOCUS_OPTIONS, SPECIALTIES, relTime */
const { useState, useRef, useEffect, useMemo, useCallback } = React;

/* ════════════════════════════════════════
   HEADER — Synapse logo + identity
   ════════════════════════════════════════ */
function SynapseHeader({ generating }) {
  return (
    <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 0 28px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ position: "relative", width: 44, height: 44 }}>
          <svg width="44" height="44" viewBox="0 0 44 44" style={{ filter: `drop-shadow(0 0 ${generating ? 14 : 8}px rgba(167,139,250,0.6))`, transition: "filter .4s" }}>
            <defs>
              <radialGradient id="logoGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#fff" stopOpacity="1" />
                <stop offset="40%" stopColor="#b794ff" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.4" />
              </radialGradient>
              <linearGradient id="logoLine" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0%" stopColor="#b794ff" />
                <stop offset="100%" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
            {/* synaptic node geometry */}
            <circle cx="22" cy="22" r="11" fill="url(#logoGrad)" opacity="0.85" />
            <circle cx="22" cy="22" r="3" fill="#fff" />
            {/* dendrites */}
            {[0, 60, 120, 180, 240, 300].map(deg => {
              const r = 18, r2 = 7;
              const x1 = 22 + r2 * Math.cos(deg * Math.PI/180);
              const y1 = 22 + r2 * Math.sin(deg * Math.PI/180);
              const x2 = 22 + r * Math.cos(deg * Math.PI/180);
              const y2 = 22 + r * Math.sin(deg * Math.PI/180);
              return <g key={deg}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="url(#logoLine)" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
                <circle cx={x2} cy={y2} r="1.4" fill="#22d3ee" />
              </g>;
            })}
          </svg>
        </div>
        <div>
          <div className="serif" style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1, background: "linear-gradient(90deg, #f1eef9 0%, #b794ff 60%, #5eead4 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
            Synapse
          </div>
          <div className="mono" style={{ fontSize: 10, color: "var(--text-d)", letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 3 }}>
            Flashcards · forjadas con IA
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div className="glass-subtle" style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", borderRadius: 999, fontSize: 11 }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: generating ? "#b794ff" : "#5eead4", boxShadow: `0 0 10px ${generating ? "#b794ff" : "#5eead4"}`, animation: "pulse 1.4s ease infinite" }} />
          <span className="mono" style={{ color: "var(--text-m)", letterSpacing: 0.5 }}>
            {generating ? "SYNAPTIC ACTIVITY" : "READY"}
          </span>
        </div>
        <button className="btn btn-glass" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, padding: "8px 12px" }}
          onClick={() => window.dispatchEvent(new CustomEvent("syn:open-kbar"))}>
          <span style={{ color: "var(--text-d)" }}>⌘</span> K
        </button>
      </div>
    </header>
  );
}
window.SynapseHeader = SynapseHeader;

/* ════════════════════════════════════════
   NAV — glass tabs
   ════════════════════════════════════════ */
function NavTabs({ view, setView, badges, onPractice }) {
  const tabs = [
    { key: "generate", label: "Forjar", icon: "✦" },
    { key: "practice", label: "Practicar", icon: "◈", action: onPractice },
    { key: "history", label: "Archivo", icon: "❋" },
  ];
  return (
    <nav className="glass" style={{ display: "flex", gap: 4, borderRadius: 16, padding: 5, marginBottom: 28, position: "relative", zIndex: 2 }}>
      {tabs.map(t => {
        const active = view === t.key;
        const badge = badges[t.key];
        return (
          <button key={t.key} className="btn"
            onClick={() => t.action ? t.action() : setView(t.key)}
            style={{
              flex: 1, padding: "11px 14px", borderRadius: 12,
              background: active ? "linear-gradient(180deg, rgba(167,139,250,0.18), rgba(34,211,238,0.10))" : "transparent",
              color: active ? "var(--text)" : "var(--text-d)",
              boxShadow: active ? "inset 0 1px 0 rgba(255,255,255,0.12), 0 4px 18px rgba(139,92,246,0.18), 0 0 0 1px rgba(167,139,250,0.28)" : "none",
              border: "none",
              fontSize: 13, fontWeight: 500,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              transition: "all .2s",
            }}>
            <span style={{ color: active ? "var(--violet)" : "var(--text-dd)", fontSize: 12 }}>{t.icon}</span>
            {t.label}
            {badge != null && (
              <span className="mono" style={{
                fontSize: 10, padding: "1px 6px", borderRadius: 6,
                background: active ? "rgba(167,139,250,0.2)" : "rgba(255,255,255,0.04)",
                color: active ? "var(--violet)" : "var(--text-d)",
              }}>{badge}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
window.NavTabs = NavTabs;

/* ════════════════════════════════════════
   LABEL + simple primitives
   ════════════════════════════════════════ */
function Label({ children, hint }) {
  return (
    <div className="mono" style={{ fontSize: 10, color: "var(--text-d)", letterSpacing: "0.16em", textTransform: "uppercase", marginBottom: 9, display: "flex", alignItems: "center", gap: 8 }}>
      {children}
      {hint && <span style={{ color: "var(--text-dd)", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>{hint}</span>}
    </div>
  );
}
window.Label = Label;
