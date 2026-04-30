import { useState, useRef, useEffect, useCallback, useMemo } from "react";

/* ══════════════════════════════════════════════════════════
   SYNAPSE — Flashcards médicas inteligentes
   v1.1 — localStorage · model selector · auto-retry · JSON recovery
   ══════════════════════════════════════════════════════════ */

/* ── Fonts: Fraunces (display, editorial) + Inter Tight (body) + JetBrains Mono ── */
const FONT_LINK = "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,600;9..144,700;9..144,800&family=Inter+Tight:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap";
if (!document.querySelector("[data-syn-font]")) {
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = FONT_LINK;
  l.setAttribute("data-syn-font", "1");
  document.head.appendChild(l);
}

/* ── Animations ── */
if (!document.querySelector("[data-syn-css]")) {
  const s = document.createElement("style");
  s.setAttribute("data-syn-css", "1");
  s.textContent = `
    @keyframes syn-spin{to{transform:rotate(360deg)}}
    @keyframes syn-fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
    @keyframes syn-fadeIn{from{opacity:0}to{opacity:1}}
    @keyframes syn-pulse{0%,100%{opacity:.55}50%{opacity:1}}
    @keyframes syn-pulseDot{0%,100%{transform:scale(1);opacity:.4}50%{transform:scale(1.4);opacity:1}}
    @keyframes syn-streamIn{from{opacity:0;transform:translateY(20px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes syn-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    @keyframes syn-glow{0%,100%{box-shadow:0 0 20px rgba(139,92,246,.15),0 0 40px rgba(34,211,238,.08)}50%{box-shadow:0 0 30px rgba(139,92,246,.25),0 0 60px rgba(34,211,238,.15)}}
    @keyframes syn-dash{to{stroke-dashoffset:-1000}}
    .syn-stream-in{animation:syn-streamIn .45s cubic-bezier(.22,1.4,.36,1) both}
    .syn-fade-up{animation:syn-fadeUp .4s ease both}
    .syn-shimmer{background:linear-gradient(90deg,transparent 25%,rgba(139,92,246,.15) 50%,transparent 75%);background-size:200% 100%;animation:syn-shimmer 1.6s ease-in-out infinite}
    .syn-cursor-blink::after{content:"▋";color:#a78bfa;animation:syn-pulse 1s ease infinite;margin-left:2px}
  `;
  document.head.appendChild(s);
}

/* ── Synapse Palette: deep neural (depths) + electric accents (synaptic transmission) ── */
const C = {
  // Backgrounds — deep brain matter
  bg: "#070612",
  bg1: "#0d0b1f",
  bg2: "#15122d",
  bg3: "#1d1940",
  surface: "#100d24",
  // Borders
  border: "#241f47",
  borderH: "#3a3370",
  borderActive: "#6d5dd8",
  // Synaptic accents
  violet: "#a78bfa",       // main accent — synaptic violet
  violetD: "#7c3aed",
  violetG: "rgba(167,139,250,.12)",
  cyan: "#22d3ee",         // electric — neural firing
  cyanG: "rgba(34,211,238,.1)",
  pink: "#f472b6",         // dopamine
  pinkG: "rgba(244,114,182,.1)",
  emerald: "#34d399",      // success
  emeraldG: "rgba(52,211,153,.1)",
  amber: "#fbbf24",
  amberG: "rgba(251,191,36,.1)",
  rose: "#fb7185",
  roseG: "rgba(251,113,133,.1)",
  // Text
  text: "#ece9f7",
  textM: "#9690b8",
  textD: "#5e587e",
  white: "#fff",
};

const SPECIALTIES = [
  "General", "Cardiología", "Neumología", "Gastroenterología", "Nefrología",
  "Endocrinología", "Neurología", "Psiquiatría", "Infectología", "Hematología",
  "Reumatología", "Dermatología", "Oftalmología", "Otorrinolaringología",
  "Ginecología", "Pediatría", "Cirugía General", "Traumatología", "Urología",
  "Oncología", "Medicina Interna", "Urgencias", "Farmacología", "Anatomía Patológica",
];

const FOCUS_OPTIONS = [
  { key: "diagnosis", label: "Diagnóstico", icon: "🔍" },
  { key: "treatment", label: "Tratamiento", icon: "💊" },
  { key: "doses", label: "Dosis exactas", icon: "⚖️" },
  { key: "pathophys", label: "Fisiopatología", icon: "🧬" },
  { key: "differential", label: "Diferenciales", icon: "🔀" },
  { key: "criteria", label: "Criterios dx", icon: "📋" },
  { key: "values", label: "Valores lab", icon: "📊" },
  { key: "highyield", label: "Alto rendim.", icon: "⭐" },
];

/* ── Available models. Sonnet by default (sweet spot for flashcards).
   Opus for complex reasoning (nephro, pharma, complex pathophys).
   Models updated to 2026 identifiers. ── */
const MODELS = {
  sonnet: {
    id: "claude-sonnet-4-5-20250929",
    label: "Sonnet 4.6",
    desc: "Recomendado · velocidad/calidad óptima",
    estTime: { quick: "~10s", deep: "~25s" },
    color: "#22d3ee",
    badge: "DEFAULT",
  },
  opus: {
    id: "claude-opus-4-5",
    label: "Opus 4.6",
    desc: "Razonamiento clínico máximo · temas complejos",
    estTime: { quick: "~18s", deep: "~45s" },
    color: "#a78bfa",
    badge: "MAX",
  },
};

/* ── Retry helper: exponential backoff for transient errors ── */
async function fetchWithRetry(url, options, maxRetries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      // Retry on 5xx and 429 (rate limit)
      if (response.status >= 500 || response.status === 429) {
        if (attempt < maxRetries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
      }
      return response;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
    }
  }
  throw lastErr || new Error("Request failed after retries");
}

/* ── Robust JSON recovery: salvage what we can if model returns malformed output ── */
function recoverJSON(text) {
  // Strip markdown fences
  const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  // Try direct parse first
  try { return JSON.parse(cleaned); } catch {}
  // Try to extract array from anywhere in the text
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try { return JSON.parse(arrayMatch[0]); } catch {}
  }
  // Last resort: extract individual valid card objects
  const cards = [];
  const objectRegex = /\{[^{}]*"front"[^{}]*"back"[^{}]*\}/g;
  let m;
  while ((m = objectRegex.exec(cleaned)) !== null) {
    try {
      const obj = JSON.parse(m[0]);
      if (obj.front && obj.back) cards.push(obj);
    } catch {}
  }
  if (cards.length > 0) return cards;
  throw new Error("No se pudo recuperar JSON válido de la respuesta");
}

const buildSystemPrompt = (specialty, focuses, mode, existingCardsContext) => {
  const focusText = focuses.length > 0
    ? `\nENFOQUE ESPECIAL: Prioriza cartas sobre: ${focuses.map(f => FOCUS_OPTIONS.find(o => o.key === f)?.label).filter(Boolean).join(", ")}.`
    : "";
  const specText = specialty !== "General" ? `\nESPECIALIDAD: ${specialty}.` : "";
  const modeText = mode === "deep"
    ? `\n\nMODO DEEP: Razona clínicamente antes de generar. Cada carta debe tener una explicación profunda del mecanismo subyacente. Genera 6-8 cartas de máxima calidad.`
    : `\n\nMODO QUICK: Genera 4-5 cartas concisas y de alto rendimiento.`;
  const dupText = existingCardsContext
    ? `\n\nCARTAS YA EXISTENTES (evita duplicados, genera variantes o complementos):\n${existingCardsContext}`
    : "";

  return `Eres un asistente experto en flashcards médicas para Anki, optimizadas para examen de especialidad.

INSTRUCCIONES ESTRICTAS DE FORMATO:
Responde ÚNICAMENTE con un JSON array válido. Sin markdown, sin backticks, sin texto adicional.

Cada objeto del array debe tener:
- "type": "cloze" o "basic"
- "front": el frente (usa {{c1::texto}} para cloze)
- "back": explicación del POR QUÉ (mecanismo, razonamiento clínico)
- "tags": array de strings

REGLAS:
1. Una carta = un concepto (mínimo de información)
2. Incluye contexto clínico estilo escenario de examen
3. El reverso siempre explica el POR QUÉ
4. Prioriza conceptos de alto rendimiento
5. Cloze: {{c1::respuesta}} en el frente
6. Basic: pregunta clara → respuesta completa

ESTRUCTURA DE TAGS:
- Especialidad
- Fuente::Amboss
- Tipo::Diagnóstico / Tratamiento / Fisiopatología / Diferencial / Fármaco
- Prioridad::Alta (alto rendimiento)
${specText}${focusText}${modeText}${dupText}

Ejemplo válido:
[{"type":"cloze","front":"En IC con FEVI reducida, los {{c1::IECA/ARA II}} reducen mortalidad 20-25%","back":"Inhiben la conversión de angiotensina I a II, reduciendo precarga, poscarga y remodelado ventricular adverso.","tags":["Cardiología","Tipo::Tratamiento","Prioridad::Alta"]}]`;
};

