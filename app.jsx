/* global React, ReactDOM, NeuralBackground, SynapseHeader, NavTabs, GenerateView, PracticeView, HistoryView, KBar, MOCK_CARDS, MOCK_HISTORY, MODELS, useTweaks, TweaksPanel, TweakSection, TweakRadio, TweakToggle, TweakSlider */
const { useState, useRef, useEffect, useCallback } = React;

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "glassIntensity": "balanced",
  "neuralDensity": 0.7,
  "motion": "medium",
  "neonGlow": true
}/*EDITMODE-END*/;

function App() {
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);

  useEffect(() => {
    const r = document.documentElement.style;
    if (tweaks.glassIntensity === "subtle") {
      r.setProperty("--glass-bg", "rgba(20,16,48,0.28)"); r.setProperty("--glass-blur", "12px");
    } else if (tweaks.glassIntensity === "max") {
      r.setProperty("--glass-bg", "rgba(28,22,64,0.55)"); r.setProperty("--glass-blur", "26px");
    } else {
      r.setProperty("--glass-bg", "rgba(20,16,48,0.42)"); r.setProperty("--glass-blur", "18px");
    }
  }, [tweaks.glassIntensity]);

  const [view, setView] = useState("generate");
  const [input, setInput] = useState("");
  const [images, setImages] = useState([]);
  const [specialty, setSpecialty] = useState("Cardiología");
  const [focuses, setFocuses] = useState(["treatment", "highyield"]);
  const [mode, setMode] = useState("deep");
  const [selectedModel, setSelectedModel] = useState("sonnet");
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [history, setHistory] = useState(window.MOCK_HISTORY);
  const [regeneratingIdx, setRegeneratingIdx] = useState(null);
  const [kbarOpen, setKbarOpen] = useState(false);

  const [practiceMode, setPracticeMode] = useState("flash");
  const [practiceCards, setPracticeCards] = useState([]);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [practiceFlipped, setPracticeFlipped] = useState(false);
  const [practiceScore, setPracticeScore] = useState({ correct: 0, incorrect: 0 });
  const [qbankQ, setQbankQ] = useState(null);
  const [qbankA, setQbankA] = useState(null);
  const [qbankLoading, setQbankLoading] = useState(false);

  const generateMock = useCallback(() => {
    if (!input.trim() && images.length === 0) {
      setInput("Insuficiencia cardíaca con FEVI reducida — pilares de tratamiento GDMT...");
    }
    setLoading(true); setStreaming(true);
    setCards([]); setSelected(new Set());
    let i = 0;
    const tick = () => {
      i++;
      const slice = window.MOCK_CARDS.slice(0, i);
      setCards(slice);
      if (i < window.MOCK_CARDS.length) setTimeout(tick, 480);
      else {
        setLoading(false); setStreaming(false);
        setSelected(new Set(window.MOCK_CARDS.map((_, k) => k)));
        const entry = {
          id: Date.now(), date: new Date().toISOString(),
          specialty, focuses: [...focuses], mode, model: selectedModel,
          modelLabel: window.MODELS[selectedModel].label,
          inputPreview: input.trim().slice(0, 100) || "(Imágenes)",
          cards: window.MOCK_CARDS, imageCount: images.length,
        };
        setHistory(h => [entry, ...h]);
      }
    };
    setTimeout(tick, 600);
  }, [input, images, specialty, focuses, mode, selectedModel]);

  const toggleFocus = (k) => setFocuses(p => p.includes(k) ? p.filter(x => x !== k) : [...p, k]);
  const toggleCard = (i) => setSelected(p => { const n = new Set(p); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const selectAll = () => setSelected(new Set(cards.map((_, i) => i)));
  const selectNone = () => setSelected(new Set());
  const removeImage = (i) => setImages(p => p.filter((_, k) => k !== i));
  const startEdit = (i) => { setEditingIdx(i); setEditDraft({ ...cards[i] }); };
  const cancelEdit = () => { setEditingIdx(null); setEditDraft(null); };
  const saveEdit = () => { setCards(p => p.map((c, i) => i === editingIdx ? editDraft : c)); cancelEdit(); };
  const deleteCard = (i) => {
    setCards(p => p.filter((_, k) => k !== i));
    setSelected(p => { const n = new Set(); p.forEach(v => { if (v < i) n.add(v); else if (v > i) n.add(v - 1); }); return n; });
  };
  const regenerateCard = (i) => { setRegeneratingIdx(i); setTimeout(() => setRegeneratingIdx(null), 1200); };
  const onClear = () => { setCards([]); setSelected(new Set()); setInput(""); setImages([]); };
  const onExport = () => {
    const text = cards.filter((_, i) => selected.has(i)).map(c => `${c.front}\t${c.back}\t${(c.tags || []).join(" ")}`).join("\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `synapse_${specialty}_${Date.now()}.txt`; a.click();
  };

  const startPractice = (m = "flash") => {
    const sel = cards.filter((_, i) => selected.has(i));
    const pool = sel.length > 0 ? sel : window.MOCK_CARDS;
    setPracticeCards([...pool].sort(() => Math.random() - 0.5));
    setPracticeIdx(0); setPracticeFlipped(false); setPracticeScore({ correct: 0, incorrect: 0 });
    setPracticeMode(m); setQbankQ(null); setQbankA(null);
    setView("practice");
    if (m === "qbank") mockQbank();
  };
  const mockQbank = () => {
    setQbankLoading(true);
    setTimeout(() => {
      setQbankQ({
        vignette: "Mujer 64a con HTA y DM2 acude por disnea progresiva, ortopnea y edema bimaleolar. EF: PA 142/88, IY +, estertores bibasales. Eco: FEVI 32%.",
        question: "¿Combinación de fármacos con MAYOR impacto en mortalidad?",
        options: [
          { letter: "A", text: "Furosemida + digoxina", correct: false, rationale: "Mejoran síntomas, no mortalidad." },
          { letter: "B", text: "ARNI + bisoprolol + espironolactona + dapagliflozina", correct: true, rationale: "Cuádruple GDMT con evidencia clase I de reducción de mortalidad." },
          { letter: "C", text: "Amlodipino + atenolol", correct: false, rationale: "Atenolol no demostrado en IC-FEr." },
          { letter: "D", text: "Solo IECA + diurético", correct: false, rationale: "Subóptimo: faltan BB, ARM, SGLT2i." },
        ],
      });
      setQbankLoading(false);
    }, 1100);
  };
  const practiceAnswer = (correct) => {
    setPracticeScore(p => ({ correct: p.correct + (correct ? 1 : 0), incorrect: p.incorrect + (correct ? 0 : 1) }));
    setPracticeFlipped(false); setQbankA(null);
    if (practiceIdx < practiceCards.length - 1) {
      setPracticeIdx(practiceIdx + 1);
      if (practiceMode === "qbank") mockQbank();
    } else setPracticeIdx(-1);
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setKbarOpen(o => !o); }
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && view === "generate" && !loading) { e.preventDefault(); generateMock(); }
      if (view === "practice" && practiceCards.length > 0 && practiceIdx >= 0 && practiceMode === "flash") {
        if ((e.key === " " || e.key === "Enter") && !practiceFlipped) { e.preventDefault(); setPracticeFlipped(true); }
        if (practiceFlipped && /^[1-5]$/.test(e.key)) { e.preventDefault(); practiceAnswer(parseInt(e.key) >= 3); }
      }
    };
    const onOpen = () => setKbarOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("syn:open-kbar", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("syn:open-kbar", onOpen); };
  }, [view, loading, practiceCards, practiceIdx, practiceFlipped, practiceMode, generateMock]);

  const onKbar = (a) => {
    if (a.type === "view") setView(a.view);
    if (a.type === "mode") setMode(a.mode);
    if (a.type === "model") setSelectedModel(a.model);
    if (a.type === "specialty") { setSpecialty(a.specialty); setView("generate"); }
  };

  const intensity = (loading || streaming) ? 1.8 : 1;

  return (
    <>
      <NeuralBackground intensity={intensity * (tweaks.motion === "low" ? 0.4 : tweaks.motion === "high" ? 1.3 : 1)} density={tweaks.neuralDensity} mouseTrack={tweaks.motion !== "low"} />

      <div style={{ maxWidth: 1040, margin: "0 auto", padding: "24px 22px 100px", position: "relative", zIndex: 1 }} data-screen-label="01 Synapse">
        <SynapseHeader generating={loading || streaming} />
        <NavTabs view={view} setView={setView}
          onPractice={() => cards.length > 0 && selected.size > 0 ? startPractice("flash") : setView("practice")}
          badges={{ practice: cards.length > 0 ? selected.size : null, history: history.length || null }} />

        {view === "generate" && (
          <GenerateView
            input={input} setInput={setInput} images={images} setImages={setImages} removeImage={removeImage}
            specialty={specialty} setSpecialty={setSpecialty}
            focuses={focuses} toggleFocus={toggleFocus}
            mode={mode} setMode={setMode}
            selectedModel={selectedModel} setSelectedModel={setSelectedModel}
            cards={cards} selected={selected}
            toggleCard={toggleCard} selectAll={selectAll} selectNone={selectNone}
            loading={loading} streaming={streaming}
            editingIdx={editingIdx} editDraft={editDraft} setEditDraft={setEditDraft}
            startEdit={startEdit} cancelEdit={cancelEdit} saveEdit={saveEdit}
            deleteCard={deleteCard} regenerateCard={regenerateCard} regeneratingIdx={regeneratingIdx}
            onGenerate={generateMock} onClear={onClear} onExport={onExport}
            onPractice={startPractice} />
        )}

        {view === "practice" && (
          <PracticeView cards={practiceCards} idx={practiceIdx} flipped={practiceFlipped} score={practiceScore}
            mode={practiceMode} qbankQuestion={qbankQ} qbankAnswer={qbankA} qbankLoading={qbankLoading}
            setFlipped={setPracticeFlipped} setQbankAnswer={setQbankA}
            onAnswer={practiceAnswer}
            onRestart={() => startPractice(practiceMode)}
            onBack={() => setView("generate")} />
        )}

        {view === "history" && (
          <HistoryView history={history} onLoad={(e) => {
            setCards(e.cards); setSelected(new Set(e.cards.map((_, i) => i)));
            setSpecialty(e.specialty); setFocuses(e.focuses || []); setMode(e.mode);
            if (window.MODELS[e.model]) setSelectedModel(e.model);
            setInput(e.inputPreview); setView("generate");
          }} onDelete={(id) => setHistory(h => h.filter(x => x.id !== id))} />
        )}
      </div>

      <KBar open={kbarOpen} onClose={() => setKbarOpen(false)} onAction={onKbar} />

      <TweaksPanel>
        <TweakSection label="Glass" />
        <TweakRadio label="Intensidad" value={tweaks.glassIntensity} options={["subtle", "balanced", "max"]}
          onChange={(v) => setTweak("glassIntensity", v)} />
        <TweakSection label="Red neuronal" />
        <TweakSlider label="Densidad" value={tweaks.neuralDensity} min={0.3} max={1.2} step={0.1}
          onChange={(v) => setTweak("neuralDensity", v)} />
        <TweakRadio label="Motion" value={tweaks.motion} options={["low", "medium", "high"]}
          onChange={(v) => setTweak("motion", v)} />
        <TweakToggle label="Neon glow" value={tweaks.neonGlow}
          onChange={(v) => setTweak("neonGlow", v)} />
      </TweaksPanel>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
