import { getTraceBaseStyle } from "../trace-style.js";

// Fallbacks kept in sync with LeafletEditFormatter::defaultSettings()
// (used when the display predates these settings or values are invalid).
export const ARROWHEADS_FALLBACK = {
  yawn: 50,
  size: "30px",
  frequency: "endonly",
  fill: true,
  contrast: true,
};

// Parse une couleur CSS (hex #rgb/#rrggbb, rgb()/rgba(), noms courants)
// en {r, g, b} (0-255). Retourne null si illisible.
export function parseCssColor(input) {
  if (input === undefined || input === null) {
    return null;
  }
  let s = String(input).trim().toLowerCase();
  if (!s) {
    return null;
  }
  const named = {
    black: "#000000", white: "#ffffff", red: "#ff0000", lime: "#00ff00",
    blue: "#0000ff", yellow: "#ffff00", cyan: "#00ffff", aqua: "#00ffff",
    magenta: "#ff00ff", fuchsia: "#ff00ff", gray: "#808080", grey: "#808080",
    green: "#008000", maroon: "#800000", navy: "#000080", olive: "#808000",
    purple: "#800080", silver: "#c0c0c0", teal: "#008080", orange: "#ffa500",
  };
  if (named[s]) {
    s = named[s];
  }
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3) {
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    return {
      r: parseInt(h.substr(0, 2), 16),
      g: parseInt(h.substr(2, 2), 16),
      b: parseInt(h.substr(4, 2), 16),
    };
  }
  m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(s);
  if (m) {
    return { r: Math.min(255, +m[1]), g: Math.min(255, +m[2]), b: Math.min(255, +m[3]) };
  }
  return null;
}

// Couleur contrastée automatique (flèches de sens) : teinte
// complémentaire de la couleur de l'entité (lisible sur la trace
// elle-même) ; repli noir/blanc par luminance pour les gris.
export function contrastColor(input) {
  try {
    const rgb = parseCssColor(input);
    if (!rgb) {
      return "#000000";
    }
    const mx = Math.max(rgb.r, rgb.g, rgb.b) / 255;
    const mn = Math.min(rgb.r, rgb.g, rgb.b) / 255;
    if (mx - mn < 0.12) {
      const lum = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
      return lum > 140 ? "#000000" : "#ffffff";
    }
    const hx = (v) => {
      const s = Math.round(Math.max(0, Math.min(255, v))).toString(16);
      return s.length < 2 ? "0" + s : s;
    };
    return "#" + hx(255 - rgb.r) + hx(255 - rgb.g) + hx(255 - rgb.b);
  }
  catch (err) {
    return "#000000";
  }
}

/**
 * leaflet-arrowheads boundary. Reads Arrowheads settings configured on
 * the content type (formatter "Arrowheads Settings"), with safe fallbacks.
 */
export function createArrowheadsAdapter({ settings }) {
  const config = settings || {};

  function pluginLoaded() {
    try {
      const L = typeof window !== "undefined" ? window.L : undefined;
      return !!(
        L &&
        L.Polyline &&
        L.Polyline.prototype &&
        typeof L.Polyline.prototype.arrowheads === "function"
      );
    }
    catch (err) {
      return false;
    }
  }

  function defaults() {
    const out = {
      yawn: ARROWHEADS_FALLBACK.yawn,
      size: ARROWHEADS_FALLBACK.size,
      frequency: ARROWHEADS_FALLBACK.frequency,
      fill: ARROWHEADS_FALLBACK.fill,
      contrast: ARROWHEADS_FALLBACK.contrast,
    };
    try {
      const cfg = config.arrowheads;
      if (!cfg) {
        return out;
      }
      const yawn = parseInt(cfg.yawn, 10);
      if (!isNaN(yawn)) {
        out.yawn = Math.min(120, Math.max(10, yawn));
      }
      const size = (cfg.size || "").toString().trim();
      if (size !== "") {
        out.size = size;
      }
      out.fill = !!cfg.fill;
      // Absent des vieux displays : contraste actif (comportement effectif).
      out.contrast = !(cfg.contrast === false || cfg.contrast === 0 || cfg.contrast === "0");
      const mode = (cfg.frequency_mode || "endonly").toString();
      const value = (cfg.frequency_value || "").toString().trim();
      if (mode === "allvertices" || mode === "endonly") {
        out.frequency = mode;
      }
      else if (mode === "count") {
        const n = parseInt(value, 10);
        out.frequency = !isNaN(n) && n > 0 ? n : ARROWHEADS_FALLBACK.frequency;
      }
      else if (mode === "distance") {
        out.frequency = /^\d+(\.\d+)?(m|px)$/.test(value)
          ? value
          : ARROWHEADS_FALLBACK.frequency;
      }
    }
    catch (err) {}
    return out;
  }

  function clear(layer) {
    try {
      if (layer && typeof layer.deleteArrowheads === "function") {
        layer.deleteArrowheads();
      }
    }
    catch (err) {}
  }

  // (Dé)applique les flèches à UNE trace. Idempotent : les anciennes
  // flèches sont retirées avant reconstruction. Sans effet si le plugin
  // est absent, la couche hors carte ou non linéaire (points).
  function refresh(layer, enabled) {
    try {
      if (!layer || typeof layer.arrowheads !== "function" || typeof layer.deleteArrowheads !== "function") {
        return;
      }
      try {
        layer.deleteArrowheads();
      }
      catch (e) {}
      if (!enabled || !layer._map) {
        return;
      }
      const arrowOpts = defaults();
      // Flèches en couleur contrastée (vs couleur RÉELLE de l'entité, pas
      // la surbrillance) pour rester visibles sur la trace elle-même.
      // Désactivable par la checkbox "Contrasting arrows" des réglages.
      if (arrowOpts.contrast) {
        try {
          const baseSt = getTraceBaseStyle(layer);
          const baseColor = (baseSt && baseSt.color) || (layer.options && layer.options.color) || "#3388ff";
          const contrast = contrastColor(baseColor);
          arrowOpts.color = contrast;
          arrowOpts.fillColor = contrast;
        }
        catch (eColor) {}
      }
      layer.arrowheads(arrowOpts);
      // arrowheads() ne fait que mémoriser les options : force le rendu
      // immédiat (sinon visible seulement au prochain zoom/recentrage).
      if (typeof layer._reset === "function") {
        layer._reset();
      }
    }
    catch (err) {}
  }

  return { pluginLoaded, defaults, clear, refresh };
}
