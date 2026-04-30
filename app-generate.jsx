/* global React, Label, CardItem, MODELS, FOCUS_OPTIONS, SPECIALTIES */
const { useState, useRef } = React;

function GenerateView(p) {
  const fileRef = useRef(null);
  const [drag, setDrag] = useState(false);

  const handleFiles = (files) => {
    Array.from(files || []).forEach(f => {
      if (!f.type.startsWith("image/")) return;
      const r = new FileReader();
      r.onload = e => p.setImages(prev => [...prev, { dataUrl: e.target.result, name: f.name }]);
      r.readAsDataURL(f);
    });
  };
  const onPaste = (e) => {
    for (const it of (e.clipboardData?.items || [])) {
      if (it.type.startsWith("image/")) {
        e.preventDefault();
        handleFiles([it.getAsFile()]);
      }
    }
  };
  const cN = p.cards.filter(c => c.type === "cloze").length;
  const bN = p.cards.filter(c => c.type === "basic").length;

  return (
    <div className="fade-up">
      <div style={{ marginBottom: 18 }}>
        <Label>Especialidad</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {SPECIALTIES.map(s => (
            <button key={s} className={`chip ${p.specialty === s ? "active" : ""}`} onClick={() => p.setSpecialty(s)}>{s}</button>
          ))}
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
        <div>
          <Label>Modo</Label>
          <div className="glass" style={{ display: "flex", borderRadius: 12, padding: 4, gap: 4 }}>
            {[{k:"quick",l:"Quick",g:"linear-gradient(135deg,#22d3ee,#0891b2)"},{k:"deep",l:"Deep",g:"linear-gradient(135deg,#8b5cf6,#6d28d9)"}].map(m => (
              <button key={m.k} onClick={() => p.setMode(m.k)} className="btn mono" style={{
                flex: 1, padding: "9px 12px", borderRadius: 9, border: "none", fontSize: 11, fontWeight: 700, letterSpacing: ".05em",
                background: p.mode === m.k ? m.g : "transparent",
                color: p.mode === m.k ? "#fff" : "var(--text-d)",
                boxShadow: p.mode === m.k ? "inset 0 1px 0 rgba(255,255,255,.18), 0 4px 14px rgba(124,58,237,.3)" : "none",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 2,
              }}>
                <span>{m.l}</span>
                <span style={{ fontSize: 9, opacity: .8, fontWeight: 400 }}>{MODELS[p.selectedModel].estTime[m.k]}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Modelo</Label>
          <div style={{ display: "flex", gap: 8 }}>
            {Object.entries(MODELS).map(([k, m]) => {
              const a = p.selectedModel === k;
              return (
                <button key={k} className="btn glass" onClick={() => p.setSelectedModel(k)} style={{
                  flex: 1, padding: "10px 12px", borderRadius: 11, textAlign: "left",
                  borderColor: a ? m.color : "var(--glass-border)",
                  background: a ? `${m.color}1a` : "var(--glass-bg)",
                  color: a ? m.color : "var(--text-m)",
                  display: "flex", alignItems: "center", gap: 9,
                  boxShadow: a ? `0 0 0 1px ${m.color}, 0 0 18px ${m.color}40` : "var(--spec-edge)",
                }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: m.color, boxShadow: a ? `0 0 10px ${m.color}` : "none", flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="mono" style={{ fontSize: 12, fontWeight: 700 }}>{m.label}</div>
                    <div style={{ fontSize: 10, opacity: .85 }}>{m.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Label hint="opcional · multi-select">Enfoque</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {FOCUS_OPTIONS.map(f => (
            <button key={f.key} className={`chip ${p.focuses.includes(f.key) ? "active-cyan" : ""}`} onClick={() => p.toggleFocus(f.key)}>
              <span style={{ fontSize: 11 }}>{f.icon}</span> {f.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ position: "relative" }}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}>
        <textarea
          className={`textarea ${drag ? "drop-active" : ""}`}
          value={p.input} onChange={e => p.setInput(e.target.value)} onPaste={onPaste}
          placeholder="Pega tu material de Amboss, libro o screenshot (Ctrl+V)... o suelta imágenes aquí" />
        {drag && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", borderRadius: 14, background: "rgba(34,211,238,.05)" }}>
            <div className="mono" style={{ color: "var(--cyan)", fontSize: 13, letterSpacing: ".18em", fontWeight: 700 }}>SOLTAR AQUÍ ↓</div>
          </div>
        )}
      </div>

      {p.images.length > 0 && (
        <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
          {p.images.map((img, i) => (
            <div key={i} className="glass" style={{ position: "relative", borderRadius: 10, overflow: "hidden", padding: 0 }}>
              <img src={img.dataUrl} alt={img.name} style={{ height: 80, maxWidth: 140, objectFit: "cover", display: "block" }} />
              <button onClick={() => p.removeImage(i)} className="btn"
                style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: "50%", background: "rgba(0,0,0,.75)", border: "none", color: "var(--rose)", fontSize: 14, padding: 0 }}>×</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
        <button className="btn btn-primary" onClick={p.onGenerate}
          disabled={p.loading || (!p.input.trim() && p.images.length === 0)}>
          {p.loading
            ? <span style={{ display: "flex", alignItems: "center", gap: 9 }}><span style={{ width: 14, height: 14, border: "2px solid rgba(255,255,255,.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin .7s linear infinite" }} />Sintetizando...</span>
            : <span style={{ display: "flex", alignItems: "center", gap: 8 }}>✦ Forjar flashcards <kbd>⌘</kbd><kbd>↵</kbd></span>}
        </button>
        <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => { handleFiles(e.target.files); e.target.value = ""; }} />
        <button className="btn btn-glass" onClick={() => fileRef.current?.click()}>⊕ Imagen</button>
        {p.cards.length > 0 && <button className="btn btn-ghost" onClick={p.onClear}>Limpiar</button>}
      </div>

      {p.streaming && p.cards.length === 0 && (
        <div className="glass glass-strong fade-up" style={{ borderRadius: 18, padding: 36, textAlign: "center", marginTop: 28, position: "relative" }}>
          <div className="specular" />
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginBottom: 14, position: "relative" }}>
            {[0,1,2].map(i => <div key={i} style={{ width: 12, height: 12, borderRadius: "50%", background: MODELS[p.selectedModel].color, animation: `pulseDot 1.2s ease infinite ${i*.2}s`, boxShadow: `0 0 16px ${MODELS[p.selectedModel].color}` }} />)}
          </div>
          <div className="serif shimmer-text" style={{ fontSize: 19, fontStyle: "italic", marginBottom: 6 }}>Sinapsis activándose...</div>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-d)", letterSpacing: ".05em" }}>
            <span style={{ color: MODELS[p.selectedModel].color, fontWeight: 700 }}>{MODELS[p.selectedModel].label}</span>
            <span style={{ opacity: .5, margin: "0 8px" }}>·</span>
            <span>{p.mode === "deep" ? "Razonamiento profundo" : "Síntesis rápida"}</span>
            <span style={{ opacity: .5, margin: "0 8px" }}>·</span>
            <span>{MODELS[p.selectedModel].estTime[p.mode]}</span>
          </div>
        </div>
      )}

      {p.cards.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
            <span className="pill" style={{ background: "rgba(139,92,246,.13)", color: "var(--violet)", border: "1px solid rgba(139,92,246,.3)" }}>{p.cards.length} cartas{p.streaming ? " · streaming" : ""}</span>
            {cN > 0 && <span className="pill" style={{ background: "rgba(34,211,238,.10)", color: "var(--cyan)", border: "1px solid rgba(34,211,238,.25)" }}>{cN} cloze</span>}
            {bN > 0 && <span className="pill" style={{ background: "rgba(110,231,183,.10)", color: "var(--emerald)", border: "1px solid rgba(110,231,183,.25)" }}>{bN} basic</span>}
            <span className="pill" style={{ background: "rgba(252,211,77,.10)", color: "var(--amber)", border: "1px solid rgba(252,211,77,.25)" }}>{p.selected.size} sel.</span>
            <div style={{ flex: 1 }} />
            {!p.streaming && <>
              <button className="btn btn-ghost" onClick={p.selectAll}>Todas</button>
              <button className="btn btn-ghost" onClick={p.selectNone}>Ninguna</button>
            </>}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {p.cards.map((c, i) => (
              <CardItem key={i} card={c} index={i} selected={p.selected.has(i)}
                onToggle={p.toggleCard} onDelete={p.deleteCard}
                onStartEdit={p.startEdit} onCancelEdit={p.cancelEdit} onSaveEdit={p.saveEdit}
                editing={p.editingIdx === i} editDraft={p.editDraft} setEditDraft={p.setEditDraft}
                onRegenerate={p.regenerateCard} regenerating={p.regeneratingIdx === i} />
            ))}
          </div>

          {p.selected.size > 0 && !p.streaming && (
            <div style={{ marginTop: 22, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button className="btn btn-primary" onClick={p.onExport}
                style={{ background: "linear-gradient(135deg, #34d399, #059669)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.22), 0 8px 24px rgba(52,211,153,.35)" }}>
                ⬇ Exportar Anki ({p.selected.size})
              </button>
              <button className="btn btn-glass" onClick={() => p.onPractice("flash")} style={{ color: "var(--cyan)", borderColor: "rgba(34,211,238,.3)" }}>◈ Flashcards</button>
              <button className="btn btn-glass" onClick={() => p.onPractice("qbank")} style={{ color: "var(--pink)", borderColor: "rgba(236,72,153,.3)" }}>🎓 QBank</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

window.GenerateView = GenerateView;
