/* global React, ClozeHL, ClozeHidden, TiltCard, Label, relTime */
const { useState, useRef, useEffect, useMemo } = React;

/* ════════════════════════════════════════
   PRACTICE VIEW — flip 3D + confidence 1-5
   ════════════════════════════════════════ */
function PracticeView({ cards, idx, flipped, score, mode, qbankQuestion, qbankAnswer, qbankLoading, setFlipped, setQbankAnswer, onAnswer, onRestart, onBack }) {
  if (cards.length === 0) {
    return (
      <div className="glass fade-up" style={{ borderRadius: 20, padding: 56, textAlign: "center" }}>
        <div className="serif" style={{ fontSize: 22, color: "var(--text-m)", marginBottom: 10, fontStyle: "italic" }}>El campo está vacío</div>
        <div style={{ fontSize: 14, color: "var(--text-d)", marginBottom: 22, lineHeight: 1.6 }}>
          Forja flashcards primero. Luego selecciona las que quieras practicar.
        </div>
        <button className="btn btn-glass" onClick={onBack}>← Volver a Forjar</button>
      </div>
    );
  }

  if (idx === -1) {
    const total = score.correct + score.incorrect;
    const pct = total > 0 ? Math.round(score.correct / total * 100) : 0;
    return (
      <div className="glass glass-strong fade-up" style={{ borderRadius: 24, padding: 48, textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div className="specular" />
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="mono" style={{ fontSize: 10, color: "var(--violet)", letterSpacing: "0.22em", marginBottom: 14 }}>SESIÓN COMPLETA</div>
          <div className="serif" style={{ fontSize: 56, fontWeight: 600, lineHeight: 1, marginBottom: 8, background: "linear-gradient(180deg, #fff, #b794ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>{pct}%</div>
          <div style={{ fontSize: 14, color: "var(--text-m)", marginBottom: 30 }}>
            {score.correct} correctas · {score.incorrect} a repasar · {total} cartas
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button className="btn btn-primary" onClick={onRestart}>↻ Otra ronda</button>
            <button className="btn btn-glass" onClick={onBack}>← Volver</button>
          </div>
        </div>
      </div>
    );
  }

  const card = cards[idx];
  const progress = ((idx + 1) / cards.length) * 100;

  return (
    <div className="fade-up">
      {/* Progress + score */}
      <div className="glass" style={{ borderRadius: 14, padding: "12px 16px", marginBottom: 18, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-m)" }}>{idx + 1}/{cards.length}</span>
          <div style={{ flex: 1, height: 4, background: "rgba(167,139,250,0.12)", borderRadius: 2, overflow: "hidden" }}>
            <div style={{ width: `${progress}%`, height: "100%", background: "linear-gradient(90deg, var(--violet) 0%, var(--cyan) 100%)", boxShadow: "0 0 10px rgba(139,92,246,0.5)", transition: "width .35s ease" }} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <span className="mono" style={{ fontSize: 11, color: "var(--emerald)" }}>✓ {score.correct}</span>
          <span className="mono" style={{ fontSize: 11, color: "var(--rose)" }}>✗ {score.incorrect}</span>
        </div>
      </div>

      {mode === "flash" ? (
        <FlashFlipCard card={card} flipped={flipped} setFlipped={setFlipped} onAnswer={onAnswer} />
      ) : (
        <QBankCard card={card} question={qbankQuestion} answer={qbankAnswer} loading={qbankLoading} setAnswer={setQbankAnswer} onNext={() => onAnswer(qbankAnswer && qbankQuestion?.options?.find(o => o.letter === qbankAnswer)?.correct)} />
      )}

      <div style={{ marginTop: 22, textAlign: "center" }}>
        <button className="btn btn-ghost" onClick={onBack}>← Salir</button>
      </div>
    </div>
  );
}

/* ── Flash flip card ── */
function FlashFlipCard({ card, flipped, setFlipped, onAnswer }) {
  return (
    <>
      <div className="flip-scene" style={{ minHeight: 320, marginBottom: 18 }}>
        <div className={`flip-card ${flipped ? "flipped" : ""}`} style={{ minHeight: 320 }}>
          {/* FRONT */}
          <div className="flip-face glass glass-strong" style={{ borderRadius: 22, padding: 40, minHeight: 320, display: "flex", flexDirection: "column", justifyContent: "center", cursor: !flipped ? "pointer" : "default" }} onClick={() => !flipped && setFlipped(true)}>
            <div className="specular" />
            <div className="mono" style={{ fontSize: 10, color: "var(--violet)", letterSpacing: "0.22em", marginBottom: 18, position: "relative" }}>FRENTE · TOCA PARA REVELAR</div>
            <div style={{ fontSize: 19, lineHeight: 1.6, color: "var(--text)", position: "relative" }}>
              {card.type === "cloze" ? <ClozeHidden text={card.front} /> : card.front}
            </div>
            {!flipped && (
              <div style={{ position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center" }}>
                <span className="mono" style={{ fontSize: 10, color: "var(--text-dd)", letterSpacing: "0.18em" }}>ESPACIO ↵</span>
              </div>
            )}
          </div>
          {/* BACK */}
          <div className="flip-face back glass glass-strong" style={{ borderRadius: 22, padding: 40, minHeight: 320, display: "flex", flexDirection: "column" }}>
            <div className="specular" />
            <div className="mono" style={{ fontSize: 10, color: "var(--cyan)", letterSpacing: "0.22em", marginBottom: 12, position: "relative" }}>FRENTE</div>
            <div style={{ fontSize: 15, lineHeight: 1.55, color: "var(--text-m)", marginBottom: 18, position: "relative" }}>
              <ClozeHL text={card.front} />
            </div>
            <div style={{ height: 1, background: "linear-gradient(90deg, transparent, rgba(94,234,212,0.3), transparent)", margin: "8px 0 18px" }} />
            <div className="mono" style={{ fontSize: 10, color: "var(--cyan)", letterSpacing: "0.22em", marginBottom: 12, position: "relative" }}>REVERSO</div>
            <div style={{ fontSize: 15, lineHeight: 1.65, color: "var(--text)", position: "relative" }}>{card.back}</div>
          </div>
        </div>
      </div>

      {/* Confidence 1-5 */}
      {flipped && (
        <div className="rise">
          <div className="mono" style={{ fontSize: 10, color: "var(--text-d)", letterSpacing: "0.18em", textAlign: "center", marginBottom: 10 }}>
            ¿QUÉ TAN BIEN LO SABÍAS?
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
            {[
              { score: 1, label: "Olvidé", color: "var(--rose)", correct: false },
              { score: 2, label: "Difícil", color: "#fb923c", correct: false },
              { score: 3, label: "Dudé", color: "var(--amber)", correct: true },
              { score: 4, label: "Bien", color: "var(--cyan)", correct: true },
              { score: 5, label: "Perfecto", color: "var(--emerald)", correct: true },
            ].map(c => (
              <button key={c.score} className="btn glass" onClick={() => onAnswer(c.correct)}
                style={{
                  borderRadius: 12, padding: "14px 8px",
                  borderColor: "rgba(167,139,250,0.18)",
                  background: "rgba(20,16,48,0.5)",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = c.color; e.currentTarget.style.boxShadow = `0 0 0 1px ${c.color}, 0 0 18px ${c.color}55`; }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(167,139,250,0.18)"; e.currentTarget.style.boxShadow = ""; }}>
                <span className="serif" style={{ fontSize: 22, fontWeight: 600, color: c.color, lineHeight: 1 }}>{c.score}</span>
                <span style={{ fontSize: 11, color: "var(--text-m)" }}>{c.label}</span>
              </button>
            ))}
          </div>
          <div className="mono" style={{ fontSize: 9, color: "var(--text-dd)", letterSpacing: "0.18em", textAlign: "center", marginTop: 10 }}>
            1·2·3·4·5 — atajos numéricos
          </div>
        </div>
      )}
    </>
  );
}

/* ── QBank card ── */
function QBankCard({ card, question, answer, loading, setAnswer, onNext }) {
  if (loading || !question) {
    return (
      <div className="glass" style={{ borderRadius: 22, padding: 48, textAlign: "center", minHeight: 320 }}>
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 16 }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--pink)", animation: `pulseDot 1.2s ease infinite ${i * 0.2}s` }} />
          ))}
        </div>
        <div className="serif" style={{ fontSize: 17, fontStyle: "italic", color: "var(--text-m)" }}>Construyendo viñeta clínica...</div>
      </div>
    );
  }

  const correctOpt = question.options?.find(o => o.correct);

  return (
    <div className="glass glass-strong" style={{ borderRadius: 22, padding: 32, position: "relative" }}>
      <div className="specular" />
      <div className="mono" style={{ fontSize: 10, color: "var(--pink)", letterSpacing: "0.22em", marginBottom: 14, position: "relative" }}>QBANK · CASO CLÍNICO</div>
      <div style={{ fontSize: 15, lineHeight: 1.7, color: "var(--text)", marginBottom: 18, position: "relative" }}>{question.vignette}</div>
      <div style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-m)", marginBottom: 22, fontWeight: 500, position: "relative" }}>{question.question}</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 18, position: "relative" }}>
        {question.options?.map(o => {
          const sel = answer === o.letter;
          const reveal = answer != null;
          let bg = "rgba(20,16,48,0.4)", bd = "rgba(167,139,250,0.18)", col = "var(--text-m)";
          if (reveal) {
            if (o.correct) { bg = "rgba(110,231,183,0.10)"; bd = "var(--emerald)"; col = "var(--emerald)"; }
            else if (sel) { bg = "rgba(251,113,133,0.08)"; bd = "var(--rose)"; col = "var(--rose)"; }
          } else if (sel) {
            bg = "rgba(167,139,250,0.10)"; bd = "var(--violet)"; col = "var(--violet)";
          }
          return (
            <button key={o.letter} className="btn" onClick={() => !reveal && setAnswer(o.letter)} disabled={reveal}
              style={{
                textAlign: "left", padding: "12px 16px", borderRadius: 12,
                background: bg, border: `1px solid ${bd}`, color: col,
                fontSize: 13, lineHeight: 1.55, fontFamily: "inherit",
                display: "flex", gap: 12,
                cursor: reveal ? "default" : "pointer",
              }}>
              <span className="mono" style={{ fontWeight: 700, minWidth: 18 }}>{o.letter}</span>
              <span style={{ flex: 1 }}>{o.text}</span>
              {reveal && o.correct && <span style={{ color: "var(--emerald)" }}>✓</span>}
              {reveal && sel && !o.correct && <span style={{ color: "var(--rose)" }}>✗</span>}
            </button>
          );
        })}
      </div>

      {answer && correctOpt && (
        <div className="rise" style={{ borderTop: "1px solid rgba(167,139,250,0.15)", paddingTop: 16, position: "relative" }}>
          <div className="mono" style={{ fontSize: 10, color: "var(--cyan)", letterSpacing: "0.22em", marginBottom: 8 }}>EXPLICACIÓN</div>
          <div style={{ fontSize: 13, lineHeight: 1.6, color: "var(--text-m)", marginBottom: 14 }}>
            {question.options.find(o => o.letter === answer)?.rationale}
          </div>
          <button className="btn btn-primary" onClick={onNext}>Siguiente →</button>
        </div>
      )}
    </div>
  );
}

window.PracticeView = PracticeView;