/* ── Storage: localStorage (works everywhere) with window.storage fallback ── */
const STORAGE_KEY = "synapse-history-v1";

// Detect storage backend: localStorage (browser/standalone) or window.storage (Claude artifacts)
const hasLocalStorage = (() => {
  try {
    if (typeof localStorage === "undefined") return false;
    const t = "__syn_test__";
    localStorage.setItem(t, "1");
    localStorage.removeItem(t);
    return true;
  } catch { return false; }
})();

const hasWindowStorage = typeof window !== "undefined" && typeof window.storage?.get === "function";

async function loadHistory() {
  try {
    if (hasLocalStorage) {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }
    if (hasWindowStorage) {
      const r = await window.storage.get(STORAGE_KEY);
      return r ? JSON.parse(r.value) : [];
    }
    return [];
  } catch (err) {
    console.warn("[Synapse] loadHistory failed:", err);
    return [];
  }
}

async function saveHistory(h) {
  const data = JSON.stringify(h.slice(0, 100));
  try {
    if (hasLocalStorage) {
      localStorage.setItem(STORAGE_KEY, data);
      return true;
    }
    if (hasWindowStorage) {
      await window.storage.set(STORAGE_KEY, data);
      return true;
    }
  } catch (err) {
    console.warn("[Synapse] saveHistory failed (likely quota):", err);
    // If quota exceeded, try saving fewer entries
    if (err?.name === "QuotaExceededError" && h.length > 30) {
      try {
        const trimmed = JSON.stringify(h.slice(0, 30));
        if (hasLocalStorage) localStorage.setItem(STORAGE_KEY, trimmed);
        return true;
      } catch {}
    }
    return false;
  }
  return false;
}

