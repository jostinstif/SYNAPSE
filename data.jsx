/* global React */
const { useState, useRef, useEffect, useMemo, useCallback } = React;

/* ── Mock data: realistic medical flashcards for the prototype ── */
window.MOCK_CARDS = [
  {
    type: "cloze",
    front: "En IC con FEVI reducida (<40%), los {{c1::IECA/ARA II}} reducen mortalidad ~20-25% y los {{c2::betabloqueadores}} (carvedilol, bisoprolol, metoprolol succinato) reducen mortalidad ~35%.",
    back: "Bloqueo del eje RAAS (IECA) reduce precarga, poscarga y remodelado adverso. Betabloqueadores reducen consumo miocárdico de O₂, arritmias ventriculares y revierten remodelado por catecolaminas. Combinar siempre que sea posible.",
    tags: ["Cardiología", "Tipo::Tratamiento", "Prioridad::Alta"]
  },
  {
    type: "basic",
    front: "Mujer 58a, disnea progresiva, ortopnea, IY +. Eco: FEVI 28%. ¿Cuál es el siguiente paso terapéutico de mayor impacto en mortalidad?",
    back: "Iniciar IECA (o ARA II si intolerante) + betabloqueador + ARM (espironolactona) — la 'triple terapia'. Considerar SGLT2i (dapagliflozina/empagliflozina) que ya forma parte del cuádruple pilar GDMT con NNT de ~22 a 18 meses.",
    tags: ["Cardiología", "Tipo::Tratamiento", "Prioridad::Alta"]
  },
  {
    type: "cloze",
    front: "El {{c1::sacubitrilo/valsartán}} (ARNI) sustituye al IECA cuando persisten síntomas — reduce mortalidad CV {{c2::20%}} adicional (estudio PARADIGM-HF).",
    back: "El sacubitrilo inhibe la neprilisina, aumentando péptidos natriuréticos (ANP, BNP) que producen vasodilatación y natriuresis. Lavado de 36h al cambiar desde IECA por riesgo de angioedema.",
    tags: ["Cardiología", "Tipo::Fármaco", "Prioridad::Alta"]
  },
  {
    type: "basic",
    front: "¿Criterios de Framingham para IC: cuántos mayores y/o menores se requieren para diagnóstico?",
    back: "≥2 criterios mayores, O 1 mayor + 2 menores. MAYORES: DPN, ingurgitación yugular, estertores, cardiomegalia, EAP, galope S3, PVC>16, reflujo hepatoyugular. MENORES: edema MMII, tos nocturna, disnea de esfuerzo, hepatomegalia, derrame pleural, FC>120, ↓capacidad vital ⅓.",
    tags: ["Cardiología", "Tipo::Diagnóstico", "Prioridad::Alta"]
  },
  {
    type: "cloze",
    front: "El {{c1::BNP/NT-proBNP}} se eleva por estiramiento miocárdico. Punto de corte para descartar IC aguda: BNP {{c2::<100}} pg/mL, NT-proBNP {{c3::<300}} pg/mL.",
    back: "Producido por miocitos ventriculares ante estrés de pared. Falsos positivos: ERC, edad avanzada, FA, sepsis. Falsos negativos: obesidad. Útil más para descartar (alto VPN) que confirmar.",
    tags: ["Cardiología", "Tipo::Valores lab", "Prioridad::Alta"]
  },
];

window.MOCK_HISTORY = [
  { id: 1730000000001, date: new Date(Date.now() - 1000*60*30).toISOString(), specialty: "Cardiología", focuses: ["treatment","doses"], mode: "deep", model: "opus", modelLabel: "Opus 4.6", inputPreview: "Insuficiencia cardíaca crónica con FEVI reducida — tratamiento GDMT y pilares del cuádruple terapia...", cards: window.MOCK_CARDS, imageCount: 0 },
  { id: 1730000000002, date: new Date(Date.now() - 1000*60*60*3).toISOString(), specialty: "Neumología", focuses: ["diagnosis"], mode: "quick", model: "sonnet", modelLabel: "Sonnet 4.6", inputPreview: "EPOC: clasificación GOLD, exacerbaciones, manejo escalonado...", cards: window.MOCK_CARDS.slice(0,4), imageCount: 0 },
  { id: 1730000000003, date: new Date(Date.now() - 1000*60*60*24).toISOString(), specialty: "Nefrología", focuses: ["pathophys","values"], mode: "deep", model: "opus", modelLabel: "Opus 4.6", inputPreview: "Acidosis tubular renal tipo 1, 2 y 4 — diferencias y tratamiento...", cards: window.MOCK_CARDS.slice(0,3), imageCount: 1 },
  { id: 1730000000004, date: new Date(Date.now() - 1000*60*60*24*2).toISOString(), specialty: "Cardiología", focuses: ["diagnosis"], mode: "quick", model: "sonnet", modelLabel: "Sonnet 4.6", inputPreview: "SCASEST vs SCACEST — algoritmo diagnóstico, biomarcadores, tiempos...", cards: window.MOCK_CARDS.slice(0,5), imageCount: 0 },
  { id: 1730000000005, date: new Date(Date.now() - 1000*60*60*24*5).toISOString(), specialty: "Endocrinología", focuses: ["treatment"], mode: "deep", model: "sonnet", modelLabel: "Sonnet 4.6", inputPreview: "Diabetes tipo 2: GLP-1 vs SGLT2i vs insulina basal...", cards: window.MOCK_CARDS.slice(0,4), imageCount: 0 },
  { id: 1730000000006, date: new Date(Date.now() - 1000*60*60*24*8).toISOString(), specialty: "Infectología", focuses: ["treatment","doses"], mode: "deep", model: "opus", modelLabel: "Opus 4.6", inputPreview: "Endocarditis infecciosa: criterios de Duke modificados, abordaje empírico y dirigido...", cards: window.MOCK_CARDS.slice(0,5), imageCount: 2 },
];

