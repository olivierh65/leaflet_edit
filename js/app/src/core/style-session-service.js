import { getTraceBaseStyle } from "./trace-style.js";
import { refreshTraceStyle } from "./trace-state.js";

const STYLE_PATH_KEYS = [
  "stroke",
  "color",
  "weight",
  "opacity",
  "lineCap",
  "lineJoin",
  "dashArray",
  "dashOffset",
  "fill",
  "fillColor",
  "fillOpacity",
  "fillRule",
];

function cloneJson(value, fallback) {
  try {
    return JSON.parse(JSON.stringify(value));
  }
  catch (err) {
    return fallback;
  }
}

function extractPathStyle(layer) {
  let out = null;
  try {
    const options = (layer && layer.options) || {};
    STYLE_PATH_KEYS.forEach((key) => {
      if (typeof options[key] !== "undefined" && options[key] !== null) {
        out = out || {};
        out[key] = options[key];
      }
    });
  }
  catch (err) {}
  return out;
}

/**
 * Interactive style session (leaflet-styleeditor): snapshot/restore,
 * live style capture on 'styleeditor:changed', confirm bar lifecycle.
 */
export function createStyleSessionService({
  context,
  traceStore,
  adapters,
  toolService,
  events,
}) {
  const state = { layer: null, snapshot: null };

  function legacyState() {
    return context.editState();
  }

  function syncLegacy() {
    try {
      const le = legacyState();
      le.styleLayer = state.layer;
      le.styleSnapshot = state.snapshot;
    }
    catch (err) {}
  }

  function resolveLayer(event) {
    try {
      const registry = context.traces();
      const lid = event && event._leaflet_id;
      if (lid) {
        const found = Object.values(registry).find((layer) => {
          try {
            return layer && adapters.styleEditor.stamp(layer) === lid;
          }
          catch (err2) {
            return false;
          }
        });
        if (found) {
          return found;
        }
      }
    }
    catch (err) {}
    try {
      const launched = legacyState().styleLayer;
      if (launched) {
        return launched;
      }
    }
    catch (err3) {}
    if (state.layer) {
      return state.layer;
    }
    return null;
  }

  function handleChanged(event) {
    const layer = resolveLayer(event);
    if (!layer) {
      return;
    }
    const style = extractPathStyle(layer);
    if (!style) {
      return;
    }
    layer.defaultOptions = layer.defaultOptions || {};
    layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, style);
    try {
      layer.orig_style = Object.assign({}, layer.orig_style || {}, style);
    }
    catch (err) {}
    layer.leafletEditUpd = true;
    events.emit("trace:style-changed", { layer: layer });
  }

  function ensureEditor() {
    if (!adapters.styleEditor.available()) {
      adapters.notifications.error(
        "Style interactif",
        "Librairie StyleEditor non chargée."
      );
      return null;
    }
    const ctl = adapters.styleEditor.ensure(handleChanged);
    if (!ctl) {
      adapters.notifications.error("Style interactif", "Librairie StyleEditor non chargée.");
    }
    return ctl;
  }

  function isActive() {
    return adapters.styleEditor.isEnabled();
  }

  function showStyleConfirmBar() {
    adapters.confirmBar.show({
      validateTitle: "Valider le style",
      onValidate: () => finish(true),
      cancelTitle: "Annuler le style",
      onCancel: () => finish(false),
    });
  }

  function open(layer) {
    if (!layer) {
      adapters.notifications.warning(
        "Style interactif",
        "Touchez d'abord une trace sur la carte."
      );
      return false;
    }
    if (adapters.geoman.isBusy(traceStore.list())) {
      adapters.notifications.warning(
        "Style interactif",
        "Terminez d'abord l'édition géométrique en cours."
      );
      return false;
    }
    const ctl = ensureEditor();
    if (!ctl) {
      return false;
    }

    let snapshot = null;
    try {
      snapshot = {
        style: cloneJson((layer.defaultOptions && layer.defaultOptions.style) || {}, {}),
        orig: layer.orig_style ? cloneJson(layer.orig_style, null) : null,
        hasOrig: !!layer.orig_style,
        options: extractPathStyle(layer) || {},
        updated: !!layer.leafletEditUpd,
      };
    }
    catch (errSnap) {
      snapshot = null;
    }
    state.layer = layer;
    state.snapshot = snapshot;
    syncLegacy();

    try {
      const baseStyle = getTraceBaseStyle(layer);
      if (baseStyle && typeof baseStyle === "object") {
        const cleanStyle = {};
        Object.keys(baseStyle).forEach((key) => {
          if (baseStyle[key] !== undefined && baseStyle[key] !== null) {
            cleanStyle[key] = baseStyle[key];
          }
        });
        if (!("dashArray" in cleanStyle)) {
          cleanStyle.dashArray = null;
        }
        layer.setStyle(cleanStyle);
      }
    }
    catch (errBase) {}

    if (!adapters.styleEditor.enable(layer)) {
      state.layer = null;
      state.snapshot = null;
      syncLegacy();
      adapters.notifications.error(
        "Style interactif",
        "Ouverture impossible sur cette trace."
      );
      return false;
    }
    showStyleConfirmBar();
    adapters.notifications.info(
      "Style interactif",
      "Modifiez le style dans le panneau, puis Validez (rond vert) ou Annulez (croix rouge) en bas de carte."
    );
    events.emit("trace:style-started", { layer: layer });
    return true;
  }

  function finish(commit) {
    let le = null;
    try {
      le = legacyState();
    }
    catch (err) {}
    const layer = state.layer || (le && le.styleLayer) || null;
    const snapshot = state.snapshot || (le && le.styleSnapshot) || null;

    if (commit === false && layer && snapshot) {
      try {
        layer.defaultOptions = layer.defaultOptions || {};
        layer.defaultOptions.style = cloneJson(snapshot.style || {}, {});
        if (snapshot.hasOrig) {
          layer.orig_style = cloneJson(snapshot.orig, {});
        }
        else {
          layer.orig_style = undefined;
          try {
            delete layer.orig_style;
          }
          catch (errDel) {}
        }
        layer.setStyle(cloneJson(snapshot.options || {}, {}));
        layer.leafletEditUpd = !!snapshot.updated;
        refreshTraceStyle(layer);
      }
      catch (errRevert) {}
      adapters.notifications.info("Style interactif", "Modifications de style annulées.");
    }
    else if (commit !== false) {
      try {
        if (layer) {
          toolService.refreshArrows(layer);
        }
      }
      catch (errArrows) {}
      adapters.notifications.info(
        "Style interactif",
        "Style validé — pensez à Save pour persister."
      );
    }

    adapters.styleEditor.disable();
    state.layer = null;
    state.snapshot = null;
    try {
      const current = legacyState();
      current.styleLayer = null;
      current.styleSnapshot = null;
    }
    catch (errState) {}
    adapters.confirmBar.hide();
    events.emit("trace:style-finished", { layer: layer, commit: commit !== false });
    return true;
  }

  return {
    ensureEditor,
    isActive,
    open,
    finish,
    showStyleConfirmBar,
  };
}