/* ── Duplicate detection: simple Jaccard similarity on word sets ── */
function tokenize(text) {
  return new Set(
    text.toLowerCase()
      .replace(/\{\{c\d+::|\}\}/g, "")
      .replace(/[.,;:!?¿¡()[\]{}"'`]/g, "")
      .split(/\s+/)
      .filter(w => w.length > 3)
  );
}
function similarity(a, b) {
  const ta = tokenize(a), tb = tokenize(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let intersection = 0;
  ta.forEach(w => { if (tb.has(w)) intersection++; });
  return intersection / (ta.size + tb.size - intersection);
}
function findDuplicates(newCards, existingCards, threshold = 0.55) {
  const dupes = [];
  newCards.forEach((nc, i) => {
    for (const ec of existingCards) {
      const sim = similarity(nc.front, ec.front);
      if (sim >= threshold) {
        dupes.push({ index: i, similarity: sim, existing: ec });
        break;
      }
    }
  });
  return dupes;
}

/* ══════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════ */
export default function Synapse() {
  /* ── Core state ── */
  const [view, setView] = useState("generate");
  const [input, setInput] = useState("");
  const [images, setImages] = useState([]);
  const [specialty, setSpecialty] = useState("General");
  const [focuses, setFocuses] = useState([]);
  const [mode, setMode] = useState("quick"); // quick | deep
  const [selectedModel, setSelectedModel] = useState("sonnet"); // sonnet | opus
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamProgress, setStreamProgress] = useState(0);
  const [error, setError] = useState("");
  const [showExport, setShowExport] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [history, setHistory] = useState([]);
  const [duplicateWarnings, setDuplicateWarnings] = useState([]);
  const [regeneratingIdx, setRegeneratingIdx] = useState(null);

  /* ── Practice/QBank state ── */
  const [practiceMode, setPracticeMode] = useState("flash"); // flash | qbank
  const [practiceCards, setPracticeCards] = useState([]);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [practiceFlipped, setPracticeFlipped] = useState(false);
  const [practiceScore, setPracticeScore] = useState({ correct: 0, incorrect: 0 });
  const [qbankQuestion, setQbankQuestion] = useState(null);
  const [qbankAnswer, setQbankAnswer] = useState(null);
  const [qbankLoading, setQbankLoading] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  /* ── Load history ── */
  useEffect(() => { loadHistory().then(setHistory); }, []);

  /* ── Keyboard shortcuts ── */
  useEffect(() => {
    const onKey = (e) => {
      // Ctrl/Cmd + Enter → generate
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && view === "generate" && !loading) {
        e.preventDefault();
        generateCards();
      }
      // Practice mode shortcuts
      if (view === "practice" && practiceCards.length > 0 && practiceIdx >= 0) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (!practiceFlipped) setPracticeFlipped(true);
        }
        if (practiceFlipped) {
          if (e.key === "1" || e.key === "x") practiceAnswer(false);
          if (e.key === "2" || e.key === "c") practiceAnswer(true);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, loading, practiceCards, practiceIdx, practiceFlipped]);

  /* ── Image handling ── */
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        setImages((prev) => [...prev, { dataUrl: ev.target.result, name: file.name }]);
      };
      reader.readAsDataURL(file);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        const reader = new FileReader();
        reader.onload = (ev) => {
          setImages((prev) => [...prev, { dataUrl: ev.target.result, name: "screenshot.png" }]);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const removeImage = (idx) => setImages((prev) => prev.filter((_, i) => i !== idx));

  /* ── Toggle focus ── */
  const toggleFocus = (key) => {
    setFocuses(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  /* ── Generate (main, with streaming) ── */
  const generateCards = useCallback(async (replaceIdx = null) => {
    if (replaceIdx === null && !input.trim() && images.length === 0) return;
    if (replaceIdx === null) {
      setLoading(true);
      setStreaming(true);
      setStreamProgress(0);
      setCards([]);
      setSelected(new Set());
      setShowExport(false);
      setEditingIdx(null);
      setDuplicateWarnings([]);
    } else {
      setRegeneratingIdx(replaceIdx);
    }
    setError("");

    try {
      const contentParts = [];
      images.forEach((img) => {
        const match = img.dataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
        if (match) {
          contentParts.push({
            type: "image",
            source: { type: "base64", media_type: match[1], data: match[2] },
          });
        }
      });

      // Build duplicate context from history (last 30 cards from same specialty)
      const sameSpecialty = history
        .filter(h => h.specialty === specialty)
        .slice(0, 5)
        .flatMap(h => h.cards)
        .slice(0, 30);
      const dupContext = sameSpecialty.length > 0
        ? sameSpecialty.map(c => `- ${c.front.slice(0, 100)}`).join("\n")
        : "";

      const userText = replaceIdx !== null
        ? `Genera UNA SOLA flashcard alternativa para reemplazar esta:\nFrente: ${cards[replaceIdx].front}\nReverso: ${cards[replaceIdx].back}\n\nMaterial original:\n${input.trim()}\n\nResponde con un JSON array de UN solo objeto.`
        : `Genera flashcards médicas a partir del siguiente material. Responde SOLO con el JSON array.\n\n${input.trim() || "(Analiza las imágenes proporcionadas)"}`;

      contentParts.push({ type: "text", text: userText });

      const response = await fetchWithRetry("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODELS[selectedModel].id,
          max_tokens: mode === "deep" ? 6000 : 4000,
          system: buildSystemPrompt(specialty, focuses, mode, dupContext),
          messages: [{ role: "user", content: contentParts }],
          stream: true,
        }),
      }, 2); // 2 retries on 5xx/429/network errors

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        const msg = err.error?.message || `API error ${response.status}`;
        // Friendlier error messages
        if (response.status === 429) throw new Error("Demasiadas peticiones. Espera unos segundos e intenta de nuevo.");
        if (response.status === 401) throw new Error("Error de autenticación con la API.");
        if (response.status >= 500) throw new Error("Servidor de Claude temporalmente caído. Reintenta en un momento.");
        throw new Error(msg);
      }

      // Stream parser
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "content_block_delta" && data.delta?.type === "text_delta") {
                accumulated += data.delta.text;
                // Try to progressively parse cards as they complete
                const parsedSoFar = tryParseStreamingCards(accumulated);
                if (parsedSoFar.length > 0 && replaceIdx === null) {
                  setCards(parsedSoFar);
                  setStreamProgress(parsedSoFar.length);
                }
              }
            } catch {}
          }
        }
      }

      // Final parse with robust JSON recovery
      const parsed = recoverJSON(accumulated);
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("No se generaron cartas");

      if (replaceIdx !== null) {
        // Replace single card
        setCards(prev => prev.map((c, i) => i === replaceIdx ? parsed[0] : c));
      } else {
        setCards(parsed);
        setSelected(new Set(parsed.map((_, i) => i)));

        // Duplicate detection
        if (sameSpecialty.length > 0) {
          const dupes = findDuplicates(parsed, sameSpecialty);
          setDuplicateWarnings(dupes);
        }

        // Save to history (incluye modelo usado)
        const entry = {
          id: Date.now(),
          date: new Date().toISOString(),
          specialty,
          focuses: [...focuses],
          mode,
          model: selectedModel,
          modelLabel: MODELS[selectedModel].label,
          inputPreview: input.trim().slice(0, 100) || "(Imágenes)",
          cards: parsed,
          imageCount: images.length,
        };
        const newHist = [entry, ...history].slice(0, 100);
        setHistory(newHist);
        saveHistory(newHist);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "Error al generar flashcards");
    } finally {
      setLoading(false);
      setStreaming(false);
      setRegeneratingIdx(null);
    }
  }, [input, images, specialty, focuses, mode, selectedModel, history, cards]);

  /* ── Try to parse partial JSON as it streams ── */
  function tryParseStreamingCards(text) {
    const cleaned = text.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    // Try to find complete card objects within the array
    const cards = [];
    let depth = 0;
    let start = -1;
    let inString = false;
    let escape = false;
    let arrayStarted = false;

    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') inString = !inString;
      if (inString) continue;

      if (!arrayStarted) {
        if (ch === "[") arrayStarted = true;
        continue;
      }

      if (ch === "{") {
        if (depth === 0) start = i;
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0 && start !== -1) {
          try {
            const obj = JSON.parse(cleaned.slice(start, i + 1));
            if (obj.front && obj.back) cards.push(obj);
          } catch {}
          start = -1;
        }
      }
    }
    return cards;
  }

  /* ── Card editing ── */
  const startEdit = (idx) => { setEditingIdx(idx); setEditDraft({ ...cards[idx] }); };
  const cancelEdit = () => { setEditingIdx(null); setEditDraft(null); };
  const saveEdit = () => {
    if (editingIdx === null || !editDraft) return;
    setCards((prev) => prev.map((c, i) => (i === editingIdx ? { ...editDraft } : c)));
    setEditingIdx(null); setEditDraft(null);
  };
  const deleteCard = (idx) => {
    setCards((prev) => prev.filter((_, i) => i !== idx));
    setSelected((prev) => {
      const n = new Set();
      prev.forEach((v) => { if (v < idx) n.add(v); else if (v > idx) n.add(v - 1); });
      return n;
    });
    if (editingIdx === idx) cancelEdit();
  };

  /* ── Toggle / Select ── */
  const toggleCard = (i) => setSelected((p) => { const n = new Set(p); n.has(i) ? n.delete(i) : n.add(i); return n; });
  const selectAll = () => setSelected(new Set(cards.map((_, i) => i)));
  const selectNone = () => setSelected(new Set());

  /* ── Practice flashcards ── */
  const startPractice = (modeP = "flash") => {
    const sel = cards.filter((_, i) => selected.has(i));
    if (sel.length === 0) return;
    const shuffled = [...sel].sort(() => Math.random() - 0.5);
    setPracticeCards(shuffled);
    setPracticeIdx(0);
    setPracticeFlipped(false);
    setPracticeScore({ correct: 0, incorrect: 0 });
    setPracticeMode(modeP);
    setQbankQuestion(null);
    setQbankAnswer(null);
    setView("practice");
    if (modeP === "qbank") generateQbankQuestion(shuffled[0]);
  };

  const practiceAnswer = (correct) => {
    setPracticeScore((p) => ({
      correct: p.correct + (correct ? 1 : 0),
      incorrect: p.incorrect + (correct ? 0 : 1),
    }));
    setPracticeFlipped(false);
    setQbankAnswer(null);
    if (practiceIdx < practiceCards.length - 1) {
      const next = practiceIdx + 1;
      setPracticeIdx(next);
      if (practiceMode === "qbank") generateQbankQuestion(practiceCards[next]);
    } else {
      setPracticeIdx(-1);
    }
  };

  /* ── Generate QBank question ── */
  const generateQbankQuestion = async (card) => {
    setQbankLoading(true);
    setQbankQuestion(null);
    try {
      const sysPrompt = `Eres un examinador de boards/ENARM. Convierte una flashcard en una pregunta tipo examen con viñeta clínica.

Responde SOLO con JSON válido (sin markdown):
{
  "vignette": "Viñeta clínica realista de 3-5 líneas con paciente, edad, presentación, hallazgos relevantes",
  "question": "Pregunta directa al final",
  "options": [
    {"letter": "A", "text": "...", "correct": false, "rationale": "Por qué es incorrecta"},
    {"letter": "B", "text": "...", "correct": true, "rationale": "Por qué es correcta"},
    {"letter": "C", "text": "...", "correct": false, "rationale": "..."},
    {"letter": "D", "text": "...", "correct": false, "rationale": "..."},
    {"letter": "E", "text": "...", "correct": false, "rationale": "..."}
  ]
}

La opción correcta debe estar en posición ALEATORIA (A-E). Las incorrectas deben ser distractores plausibles.`;

      const userText = `Flashcard:\nFrente: ${card.front.replace(/\{\{c\d+::|\}\}/g, "")}\nReverso: ${card.back}\n\nGenera la pregunta.`;

      const response = await fetchWithRetry("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODELS[selectedModel].id,
          max_tokens: 1500,
          system: sysPrompt,
          messages: [{ role: "user", content: userText }],
        }),
      }, 2);

      const data = await response.json();
      if (data.error) throw new Error(data.error.message);
      const text = data.content.filter(b => b.type === "text").map(b => b.text).join("");
      const parsed = recoverJSON(text);
      setQbankQuestion(parsed);
    } catch (err) {
      console.error(err);
      setError("Error generando pregunta QBank: " + err.message);
    } finally {
      setQbankLoading(false);
    }
  };

  /* ── Export ── */
  const generateExportText = () => {
    return cards.filter((_, i) => selected.has(i))
      .map((c) => `${c.front}\t${c.back}\t${(c.tags || []).join(" ")}`)
      .join("\n");
  };
  const downloadFile = () => {
    const blob = new Blob([generateExportText()], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `synapse_${specialty.toLowerCase()}_${Date.now()}.txt`;
    a.click();
  };
  const copyExport = () => navigator.clipboard.writeText(generateExportText());

  /* ── Load from history ── */
  const loadFromHistory = (entry) => {
    setCards(entry.cards);
    setSelected(new Set(entry.cards.map((_, i) => i)));
    setSpecialty(entry.specialty || "General");
    setFocuses(entry.focuses || []);
    setMode(entry.mode || "quick");
    if (entry.model && MODELS[entry.model]) setSelectedModel(entry.model);
    setInput(entry.inputPreview || "");
    setView("generate");
    setShowExport(false);
  };
  const deleteHistoryEntry = async (id) => {
    const n = history.filter((h) => h.id !== id);
    setHistory(n);
    await saveHistory(n);
  };

  /* ── Cloze components ── */
  const ClozeHL = ({ text }) => {
    const parts = text.split(/(\{\{c\d+::.*?\}\})/g);
    return (<>{parts.map((p, i) => {
      const m = p.match(/\{\{c\d+::(.*?)\}\}/);
      return m ? <span key={i} style={{ background: C.violetG, color: C.violet, padding: "1px 7px", borderRadius: 4, fontWeight: 600, borderBottom: `2px solid ${C.violet}` }}>{m[1]}</span> : <span key={i}>{p}</span>;
    })}</>);
  };
  const ClozeHidden = ({ text }) => {
    const parts = text.split(/(\{\{c\d+::.*?\}\})/g);
    return (<>{parts.map((p, i) => {
      const m = p.match(/\{\{c\d+::(.*?)\}\}/);
      return m ? <span key={i} style={{ background: C.violet, color: C.violet, padding: "2px 12px", borderRadius: 4, userSelect: "none" }}>{"█".repeat(Math.min(m[1].length, 14))}</span> : <span key={i}>{p}</span>;
    })}</>);
  };

  /* ── Stats ── */
  const clozeN = cards.filter((c) => c.type === "cloze").length;
  const basicN = cards.filter((c) => c.type === "basic").length;

  /* ══════════════════════════════════════════
     RENDER
     ══════════════════════════════════════════ */
  return (
    <div style={{ fontFamily: "'Inter Tight', sans-serif", background: C.bg, color: C.text, minHeight: "100vh", position: "relative", overflowX: "hidden" }}>

      {/* ── Background atmosphere: neural network ── */}
      <NeuralBackground />

      <div style={{ maxWidth: 980, margin: "0 auto", padding: "24px 18px 100px", position: "relative", zIndex: 1 }}>

        {/* ── Header: Synapse logo ── */}
        <SynapseHeader />

        {/* ── Nav ── */}
        <nav style={{ display: "flex", gap: 4, marginBottom: 32, background: C.bg1, borderRadius: 14, padding: 5, border: `1px solid ${C.border}` }}>
          {[
            { key: "generate", label: "Forjar", icon: "✦", count: null },
            { key: "practice", label: "Practicar", icon: "◈", count: cards.length > 0 ? selected.size : null, action: () => { if (cards.length > 0 && selected.size > 0) startPractice("flash"); else setView("practice"); } },
            { key: "history", label: "Archivo", icon: "❋", count: history.length > 0 ? history.length : null },
          ].map((t) => (
            <button key={t.key} onClick={() => t.action ? t.action() : setView(t.key)}
              style={{
                flex: 1, padding: "11px 8px", borderRadius: 11, border: "none", fontSize: 14, fontWeight: 500, fontFamily: "'Inter Tight', sans-serif", cursor: "pointer", transition: "all .25s",
                background: view === t.key ? `linear-gradient(135deg, ${C.bg2}, ${C.bg3})` : "transparent",
                color: view === t.key ? C.text : C.textD,
                boxShadow: view === t.key ? `0 4px 16px rgba(124,58,237,.15), inset 0 1px 0 rgba(167,139,250,.1)` : "none",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}>
              <span style={{ color: view === t.key ? C.violet : C.textD, fontSize: 12 }}>{t.icon}</span>
              {t.label}
              {t.count !== null && <span style={{ fontSize: 11, opacity: .65, fontFamily: "'JetBrains Mono', monospace" }}>{t.count}</span>}
            </button>
          ))}
        </nav>

        {/* ═══ GENERATE VIEW ═══ */}
        {view === "generate" && (
          <div className="syn-fade-up">

            {/* Specialty + Mode row */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 16, marginBottom: 18, alignItems: "start" }}>

              <div>
                <Label>Especialidad</Label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {SPECIALTIES.map((sp) => (
                    <button key={sp} onClick={() => setSpecialty(sp)}
                      style={{
                        padding: "5px 13px", borderRadius: 22,
                        border: `1px solid ${specialty === sp ? C.violet : C.border}`,
                        background: specialty === sp ? C.violetG : "transparent",
                        color: specialty === sp ? C.violet : C.textM,
                        fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif",
                        transition: "all .15s",
                      }}>
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode toggle */}
              <div>
                <Label>Modo</Label>
                <div style={{ display: "flex", background: C.bg1, borderRadius: 10, padding: 3, border: `1px solid ${C.border}` }}>
                  {[
                    { key: "quick", label: "Quick", desc: `${MODELS[selectedModel].estTime.quick} · 4-5 cartas` },
                    { key: "deep", label: "Deep", desc: `${MODELS[selectedModel].estTime.deep} · 6-8 cartas` },
                  ].map(m => (
                    <button key={m.key} onClick={() => setMode(m.key)}
                      title={m.desc}
                      style={{
                        padding: "7px 14px", borderRadius: 7, border: "none", cursor: "pointer",
                        fontSize: 12, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace",
                        background: mode === m.key
                          ? (m.key === "deep" ? `linear-gradient(135deg, ${C.violetD}, ${C.violet})` : `linear-gradient(135deg, ${C.cyan}, #0891b2)`)
                          : "transparent",
                        color: mode === m.key ? C.white : C.textD,
                        boxShadow: mode === m.key ? `0 2px 10px rgba(124,58,237,.3)` : "none",
                        transition: "all .2s",
                      }}>
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Model selector */}
            <div style={{ marginBottom: 16 }}>
              <Label>
                Modelo · <span style={{ color: C.textM, fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>tiempo estimado: <strong style={{ color: MODELS[selectedModel].color }}>{MODELS[selectedModel].estTime[mode]}</strong></span>
              </Label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {Object.entries(MODELS).map(([key, m]) => (
                  <button key={key} onClick={() => setSelectedModel(key)}
                    style={{
                      padding: "10px 16px", borderRadius: 10, cursor: "pointer",
                      border: `1.5px solid ${selectedModel === key ? m.color : C.border}`,
                      background: selectedModel === key ? `${m.color}15` : "transparent",
                      color: selectedModel === key ? m.color : C.textM,
                      fontFamily: "'Inter Tight', sans-serif",
                      transition: "all .2s",
                      display: "flex", alignItems: "center", gap: 10,
                      flex: "1 1 240px", minWidth: 0, textAlign: "left",
                    }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: "50%",
                      background: m.color,
                      boxShadow: selectedModel === key ? `0 0 8px ${m.color}` : "none",
                      flexShrink: 0,
                    }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>{m.label}</span>
                        <span style={{ fontSize: 8, padding: "1px 5px", borderRadius: 3, background: `${m.color}25`, color: m.color, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, letterSpacing: .5 }}>{m.badge}</span>
                      </div>
                      <div style={{ fontSize: 11, color: selectedModel === key ? m.color : C.textD, opacity: .85, lineHeight: 1.3 }}>
                        {m.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Focus chips */}
            <div style={{ marginBottom: 16 }}>
              <Label>Enfoque <span style={{ color: C.textD, fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(opcional, multi-select)</span></Label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {FOCUS_OPTIONS.map(f => (
                  <button key={f.key} onClick={() => toggleFocus(f.key)}
                    style={{
                      padding: "5px 12px", borderRadius: 8,
                      border: `1px solid ${focuses.includes(f.key) ? C.cyan : C.border}`,
                      background: focuses.includes(f.key) ? C.cyanG : "transparent",
                      color: focuses.includes(f.key) ? C.cyan : C.textD,
                      fontSize: 12, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif",
                      display: "flex", alignItems: "center", gap: 5, transition: "all .15s",
                    }}>
                    <span style={{ fontSize: 11 }}>{f.icon}</span>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea */}
            <textarea
              ref={textareaRef}
              value={input} onChange={(e) => setInput(e.target.value)} onPaste={handlePaste}
              placeholder="Pega tu material de Amboss, libro o screenshot directamente (Ctrl+V)..."
              style={{
                width: "100%", minHeight: 170,
                background: C.bg1, border: `1px solid ${C.border}`, borderRadius: 14,
                padding: "16px 18px", color: C.text, fontSize: 15,
                fontFamily: "'Inter Tight', sans-serif", resize: "vertical", outline: "none",
                boxSizing: "border-box", lineHeight: 1.65, transition: "border-color .2s, box-shadow .2s",
              }}
              onFocus={(e) => { e.target.style.borderColor = C.violet; e.target.style.boxShadow = `0 0 0 3px ${C.violetG}`; }}
              onBlur={(e) => { e.target.style.borderColor = C.border; e.target.style.boxShadow = "none"; }}
            />

            {/* Image previews */}
            {images.length > 0 && (
              <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                {images.map((img, i) => (
                  <div key={i} style={{ position: "relative", borderRadius: 10, overflow: "hidden", border: `1px solid ${C.border}`, background: C.bg1 }}>
                    <img src={img.dataUrl} alt={img.name} style={{ height: 80, maxWidth: 140, objectFit: "cover", display: "block" }} />
                    <button onClick={() => removeImage(i)}
                      style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: "50%", background: "rgba(0,0,0,.75)", border: "none", color: C.rose, fontSize: 14, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>×</button>
                  </div>
                ))}
              </div>
            )}

            {/* Action buttons */}
            <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap", alignItems: "center" }}>
              <button onClick={() => generateCards()} disabled={loading || (!input.trim() && images.length === 0)}
                style={{
                  background: `linear-gradient(135deg, ${C.violet}, ${C.violetD})`,
                  color: C.white, border: "none", borderRadius: 12, padding: "13px 28px",
                  fontSize: 15, fontWeight: 600, fontFamily: "'Inter Tight', sans-serif",
                  cursor: loading || (!input.trim() && images.length === 0) ? "not-allowed" : "pointer",
                  boxShadow: `0 6px 24px rgba(124,58,237,.3), inset 0 1px 0 rgba(255,255,255,.15)`,
                  display: "flex", alignItems: "center", gap: 9,
                  opacity: loading || (!input.trim() && images.length === 0) ? 0.5 : 1, transition: "all .2s",
                }}>
                {loading
                  ? <><div style={{ width: 16, height: 16, border: `2px solid rgba(255,255,255,.3)`, borderTopColor: "#fff", borderRadius: "50%", animation: "syn-spin .7s linear infinite" }} /> Sintetizando...</>
                  : <>✦ Forjar flashcards <kbd style={kbdStyle}>⌘ ↵</kbd></>
                }
              </button>

              <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={handleImageUpload} />
              <button onClick={() => fileInputRef.current?.click()} style={ghostBtn(C)}>
                ⊕ Imagen
              </button>

              {cards.length > 0 && (
                <button onClick={() => { setCards([]); setSelected(new Set()); setShowExport(false); setInput(""); setImages([]); setDuplicateWarnings([]); }}
                  style={{ ...ghostBtn(C), color: C.textD }}>
                  Limpiar
                </button>
              )}
            </div>

            {/* Error */}
            {error && (
              <div style={{ background: C.roseG, border: `1px solid rgba(251,113,133,.3)`, borderRadius: 12, padding: "12px 18px", marginTop: 18, fontSize: 14, color: C.rose }}>
                ⚠ {error}
              </div>
            )}

            {/* Streaming indicator */}
            {streaming && cards.length === 0 && (
              <div style={{ marginTop: 32, padding: "32px 24px", background: C.bg1, border: `1px solid ${C.border}`, borderRadius: 16, textAlign: "center" }}>
                <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 16 }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ width: 10, height: 10, borderRadius: "50%", background: MODELS[selectedModel].color, animation: `syn-pulseDot 1.2s ease infinite ${i * 0.2}s` }} />
                  ))}
                </div>
                <div style={{ fontFamily: "'Fraunces', serif", fontSize: 17, color: C.text, fontStyle: "italic", marginBottom: 4 }}>
                  Analizando material{images.length > 0 ? " e imágenes" : ""}
                </div>
                <div style={{ fontSize: 12, color: C.textD, fontFamily: "'JetBrains Mono', monospace", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <span style={{ color: MODELS[selectedModel].color, fontWeight: 600 }}>{MODELS[selectedModel].label}</span>
                  <span style={{ opacity: .5 }}>·</span>
                  <span>{mode === "deep" ? "Razonamiento profundo" : "Síntesis rápida"}</span>
                  <span style={{ opacity: .5 }}>·</span>
                  <span>{MODELS[selectedModel].estTime[mode]}</span>
                </div>
              </div>
            )}

            {/* Duplicate warnings */}
            {duplicateWarnings.length > 0 && (
              <div className="syn-fade-up" style={{ marginTop: 20, background: C.amberG, border: `1px solid rgba(251,191,36,.3)`, borderRadius: 12, padding: "14px 18px" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.amber, marginBottom: 6, display: "flex", alignItems: "center", gap: 6 }}>
                  ⚠ Posibles duplicados detectados
                </div>
                <div style={{ fontSize: 12, color: C.textM, lineHeight: 1.6 }}>
                  {duplicateWarnings.length} carta{duplicateWarnings.length > 1 ? "s" : ""} similar{duplicateWarnings.length > 1 ? "es" : ""} a sesiones previas de {specialty}. Revisa y elimina si son redundantes.
                </div>
              </div>
            )}

            {/* Cards */}
            {cards.length > 0 && (
              <div style={{ marginTop: 28 }}>
                {/* Stats */}
                <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
                  <Pill color={C.violet} bg={C.violetG} label={`${cards.length} cartas${streaming ? " · streaming" : ""}`} />
                  {clozeN > 0 && <Pill color={C.cyan} bg={C.cyanG} label={`${clozeN} cloze`} />}
                  {basicN > 0 && <Pill color={C.emerald} bg={C.emeraldG} label={`${basicN} basic`} />}
                  <Pill color={C.amber} bg={C.amberG} label={`${selected.size} seleccionadas`} />
                </div>

                {/* Select all/none */}
                {!streaming && (
                  <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                    <button onClick={selectAll} style={smallBtn(C)}>Todas</button>
                    <button onClick={selectNone} style={smallBtn(C)}>Ninguna</button>
                  </div>
                )}

                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {cards.map((card, i) => (
                    <CardItem
                      key={`${i}-${card.front.slice(0, 20)}`}
                      card={card} index={i}
                      selected={selected.has(i)}
                      duplicate={duplicateWarnings.find(d => d.index === i)}
                      regenerating={regeneratingIdx === i}
                      onToggle={toggleCard}
                      editing={editingIdx === i} editDraft={editDraft}
                      onStartEdit={startEdit} onCancelEdit={cancelEdit} onSaveEdit={saveEdit}
                      onDelete={deleteCard} onRegenerate={(idx) => generateCards(idx)}
                      setEditDraft={setEditDraft}
                      ClozeHL={ClozeHL}
                      streaming={streaming}
                    />
                  ))}
                </div>

                {/* Export controls */}
                {selected.size > 0 && !streaming && (
                  <div style={{ marginTop: 24, display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button onClick={() => setShowExport(!showExport)}
                      style={{
                        background: `linear-gradient(135deg, ${C.emerald}, #059669)`,
                        color: C.white, border: "none", borderRadius: 12, padding: "12px 24px",
                        fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif",
                        boxShadow: `0 4px 16px rgba(52,211,153,.25)`,
                      }}>
                      ⬇ {showExport ? "Ocultar" : "Exportar Anki"} ({selected.size})
                    </button>
                    <button onClick={downloadFile}
                      style={{ ...ghostBtn(C), color: C.emerald, borderColor: "rgba(52,211,153,.3)" }}>
                      Descargar .txt
                    </button>
                    <button onClick={() => startPractice("flash")}
                      style={{ ...ghostBtn(C), color: C.cyan, borderColor: "rgba(34,211,238,.3)" }}>
                      ◈ Flashcards
                    </button>
                    <button onClick={() => startPractice("qbank")}
                      style={{ ...ghostBtn(C), color: C.pink, borderColor: "rgba(244,114,182,.3)" }}>
                      🎓 QBank Mode
                    </button>
                  </div>
                )}

                {showExport && selected.size > 0 && (
                  <div style={{ background: C.bg1, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18, marginTop: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>Texto para Anki <span style={{ fontSize: 11, color: C.textD, fontWeight: 400, fontFamily: "'JetBrains Mono', monospace" }}>(tab-separated)</span></span>
                      <button onClick={copyExport} style={{ ...smallBtn(C), color: C.cyan, borderColor: "rgba(34,211,238,.25)" }}>📋 Copiar</button>
                    </div>
                    <textarea readOnly value={generateExportText()}
                      style={{ width: "100%", minHeight: 100, background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, color: C.textD, fontSize: 11, fontFamily: "'JetBrains Mono', monospace", resize: "vertical", outline: "none", boxSizing: "border-box", lineHeight: 1.5 }} />
                    <div style={{ fontSize: 11, color: C.textD, marginTop: 8, lineHeight: 1.6 }}>
                      <strong style={{ color: C.textM }}>Importar:</strong> Anki → Archivo → Importar → "Texto separado por tabulaciones" → Tipo "Cloze" para cloze, "Básico" para basic.
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {cards.length === 0 && !loading && !error && (
              <EmptyState />
            )}
          </div>
        )}

        {/* ═══ PRACTICE VIEW ═══ */}
        {view === "practice" && (
          <PracticeView
            cards={practiceCards}
            mode={practiceMode}
            idx={practiceIdx}
            flipped={practiceFlipped}
            score={practiceScore}
            qbankQuestion={qbankQuestion}
            qbankAnswer={qbankAnswer}
            qbankLoading={qbankLoading}
            setQbankAnswer={setQbankAnswer}
            setFlipped={setPracticeFlipped}
            onAnswer={practiceAnswer}
            onRestart={() => startPractice(practiceMode)}
            onBack={() => setView("generate")}
            ClozeHL={ClozeHL} ClozeHidden={ClozeHidden}
            C={C}
          />
        )}

        {/* ═══ HISTORY VIEW ═══ */}
        {view === "history" && (
          <HistoryView history={history} onLoad={loadFromHistory} onDelete={deleteHistoryEntry} C={C} />
        )}

        {/* Footer keyboard hints */}
        {(view === "generate" || view === "practice") && (
          <div style={{ marginTop: 60, textAlign: "center", fontSize: 11, color: C.textD, fontFamily: "'JetBrains Mono', monospace", letterSpacing: .5 }}>
            {view === "generate"
              ? <>⌘↵ generar · espacio flip · 1/2 calificar</>
              : practiceCards.length > 0 && practiceIdx >= 0 ? <>espacio: mostrar respuesta · 1: a repasar · 2: correcto</> : null
            }
          </div>
        )}

      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   SUB-COMPONENTS
   ══════════════════════════════════════════ */

function SynapseHeader() {
  return (
    <div style={{ textAlign: "center", marginBottom: 36, paddingTop: 16, position: "relative" }}>
      {/* Logo SVG: synaptic node */}
      <svg width="48" height="48" viewBox="0 0 48 48" style={{ marginBottom: 8, filter: "drop-shadow(0 0 12px rgba(167,139,250,.4))" }}>
        <defs>
          <radialGradient id="synLogo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="60%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#22d3ee" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="6" fill="url(#synLogo)" />
        <circle cx="24" cy="24" r="11" fill="none" stroke="#a78bfa" strokeWidth=".8" opacity=".5" />
        <circle cx="24" cy="24" r="17" fill="none" stroke="#a78bfa" strokeWidth=".5" opacity=".25" />
        {/* dendrites */}
        {[0, 60, 120, 180, 240, 300].map(deg => {
          const rad = deg * Math.PI / 180;
          const x1 = 24 + Math.cos(rad) * 11;
          const y1 = 24 + Math.sin(rad) * 11;
          const x2 = 24 + Math.cos(rad) * 22;
          const y2 = 24 + Math.sin(rad) * 22;
          return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#a78bfa" strokeWidth="1" strokeLinecap="round" opacity=".7" />;
        })}
        {[0, 60, 120, 180, 240, 300].map(deg => {
          const rad = deg * Math.PI / 180;
          const x = 24 + Math.cos(rad) * 22;
          const y = 24 + Math.sin(rad) * 22;
          return <circle key={`d${deg}`} cx={x} cy={y} r="2" fill="#22d3ee" opacity=".9" />;
        })}
      </svg>
      <h1 style={{
        fontFamily: "'Fraunces', serif", fontSize: 44, fontWeight: 600, letterSpacing: "-1.5px",
        background: `linear-gradient(135deg, #ece9f7 0%, #a78bfa 50%, #22d3ee 100%)`,
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        margin: 0, fontStyle: "italic", lineHeight: 1,
      }}>
        Synapse
      </h1>
      <div style={{ fontSize: 11, color: C.textD, letterSpacing: 4, textTransform: "uppercase", fontFamily: "'JetBrains Mono', monospace", marginTop: 10, fontWeight: 500 }}>
        Forge · Practice · Master
      </div>
    </div>
  );
}

function NeuralBackground() {
  return (
    <>
      {/* Noise grain */}
      <div style={{
        position: "fixed", inset: 0,
        opacity: 0.03,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        pointerEvents: "none", zIndex: 0,
      }} />
      {/* Neural orbs */}
      <div style={{ position: "fixed", top: -300, right: -200, width: 700, height: 700, borderRadius: "50%", background: `radial-gradient(circle, ${C.violetG} 0%, transparent 65%)`, pointerEvents: "none", zIndex: 0, filter: "blur(60px)" }} />
      <div style={{ position: "fixed", bottom: -250, left: -150, width: 550, height: 550, borderRadius: "50%", background: `radial-gradient(circle, ${C.cyanG} 0%, transparent 65%)`, pointerEvents: "none", zIndex: 0, filter: "blur(60px)" }} />
      {/* Grid */}
      <div style={{
        position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", opacity: .15,
        backgroundImage: `linear-gradient(${C.border} 1px, transparent 1px), linear-gradient(90deg, ${C.border} 1px, transparent 1px)`,
        backgroundSize: "60px 60px",
        maskImage: "radial-gradient(ellipse at center, black 30%, transparent 80%)",
        WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 80%)",
      }} />
    </>
  );
}

function Label({ children }) {
  return (
    <label style={{
      fontSize: 10, color: C.textD, fontWeight: 600,
      textTransform: "uppercase", letterSpacing: 1.8,
      display: "block", marginBottom: 8,
      fontFamily: "'JetBrains Mono', monospace",
    }}>{children}</label>
  );
}

function Pill({ color, bg, label }) {
  return (
    <span style={{
      padding: "5px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: bg, color, fontFamily: "'JetBrains Mono', monospace",
      letterSpacing: .3,
    }}>{label}</span>
  );
}

function EmptyState() {
  return (
    <div style={{ textAlign: "center", padding: "70px 20px" }}>
      <svg width="64" height="64" viewBox="0 0 64 64" style={{ marginBottom: 20, opacity: .4 }}>
        <circle cx="32" cy="32" r="6" fill={C.violet} />
        {[0, 60, 120, 180, 240, 300].map(deg => {
          const rad = deg * Math.PI / 180;
          const x = 32 + Math.cos(rad) * 22;
          const y = 32 + Math.sin(rad) * 22;
          return (
            <g key={deg}>
              <line x1={32} y1={32} x2={x} y2={y} stroke={C.violet} strokeWidth=".8" opacity=".4" />
              <circle cx={x} cy={y} r="3" fill={C.cyan} opacity=".6" />
            </g>
          );
        })}
      </svg>
      <div style={{ fontFamily: "'Fraunces', serif", fontSize: 22, color: C.textM, marginBottom: 8, fontStyle: "italic" }}>
        Listo para sintetizar
      </div>
      <div style={{ fontSize: 13, color: C.textD, maxWidth: 460, margin: "0 auto", lineHeight: 1.7 }}>
        Pega texto de Amboss, un screenshot del libro, o describe un tema.
        Synapse genera flashcards optimizadas para examen de board, con contexto clínico
        y razonamiento del por qué — listas para Anki en segundos.
      </div>
    </div>
  );
}

/* ── Card item with regenerate ── */
function CardItem({ card, index, selected, duplicate, regenerating, onToggle, editing, editDraft, onStartEdit, onCancelEdit, onSaveEdit, onDelete, onRegenerate, setEditDraft, ClozeHL, streaming }) {
  const [showBack, setShowBack] = useState(false);

  if (editing && editDraft) {
    return (
      <div className="syn-stream-in" style={{ background: C.bg2, border: `1.5px solid ${C.violet}`, borderRadius: 14, padding: "18px 20px", boxShadow: `0 0 0 3px ${C.violetG}, 0 8px 28px rgba(0,0,0,.4)` }}>
        <div style={{ marginBottom: 12 }}>
          <Label>Tipo</Label>
          <div style={{ display: "flex", gap: 6 }}>
            {["cloze", "basic"].map((t) => (
              <button key={t} onClick={() => setEditDraft({ ...editDraft, type: t })}
                style={{
                  padding: "5px 14px", borderRadius: 8,
                  border: `1px solid ${editDraft.type === t ? C.violet : C.border}`,
                  background: editDraft.type === t ? C.violetG : "transparent",
                  color: editDraft.type === t ? C.violet : C.textD,
                  fontSize: 11, fontWeight: 700, cursor: "pointer",
                  fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: 1,
                }}>{t}</button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <Label>Frente</Label>
          <textarea value={editDraft.front} onChange={(e) => setEditDraft({ ...editDraft, front: e.target.value })} style={editTextarea(C)} rows={3} />
        </div>
        <div style={{ marginBottom: 10 }}>
          <Label>Reverso</Label>
          <textarea value={editDraft.back} onChange={(e) => setEditDraft({ ...editDraft, back: e.target.value })} style={editTextarea(C)} rows={3} />
        </div>
        <div style={{ marginBottom: 12 }}>
          <Label>Tags</Label>
          <input value={(editDraft.tags || []).join(", ")} onChange={(e) => setEditDraft({ ...editDraft, tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) })}
            style={{ ...editTextarea(C), minHeight: 0, height: 36 }} />
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={onSaveEdit} style={{ background: C.emerald, color: "#000", border: "none", borderRadius: 8, padding: "8px 22px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif" }}>✓ Guardar</button>
          <button onClick={onCancelEdit} style={smallBtn(C)}>Cancelar</button>
        </div>
      </div>
    );
  }

  return (
    <div className={streaming ? "syn-stream-in" : "syn-fade-up"} style={{
      position: "relative",
      background: selected ? C.bg2 : C.bg1,
      border: `1px solid ${duplicate ? C.amber : selected ? C.violet : C.border}`,
      borderRadius: 14, padding: "16px 20px", transition: "all .25s",
      boxShadow: selected ? `0 0 0 2px ${C.violetG}, 0 4px 16px rgba(0,0,0,.2)` : "none",
      opacity: regenerating ? 0.4 : 1,
    }}>
      {regenerating && (
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(7,6,18,.6)", borderRadius: 14, zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, color: C.violet, fontSize: 13, fontWeight: 600 }}>
            <div style={{ width: 16, height: 16, border: `2px solid ${C.violetG}`, borderTopColor: C.violet, borderRadius: "50%", animation: "syn-spin .7s linear infinite" }} />
            Regenerando...
          </div>
        </div>
      )}

      {duplicate && (
        <div style={{ position: "absolute", top: -8, right: 14, background: C.bg, border: `1px solid ${C.amber}`, borderRadius: 6, padding: "2px 8px", fontSize: 9, color: C.amber, fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, letterSpacing: .5, textTransform: "uppercase" }}>
          ⚠ Posible duplicado
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10, gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
          <div onClick={() => onToggle(index)}
            style={{
              width: 22, height: 22, borderRadius: 6,
              border: `2px solid ${selected ? C.emerald : C.textD}`,
              background: selected ? C.emerald : "transparent",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, cursor: "pointer", transition: "all .15s",
            }}>
            {selected && <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7l3 3 5-5" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          <span style={{
            fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fontWeight: 700,
            letterSpacing: 1.5, textTransform: "uppercase", padding: "3px 9px", borderRadius: 5,
            ...(card.type === "cloze" ? { background: C.violetG, color: C.violet } : { background: C.emeraldG, color: C.emerald }),
          }}>
            {card.type}
          </span>
        </div>
        <div style={{ display: "flex", gap: 2 }}>
          <IconBtn title="Regenerar" onClick={() => onRegenerate(index)}>↻</IconBtn>
          <IconBtn title="Editar" onClick={() => onStartEdit(index)}>✎</IconBtn>
          <IconBtn title="Eliminar" onClick={() => onDelete(index)}>×</IconBtn>
        </div>
      </div>

      <div style={{ fontSize: 15, lineHeight: 1.6, color: C.text, marginBottom: 4 }}>
        {card.type === "cloze" ? <ClozeHL text={card.front} /> : card.front}
      </div>

      <button onClick={() => setShowBack(!showBack)}
        style={{ background: "none", border: "none", color: C.cyan, fontSize: 12, cursor: "pointer", padding: "4px 0", fontFamily: "'Inter Tight', sans-serif", fontWeight: 500 }}>
        {showBack ? "▲ Ocultar reverso" : "▼ Ver reverso"}
      </button>

      {showBack && (
        <div style={{ fontSize: 13, lineHeight: 1.6, color: C.textM, paddingTop: 10, borderTop: `1px solid ${C.border}`, marginTop: 6 }}>
          {card.back}
        </div>
      )}

      {card.tags && card.tags.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 12 }}>
          {card.tags.map((t, i) => (
            <span key={i} style={{ fontSize: 10, padding: "2px 8px", borderRadius: 4, background: "rgba(150,144,184,.07)", color: C.textD, fontFamily: "'JetBrains Mono', monospace" }}>{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function IconBtn({ children, onClick, title }) {
  return (
    <button onClick={onClick} title={title}
      style={{
        background: "none", border: "none", color: C.textD, fontSize: 14,
        cursor: "pointer", padding: "4px 8px", borderRadius: 6,
        transition: "all .15s", fontFamily: "'Inter Tight', sans-serif",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = C.bg3; e.currentTarget.style.color = C.violet; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = C.textD; }}
    >{children}</button>
  );
}

/* ── Practice View ── */
function PracticeView({ cards, mode, idx, flipped, score, qbankQuestion, qbankAnswer, qbankLoading, setQbankAnswer, setFlipped, onAnswer, onRestart, onBack, ClozeHL, ClozeHidden, C }) {
  if (cards.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "70px 20px" }}>
        <div style={{ fontSize: 48, marginBottom: 18 }}>◈</div>
        <div style={{ fontFamily: "'Fraunces', serif", fontSize: 19, fontStyle: "italic", color: C.textM, marginBottom: 12 }}>
          Genera y selecciona cartas primero
        </div>
        <button onClick={onBack} style={{ ...smallBtn(C), fontSize: 14, padding: "10px 24px" }}>← Ir a Forjar</button>
      </div>
    );
  }

  if (idx === -1) {
    // Results
    const pct = Math.round((score.correct / cards.length) * 100);
    return (
      <div className="syn-fade-up" style={{ textAlign: "center", padding: "40px 20px" }}>
        <svg width="80" height="80" viewBox="0 0 80 80" style={{ marginBottom: 16 }}>
          <circle cx="40" cy="40" r="32" fill="none" stroke={C.bg2} strokeWidth="6" />
          <circle cx="40" cy="40" r="32" fill="none" stroke={pct >= 80 ? C.emerald : pct >= 60 ? C.cyan : C.amber}
            strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 201} 201`}
            transform="rotate(-90 40 40)" style={{ transition: "stroke-dasharray .8s ease" }} />
          <text x="40" y="46" textAnchor="middle" fontSize="20" fill={C.text} fontFamily="'Fraunces', serif" fontWeight="600">{pct}%</text>
        </svg>
        <div style={{ fontFamily: "'Fraunces', serif", fontSize: 26, fontWeight: 600, marginBottom: 4, fontStyle: "italic" }}>
          Sesión completada
        </div>
        <div style={{ fontSize: 14, color: C.textM, marginBottom: 28 }}>{cards.length} cartas · modo {mode === "qbank" ? "QBank" : "Flashcards"}</div>

        <div style={{ display: "flex", justifyContent: "center", gap: 36, marginBottom: 36, flexWrap: "wrap" }}>
          <ScoreStat value={score.correct} label="Correctas" color={C.emerald} />
          <ScoreStat value={score.incorrect} label="A repasar" color={C.rose} />
          <ScoreStat value={cards.length} label="Total" color={C.violet} />
        </div>

        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={onRestart} style={{ background: `linear-gradient(135deg, ${C.violet}, ${C.violetD})`, color: C.white, border: "none", borderRadius: 12, padding: "12px 24px", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif" }}>
            ↻ Repetir
          </button>
          <button onClick={onBack} style={{ ...smallBtn(C), fontSize: 14, padding: "10px 24px" }}>← Cartas</button>
        </div>
      </div>
    );
  }

  const card = cards[idx];

  // QBANK MODE
  if (mode === "qbank") {
    return (
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        {/* Progress */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
          <div style={{ flex: 1, height: 5, background: C.bg1, borderRadius: 3, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${((idx + 1) / cards.length) * 100}%`, background: `linear-gradient(90deg, ${C.pink}, ${C.violet})`, borderRadius: 3, transition: "width .3s" }} />
          </div>
          <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: C.textD }}>
            {idx + 1}/{cards.length}
          </span>
          <span style={{ padding: "3px 10px", borderRadius: 6, background: C.pinkG, color: C.pink, fontSize: 10, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", letterSpacing: 1 }}>QBANK</span>
        </div>

        {qbankLoading || !qbankQuestion ? (
          <div style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 18, padding: "60px 30px", textAlign: "center" }}>
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 16 }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ width: 9, height: 9, borderRadius: "50%", background: C.pink, animation: `syn-pulseDot 1.2s ease infinite ${i * 0.2}s` }} />
              ))}
            </div>
            <div style={{ fontFamily: "'Fraunces', serif", fontStyle: "italic", color: C.textM, fontSize: 16 }}>
              Construyendo viñeta clínica...
            </div>
          </div>
        ) : (
          <div className="syn-fade-up" style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 18, padding: "26px 28px", boxShadow: "0 8px 32px rgba(0,0,0,.3)" }}>
            {/* Vignette */}
            <div style={{ fontSize: 15, lineHeight: 1.75, color: C.text, marginBottom: 18, fontFamily: "'Fraunces', serif" }}>
              {qbankQuestion.vignette}
            </div>
            <div style={{ fontSize: 15, color: C.text, fontWeight: 600, marginBottom: 18, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
              {qbankQuestion.question}
            </div>

            {/* Options */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {qbankQuestion.options.map((opt) => {
                const isSelected = qbankAnswer === opt.letter;
                const showResult = qbankAnswer !== null;
                const isCorrect = opt.correct;
                let borderC = C.border, bg = "transparent", color = C.text;
                if (showResult) {
                  if (isCorrect) { borderC = C.emerald; bg = C.emeraldG; color = C.emerald; }
                  else if (isSelected) { borderC = C.rose; bg = C.roseG; color = C.rose; }
                  else { color = C.textD; }
                } else if (isSelected) {
                  borderC = C.violet; bg = C.violetG;
                }
                return (
                  <button key={opt.letter}
                    onClick={() => !showResult && setQbankAnswer(opt.letter)}
                    disabled={showResult}
                    style={{
                      textAlign: "left", padding: "12px 16px", borderRadius: 10,
                      border: `1.5px solid ${borderC}`, background: bg, color,
                      cursor: showResult ? "default" : "pointer",
                      fontFamily: "'Inter Tight', sans-serif", fontSize: 14,
                      transition: "all .2s", display: "flex", gap: 12, alignItems: "flex-start",
                    }}>
                    <span style={{ fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", fontSize: 13, flexShrink: 0 }}>{opt.letter}.</span>
                    <span style={{ flex: 1 }}>{opt.text}</span>
                    {showResult && isCorrect && <span style={{ color: C.emerald, fontSize: 16 }}>✓</span>}
                    {showResult && isSelected && !isCorrect && <span style={{ color: C.rose, fontSize: 16 }}>✗</span>}
                  </button>
                );
              })}
            </div>

            {/* Rationales (after answer) */}
            {qbankAnswer !== null && (
              <div className="syn-fade-up" style={{ marginTop: 18, paddingTop: 18, borderTop: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 11, color: C.textD, fontFamily: "'JetBrains Mono', monospace", textTransform: "uppercase", letterSpacing: 1.5, fontWeight: 600, marginBottom: 10 }}>
                  Justificaciones
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {qbankQuestion.options.map(opt => (
                    <div key={opt.letter} style={{ fontSize: 12, lineHeight: 1.55, color: opt.correct ? C.emerald : C.textM, paddingLeft: 12, borderLeft: `2px solid ${opt.correct ? C.emerald : C.border}` }}>
                      <strong style={{ fontFamily: "'JetBrains Mono', monospace" }}>{opt.letter}.</strong> {opt.rationale}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Next button */}
        {qbankAnswer !== null && (
          <div className="syn-fade-up" style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button onClick={() => onAnswer(qbankQuestion.options.find(o => o.letter === qbankAnswer)?.correct)}
              style={{ flex: 1, background: `linear-gradient(135deg, ${C.violet}, ${C.violetD})`, color: C.white, border: "none", borderRadius: 12, padding: "14px 0", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif" }}>
              {idx < cards.length - 1 ? "Siguiente pregunta →" : "Ver resultados"}
            </button>
          </div>
        )}

        <button onClick={onBack} style={{ ...smallBtn(C), marginTop: 16, display: "block", marginLeft: "auto", marginRight: "auto" }}>← Volver</button>
      </div>
    );
  }

  // FLASHCARD MODE
  return (
    <div style={{ maxWidth: 640, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
        <div style={{ flex: 1, height: 5, background: C.bg1, borderRadius: 3, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${((idx + 1) / cards.length) * 100}%`, background: `linear-gradient(90deg, ${C.violet}, ${C.cyan})`, borderRadius: 3, transition: "width .3s" }} />
        </div>
        <span style={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace", color: C.textD }}>{idx + 1}/{cards.length}</span>
      </div>

      <div style={{
        background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 20,
        padding: "36px 32px", minHeight: 220,
        display: "flex", flexDirection: "column", justifyContent: "center",
        boxShadow: "0 12px 40px rgba(0,0,0,.4), inset 0 1px 0 rgba(167,139,250,.05)",
      }}>
        <span style={{
          fontFamily: "'JetBrains Mono', monospace", fontSize: 9, fontWeight: 700,
          letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 16,
          color: card?.type === "cloze" ? C.violet : C.emerald,
        }}>
          {card?.type}
        </span>
        <div style={{ fontSize: 18, lineHeight: 1.7, color: C.text, fontFamily: "'Fraunces', serif" }}>
          {flipped ? (
            card?.type === "cloze"
              ? <ClozeHL text={card?.front || ""} />
              : card?.back
          ) : (
            card?.type === "cloze"
              ? <ClozeHidden text={card?.front || ""} />
              : card?.front
          )}
        </div>
        {flipped && card?.type === "cloze" && (
          <div style={{ fontSize: 14, color: C.textM, marginTop: 18, paddingTop: 16, borderTop: `1px solid ${C.border}`, lineHeight: 1.65, fontFamily: "'Inter Tight', sans-serif" }}>
            {card?.back}
          </div>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 22 }}>
        {!flipped ? (
          <button onClick={() => setFlipped(true)}
            style={{
              background: C.bg2, color: C.text, border: `1px solid ${C.border}`,
              borderRadius: 12, padding: "14px 0", fontSize: 15, fontWeight: 600,
              cursor: "pointer", fontFamily: "'Inter Tight', sans-serif", width: "100%",
              transition: "all .2s",
            }}
            onMouseEnter={e => e.currentTarget.style.borderColor = C.violet}
            onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
            Mostrar respuesta <kbd style={kbdStyle}>espacio</kbd>
          </button>
        ) : (
          <>
            <button onClick={() => onAnswer(false)}
              style={{ flex: 1, background: C.roseG, color: C.rose, border: `1px solid rgba(251,113,133,.25)`, borderRadius: 12, padding: "14px 0", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif" }}>
              ✗ A repasar <kbd style={{ ...kbdStyle, background: "rgba(251,113,133,.15)" }}>1</kbd>
            </button>
            <button onClick={() => onAnswer(true)}
              style={{ flex: 1, background: C.emeraldG, color: C.emerald, border: `1px solid rgba(52,211,153,.25)`, borderRadius: 12, padding: "14px 0", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "'Inter Tight', sans-serif" }}>
              ✓ Correcto <kbd style={{ ...kbdStyle, background: "rgba(52,211,153,.15)" }}>2</kbd>
            </button>
          </>
        )}
      </div>

      <button onClick={onBack} style={{ ...smallBtn(C), marginTop: 18, display: "block", marginLeft: "auto", marginRight: "auto" }}>← Volver a cartas</button>
    </div>
  );
}

function ScoreStat({ value, label, color }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 38, fontWeight: 700, color, fontFamily: "'Fraunces', serif", lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 10, color: C.textD, textTransform: "uppercase", letterSpacing: 2, marginTop: 6, fontFamily: "'JetBrains Mono', monospace" }}>{label}</div>
    </div>
  );
}

/* ── History view ── */
function HistoryView({ history, onLoad, onDelete, C }) {
  if (history.length === 0) {
    return (
      <div className="syn-fade-up" style={{ textAlign: "center", padding: "70px 20px" }}>
        <div style={{ fontSize: 44, marginBottom: 18, opacity: .4 }}>❋</div>
        <div style={{ fontFamily: "'Fraunces', serif", fontSize: 18, fontStyle: "italic", color: C.textM }}>
          Sin sesiones aún
        </div>
        <div style={{ fontSize: 13, color: C.textD, marginTop: 8 }}>Tus flashcards generadas se archivarán aquí</div>
      </div>
    );
  }

  // Group by specialty
  const grouped = {};
  history.forEach(h => {
    const s = h.specialty || "General";
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push(h);
  });

  return (
    <div className="syn-fade-up">
      <div style={{ marginBottom: 20, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Pill color={C.violet} bg={C.violetG} label={`${history.length} sesiones`} />
        <Pill color={C.cyan} bg={C.cyanG} label={`${history.reduce((a, h) => a + h.cards.length, 0)} cartas totales`} />
        <Pill color={C.emerald} bg={C.emeraldG} label={`${Object.keys(grouped).length} especialidades`} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {history.map((entry) => (
          <div key={entry.id} style={{ background: C.bg1, border: `1px solid ${C.border}`, borderRadius: 14, padding: "16px 20px", cursor: "pointer", transition: "all .2s" }}
            onClick={() => onLoad(entry)}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.violet; e.currentTarget.style.background = C.bg2; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.bg1; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 14 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 6, color: C.text, fontFamily: "'Fraunces', serif" }}>
                  {entry.inputPreview || "Sin título"}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 10, color: C.textD, fontFamily: "'JetBrains Mono', monospace" }}>
                    {new Date(entry.date).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 8, background: C.violetG, color: C.violet, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{entry.specialty}</span>
                  <span style={{ fontSize: 10, color: C.textD, fontFamily: "'JetBrains Mono', monospace" }}>{entry.cards.length} cartas</span>
                  {entry.modelLabel && <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 8, background: "rgba(150,144,184,.08)", color: C.textM, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{entry.modelLabel}</span>}
                  {entry.mode === "deep" && <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 8, background: C.cyanG, color: C.cyan, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>DEEP</span>}
                  {entry.imageCount > 0 && <span style={{ fontSize: 10, color: C.textD }}>📷 {entry.imageCount}</span>}
                </div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); onDelete(entry.id); }}
                style={{ background: "none", border: "none", color: C.textD, fontSize: 16, cursor: "pointer", padding: 6, lineHeight: 1, borderRadius: 6 }}
                onMouseEnter={(e) => { e.currentTarget.style.color = C.rose; e.currentTarget.style.background = C.roseG; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = C.textD; e.currentTarget.style.background = "none"; }}>×</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Style helpers ── */
const smallBtn = (C) => ({
  background: "transparent", color: C.textM, border: `1px solid ${C.border}`,
  borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 500,
  cursor: "pointer", fontFamily: "'Inter Tight', sans-serif",
  transition: "all .15s",
});
const ghostBtn = (C) => ({
  background: "transparent", color: C.textM, border: `1px solid ${C.border}`,
  borderRadius: 12, padding: "12px 20px", fontSize: 13, fontWeight: 500,
  fontFamily: "'Inter Tight', sans-serif", cursor: "pointer",
  display: "flex", alignItems: "center", gap: 6,
  transition: "all .15s",
});
const editTextarea = (C) => ({
  width: "100%", minHeight: 60, background: C.bg, border: `1px solid ${C.border}`,
  borderRadius: 8, padding: "10px 12px", color: C.text, fontSize: 13,
  fontFamily: "'Inter Tight', sans-serif", resize: "vertical", outline: "none",
  boxSizing: "border-box", lineHeight: 1.55,
});
const kbdStyle = {
  fontFamily: "'JetBrains Mono', monospace", fontSize: 10,
  padding: "2px 6px", borderRadius: 4, background: "rgba(255,255,255,.12)",
  border: "1px solid rgba(255,255,255,.15)", marginLeft: 6,
  fontWeight: 600,
};
