# Handoff: Synapse — Liquid Glass redesign

## Overview
Synapse es un generador de flashcards médicas con IA (Quick / Deep modes), QBank de viñetas clínicas, práctica con SRS y archivo histórico. Este handoff cubre el rediseño visual completo en estilo **Liquid Glass / futurista neuronal**.

## About the Design Files
Los archivos en este bundle son **referencias de diseño creadas en HTML/JSX vanilla** — prototipos que muestran el look-and-feel y comportamiento esperado, **no código de producción para copiar directamente**. La tarea es **recrear estos diseños en el entorno del codebase real** (React + tu librería de UI, Tailwind, CSS Modules, etc.) usando los patrones ya establecidos. Si aún no hay codebase, elegir el framework apropiado e implementar los diseños ahí.

El prototipo usa React 18 vía CDN + Babel standalone para iteración rápida — **NO usar esa configuración en producción**. Migrar a Vite/Next + bundler real.

## Fidelity
**High-fidelity (hifi)** — colores exactos, tipografía final, spacing, interacciones definidas, estados hover/active/loading completos. El developer debe recrearlo pixel-perfect adaptándolo a las librerías del codebase.

## Screens / Views

### 1. Generate (vista principal)
**Propósito**: el usuario pega material médico (texto + imágenes) → IA genera 4-8 flashcards → revisa, edita, exporta a Anki o practica.

**Layout**: contenedor centrado max-width 1040px, padding 24px. De arriba a abajo:
1. Header (logo Synapse + ráfaga de luz)
2. Nav tabs (Forjar / Practicar / Archivo) — glass pill
3. Chips de Especialidad (16 opciones)
4. Grid 1fr/1fr: Modo (Quick/Deep segmented) + Modelo (Sonnet/Opus cards)
5. Chips de Enfoque (multi-select)
6. Textarea (drop zone + paste de imágenes)
7. Image previews (si hay)
8. Botones: Forjar (primario violeta) / +Imagen / Limpiar
9. Streaming indicator (3 dots animados + serif italic)
10. Cards generadas con tilt 3D + selección + edit inline
11. Action bar: Exportar Anki / Flashcards / QBank

### 2. Practice
**Modo Flash**: flip card 3D vertical, frente con cloze oculto, reverso con explicación. Confidence buttons 1-5 con SRS hints (1=10min, 5=3sem). Atajos numéricos.
**Modo QBank**: viñeta clínica + 5 opciones. Reveal con highlight verde/rojo + rationale.

### 3. History
Stats strip (4 cards: sesiones, cartas totales, top especialidad, racha).
Search + filtros (especialidad, modelo).
Lista de entries con barra lateral de color por modelo.

### 4. Cmd-K Palette
Overlay glass strong centrado, search input, secciones Navegación/Modo/Modelo/Especialidad.

## Interactions & Behavior

- **Cmd/Ctrl+K** abre palette
- **Cmd/Ctrl+Enter** genera (en Generate view)
- **Espacio/Enter** flip card (Practice)
- **1-5** confidence rating (Practice flipped)
- **Drag & drop imágenes** sobre textarea
- **Paste imagen** desde clipboard
- **Streaming**: cards aparecen una a una con delay 480ms simulado (en producción: SSE real desde la API de Anthropic)
- **Tilt 3D**: cards rotan ±8deg siguiendo cursor
- **Specular highlight**: gradient diagonal sutil en superficies glass strong
- **Neural background**: nodos + conexiones canvas que pulsan más intenso durante generate (intensity prop pasa de 1 → 1.8)

## State Management

State principal en `App` (app.jsx):
- `view` — "generate" | "practice" | "history"
- `input`, `images`, `specialty`, `focuses[]`, `mode`, `selectedModel`
- `cards[]`, `selected:Set`
- `loading`, `streaming`, `editingIdx`, `editDraft`
- `history[]` (persistir en localStorage en producción)
- `practiceCards[]`, `practiceIdx`, `practiceFlipped`, `practiceScore`
- `kbarOpen`

**Migrar a**: Zustand o Context+Reducer en producción. Persistir history + cards activas en localStorage. Streaming real con `window.claude.complete` o tu backend → SSE.

## Design Tokens (styles.css)

### Colores
- `--bg`: `#050416` (negro neural)
- `--violet-core`: `#8b5cf6`, `--violet`: `#a78bfa`
- `--cyan-core`: `#22d3ee`, `--cyan`: `#67e8f9`
- `--pink`: `#f9a8d4`, `--rose`: `#fb7185`
- `--emerald`: `#6ee7b7`, `--amber`: `#fcd34d`
- `--text`: `#f0e9ff`, `--text-m`: `#c4b8e0`, `--text-d`: `#8a7fb0`, `--text-dd`: `#5a527a`
- `--glass-bg`: `rgba(20,16,48,0.42)` (balanced)
- `--glass-border`: `rgba(167,139,250,0.18)`

### Spacing
4 / 8 / 12 / 16 / 22 / 28 / 36 / 48 / 56

### Typography
- UI: **Inter** 300-700
- Acentos emocionales: **Instrument Serif** italic (titulares, "Sinapsis activándose...")
- Mono/metadata: **JetBrains Mono** 400-700

### Radii
6 / 8 / 11 / 12 / 14 / 18 / 22 / pill (999)

### Shadows / Effects
- `--spec-edge`: `inset 0 1px 0 rgba(255,255,255,0.06), 0 2px 8px rgba(0,0,0,0.3)`
- Glow violet: `0 0 18px rgba(139,92,246,0.3), 0 0 36px rgba(139,92,246,0.15)`
- Glass blur: 12px (subtle) / 18px (balanced) / 26px (max)

## Assets
- **Sin assets externos** — todo en CSS + SVG inline
- Logo Synapse: SVG inline en `components-shell.jsx` (radial gradient + 6 dendritas)
- Neural background: canvas 2D animado (`neural-background.jsx`)

## Files
- `Synapse.html` — entry point, carga scripts en orden
- `styles.css` — tokens + utilities + glass classes
- `app.jsx` — root component + state + tweaks
- `app-generate.jsx` — vista Generate
- `components-shell.jsx` — Header, NavTabs, Label
- `components-card.jsx` — CardItem con tilt, edit inline, regenerate
- `components-practice.jsx` — flip card + confidence + qbank
- `components-history-kbar.jsx` — history search/filters + Cmd-K
- `neural-background.jsx` — canvas neural animado
- `data.jsx` — mocks + helpers (ClozeHL, TiltCard, MODELS, SPECIALTIES)
- `tweaks-panel.jsx` — panel de ajustes (puede omitirse en producción)

## Backend / API
El prototipo simula streaming. En producción, conectar a Anthropic API:
- `claude-sonnet-4-5` para Quick
- `claude-opus-4-5` para Deep
- Vision API para imágenes pegadas
- Prompt en español, output JSON con `{type, front, back, tags}` por carta
- SRS: usar SM-2 simplificado, persistir intervalos por card ID

## Notas de migración
1. Reemplazar `window.MOCK_*` con fetch real
2. Migrar `useTweaks` a settings persistentes (no host-protocol)
3. Implementar undo/redo en edit (actualmente solo save/cancel)
4. Mobile: el grid 1fr/1fr de Modo/Modelo se rompe <640px → hacer responsive
5. Accesibilidad: agregar `aria-label` a iconos, focus-visible rings, prefers-reduced-motion para canvas
