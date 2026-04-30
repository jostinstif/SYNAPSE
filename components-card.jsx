/* global React, ClozeHL, ClozeHidden, TiltCard, MODELS, FOCUS_OPTIONS, SPECIALTIES, Label */
const { useState, useRef, useEffect, useMemo, useCallback } = React;

/* ════════════════════════════════════════
   CARD ITEM — glass + tilt + specular + edit live preview
   ════════════════════════════════════════ */
function CardItem({ card, index, selected, onToggle, onDelete, onStartEdit, onCancelEdit, onSaveEdit, editing, editDraft, setEditDraft, onRegenerate, regenerating }) {
  const accent = card.type === "cloze" ? "var(--violet)" : "var(--cyan)";
  const accentBg = card.type === "cloze" ? "rgba(139,92,246,0.13)" : "rgba(34,211,238,0.10)";

  if (editing && editDraft) {
    return (
      <div className="glass glass-strong fade-up" style={{ borderRadius: 16, padding: 18, borderColor: "var(--violet)", boxShadow: "0 0 0 2px rgba(139,92,246,0.25), 0 12px 40px rgba(0,0,0,0.4)" }}>
        <div className="mono" style={{ fontSize: 10, color: "var(--violet)", letterSpacing: "0.18em", marginBottom: 12 }}>
          EDITANDO · #{String(index + 1).padStart(2, "0")}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {/* Editor */}
          <div>
            <Label>Tipo</Label>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              {["cloze", "basic"].map(t => (
                <button key={t} className="chip" onClick={() => setEditDraft({ ...editDraft, type: t })}
                  style={{ background: editDraft.type === t ? accentBg : "transparent", color: editDraft.type === t ? accent : "var(--text-d)", borderColor: editDraft.type === t ? accent : "rgba(167,139,250,0.16)" }}>
                  {t}
                </button>
              ))}
            </div>
            <Label>Frente {editDraft.type === "cloze" && <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--text-dd)" }}>{`{{c1::respuesta}}`}</span>}</Label>
            <textarea className="textarea" style={{ minHeight: 80, fontSize: 13, marginBottom: 12 }} value={editDraft.front} onChange={e => setEditDraft({ ...editDraft, front: e.target.value })} />
            <Label>Reverso</Label>
            <textarea className="textarea" style={{ minHeight: 110, fontSize: 13, marginBottom: 12 }} value={editDraft.back} onChange={e => setEditDraft({ ...editDraft, back: e.target.value })} />
            <Label>Tags <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--text-dd)" }}>(coma)</span></Label>
            <input className="input" style={{ fontSize: 12 }} value={(editDraft.tags || []).join(", ")} onChange={e => setEditDraft({ ...editDraft, tags: e.target.value.split(",").map(s => s.trim()).filter(Boolean) })} />
          </div>
          {/* Live preview */}
          <div>
            <Label>Preview en vivo</Label>
            <div className="glass" style={{ borderRadius: 12, padding: 14, minHeight: 200 }}>
              <div className="mono" style={{ fontSize: 9, color: accent, letterSpacing: "0.18em", marginBottom: 8 }}>FRENTE</div>
              <div style={{ fontSize: 14, lineHeight: 1.55, marginBottom: 14, color: "var(--text)" }}>
                <ClozeHL text={editDraft.front || "—"} />
              </div>
              <div style={{ height: 1, background: "rgba(167,139,250,0.12)", margin: "12px 0" }} />
              <div className="mono" style={{ fontSize: 9, color: "var(--cyan)", letterSpacing: "0.18em", marginBottom: 8 }}>REVERSO</div>
              <div style={{ fontSize: 13, lineHeight: 1.6, color: "var(--text-m)" }}>{editDraft.back || "—"}</div>
              {(editDraft.tags || []).length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 12 }}>
                  {editDraft.tags.map((t, i) => (
                    <span key={i} className="mono" style={{ fontSize: 9, padding: "2px 7px", borderRadius: 4, background: "rgba(167,139,250,0.08)", color: "var(--text-d)" }}>{t}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="btn btn-primary" style={{ padding: "10px 18px", fontSize: 13 }} onClick={onSaveEdit}>Guardar</button>
          <button className="btn btn-ghost" onClick={onCancelEdit}>Cancelar</button>
        </div>
      </div>
    );
  }

  return (
    <TiltCard intensity={3} style={{ position: "relative" }}>
      <div className={`glass stream-in ${selected ? "" : ""}`} style={{
        borderRadius: 16, padding: 18,
        borderColor: selected ? "var(--violet)" : "var(--glass-border)",
        boxShadow: selected
          ? "inset 0 1px 0 rgba(255,255,255,0.12), 0 0 0 1px rgba(139,92,246,0.35), 0 12px 32px rgba(139,92,246,0.18)"
          : "inset 0 1px 0 rgba(255,255,255,0.06), 0 8px 24px rgba(0,0,0,0.25)",
        transition: "border-color .25s, box-shadow .25s",
        opacity: regenerating ? 0.5 : 1,
      }}>
        <div className="specular" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14, marginBottom: 12, position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => onToggle(index)} className="btn"
              style={{
                width: 22, height: 22, borderRadius: 7,
                background: selected ? "linear-gradient(135deg, var(--violet-core), var(--violet-deep))" : "transparent",
                border: `1.5px solid ${selected ? "var(--violet)" : "rgba(167,139,250,0.3)"}`,
                color: "#fff",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 12, padding: 0, fontWeight: 700,
                boxShadow: selected ? "0 0 12px rgba(139,92,246,0.5)" : "none",
              }}>{selected ? "✓" : ""}</button>
            <span className="mono" style={{ fontSize: 10, color: "var(--text-dd)", letterSpacing: "0.18em" }}>
              #{String(index + 1).padStart(2, "0")}
            </span>
            <span className="pill" style={{ background: accentBg, color: accent, border: `1px solid ${card.type === "cloze" ? "rgba(139,92,246,0.3)" : "rgba(34,211,238,0.3)"}` }}>
              {card.type}
            </span>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            <IconBtn title="Regenerar" onClick={() => onRegenerate(index)} disabled={regenerating}>
              {regenerating ? <span style={{ display: "inline-block", width: 12, height: 12, border: "2px solid rgba(167,139,250,0.3)", borderTopColor: "var(--violet)", borderRadius: "50%", animation: "spin .7s linear infinite" }} /> : "↻"}
            </IconBtn>
            <IconBtn title="Editar" onClick={() => onStartEdit(index)}>✎</IconBtn>
            <IconBtn title="Eliminar" onClick={() => onDelete(index)} danger>×</IconBtn>
          </div>
        </div>

        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ fontSize: 15, lineHeight: 1.6, color: "var(--text)", marginBottom: 14, fontWeight: 450 }}>
            <ClozeHL text={card.front} />
          </div>
          <div style={{ height: 1, background: "linear-gradient(90deg, transparent, rgba(167,139,250,0.18), transparent)", margin: "14px 0" }} />
          <div style={{ fontSize: 13, lineHeight: 1.65, color: "var(--text-m)" }}>
            {card.back}
          </div>
          {(card.tags || []).length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 14 }}>
              {card.tags.map((t, i) => (
                <span key={i} className="mono" style={{ fontSize: 9, padding: "2px 8px", borderRadius: 4, background: "rgba(167,139,250,0.07)", color: "var(--text-d)", border: "1px solid rgba(167,139,250,0.1)" }}>
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </TiltCard>
  );
}

function IconBtn({ children, onClick, title, danger, disabled }) {
  return (
    <button className="btn" title={title} onClick={onClick} disabled={disabled}
      style={{
        width: 28, height: 28, borderRadius: 8,
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(167,139,250,0.12)",
        color: danger ? "var(--rose)" : "var(--text-d)",
        fontSize: 14, padding: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
      onMouseEnter={e => { e.currentTarget.style.background = danger ? "rgba(251,113,133,0.1)" : "rgba(167,139,250,0.1)"; e.currentTarget.style.color = danger ? "var(--rose)" : "var(--text)"; }}
      onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.02)"; e.currentTarget.style.color = danger ? "var(--rose)" : "var(--text-d)"; }}>
      {children}
    </button>
  );
}

window.CardItem = CardItem;