window.SPECIALTIES = [
  "General", "Cardiología", "Neumología", "Gastroenterología", "Nefrología",
  "Endocrinología", "Neurología", "Psiquiatría", "Infectología", "Hematología",
  "Reumatología", "Dermatología", "Oftalmología", "Ginecología", "Pediatría",
  "Cirugía", "Traumatología", "Urología", "Oncología", "Medicina Interna",
  "Urgencias", "Farmacología",
];

window.FOCUS_OPTIONS = [
  { key: "diagnosis", label: "Diagnóstico", icon: "◇" },
  { key: "treatment", label: "Tratamiento", icon: "✛" },
  { key: "doses", label: "Dosis", icon: "⚖" },
  { key: "pathophys", label: "Fisiopatología", icon: "✦" },
  { key: "differential", label: "Diferenciales", icon: "⇆" },
  { key: "criteria", label: "Criterios dx", icon: "▤" },
  { key: "values", label: "Valores lab", icon: "▦" },
  { key: "highyield", label: "Alto rendim.", icon: "★" },
];

window.MODELS = {
  sonnet: {
    id: "claude-sonnet-4-5-20250929",
    label: "Sonnet 4.6",
    desc: "Velocidad/calidad óptima",
    estTime: { quick: "~10s", deep: "~25s" },
    color: "#22d3ee",
    badge: "DEFAULT",
  },
  opus: {
    id: "claude-opus-4-5",
    label: "Opus 4.6",
    desc: "Razonamiento clínico máximo",
    estTime: { quick: "~18s", deep: "~45s" },
    color: "#b794ff",
    badge: "MAX",
  },
};

/* ── ClozeHL & ClozeHidden ── */
window.ClozeHL = function ClozeHL({ text }) {
  const parts = String(text || "").split(/(\{\{c\d+::.*?\}\})/g);
  return React.createElement(React.Fragment, null, parts.map((p, i) => {
    const m = p.match(/\{\{c\d+::(.*?)\}\}/);
    return m
      ? <span key={i} className="cloze-hl">{m[1]}</span>
      : <span key={i}>{p}</span>;
  }));
};

window.ClozeHidden = function ClozeHidden({ text }) {
  const parts = String(text || "").split(/(\{\{c\d+::.*?\}\})/g);
  return React.createElement(React.Fragment, null, parts.map((p, i) => {
    const m = p.match(/\{\{c\d+::(.*?)\}\}/);
    return m
      ? <span key={i} className="cloze-hidden">{"█".repeat(Math.min(m[1].length, 12))}</span>
      : <span key={i}>{p}</span>;
  }));
};

/* ── Tilt wrapper: subtle 3D parallax on hover ── */
window.TiltCard = function TiltCard({ children, intensity = 8, className = "", style = {}, ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (0.5 - py) * intensity;
    const ry = (px - 0.5) * intensity;
    el.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
  };
  const onLeave = () => {
    const el = ref.current; if (!el) return;
    el.style.transform = "perspective(1000px) rotateX(0) rotateY(0)";
  };
  return (
    <div className={`tilt-wrapper ${className}`} style={style} onMouseMove={onMove} onMouseLeave={onLeave} {...rest}>
      <div ref={ref} className="tilt-card" style={{ position: "relative" }}>
        {children}
      </div>
    </div>
  );
};

/* ── Pretty date helper ── */
window.relTime = function (iso) {
  const d = new Date(iso); const now = Date.now();
  const diff = now - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h}h`;
  const days = Math.floor(h / 24);
  if (days < 7) return `hace ${days}d`;
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
};
