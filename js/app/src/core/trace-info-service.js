import { escapeHtml } from "./html.js";
import { getTraceBaseStyle } from "./trace-style.js";
import { infoRow, dashOption, toHexColor, attrsTableHtml } from "./trace-info.js";

/**
 * Trace info dialog: show details and allow style edit with immediate persist.
 */
export function createTraceInfoService({ context, traceStore, adapters, toolService, saveService, events }) {
  function showTraceInfo(layer) {
    if (!layer) {
      adapters.notifications.warning("Infos", "Touchez d'abord une trace sur la carte.");
      return false;
    }

    const info = buildTraceInfo(layer);
    const st = getTraceBaseStyle(layer);
    const curColor = st.color || "#3388ff";
    const curWeight = st.weight != null ? st.weight : 3;
    const curDash = st.dashArray || "";

    const curAttrs = {};
    try {
      const curProps = (layer.feature && layer.feature.properties) || {};
      Object.keys(curProps).forEach((k) => {
        if (k.charAt(0) !== "_") {
          curAttrs[k] = curProps[k];
        }
      });
    }
    catch (err) {}

    const contentHtml =
      '<div class="leaflet-edit-info">' +
      '<table class="leaflet-edit-info-table">' +
      infoRow("ID", info.id) +
      infoRow("Type", info.type) +
      infoRow("Points", info.nbPoints) +
      infoRow("Longueur", info.length) +
      infoRow("État", info.state) +
      infoRow("Fichier", info.filename) +
      "</table>" +
      '<div class="leaflet-edit-info-group"><label><b>Attributs</b></label>' +
      attrsTableHtml(curAttrs) + "</div>" +
      '<div class="leaflet-edit-info-group"><label><b>Couleur</b></label>' +
      '<input type="color" class="leaflet-edit-style-color" value="' + escapeHtml(toHexColor(curColor)) + '"></div>' +
      '<div class="leaflet-edit-info-group"><label><b>Largeur (px)</b></label>' +
      '<input type="number" class="leaflet-edit-style-weight" min="1" max="20" step="1" value="' + escapeHtml(String(curWeight)) + '"></div>' +
      '<div class="leaflet-edit-info-group"><label><b>Pointillés</b></label>' +
      '<select class="leaflet-edit-style-dash">' +
      dashOption("", curDash, "Continu") +
      dashOption("10 10", curDash, "Pointillés larges") +
      dashOption("4 6", curDash, "Pointillés") +
      dashOption("1 6", curDash, "Pointillés fins") +
      dashOption("15,10,1,10", curDash, "Mixte") +
      "</select></div>" +
      "</div>";

    function applyStyle() {
      const colorEl = document.querySelector(".leaflet-edit-style-color");
      const weightEl = document.querySelector(".leaflet-edit-style-weight");
      const dashEl = document.querySelector(".leaflet-edit-style-dash");
      if (!colorEl || !weightEl || !dashEl) return;
      const newStyle = {
        color: colorEl.value,
        weight: parseInt(weightEl.value, 10) || 3,
        dashArray: dashEl.value || null,
      };
      try {
        layer.setStyle(newStyle);
        layer.defaultOptions = layer.defaultOptions || {};
        layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, newStyle);
        layer.orig_style = undefined;
        try { delete layer.orig_style; } catch {}
      } catch (err) {}
      saveService.updateTrace(info.id, null, layer.defaultOptions.style);
    }

    // Emit DOM event to open the Vue modal
    document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
      detail: {
        id: "trace-info",
        title: "Trace : " + info.title,
        content: contentHtml,
        confirmTitle: "Appliquer",
        cancelTitle: "Fermer",
        onConfirm: applyStyle,
        onCancel: () => {},
      }
    }));

    events.emit("trace:info-opened", { layer: layer });
    return true;
  }

  function buildTraceInfo(layer) {
    let title = "Trace";
    let filename = "";
    let tid = null;
    try {
      const le = layer.defaultOptions && layer.defaultOptions.leafletEdit;
      if (le) {
        if (le.description) {
          title = le.description;
        }
        else if (le.filename) {
          title = le.filename;
        }
        filename = le.filename || "";
        tid = le.tid || null;
      }
    }
    catch (err) {}
    let geojson = null;
    try {
      geojson = layer.toGeoJSON();
    }
    catch (err) {}
    const geomType = (geojson && geojson.geometry && geojson.geometry.type) || "?";
    const coords = (geojson && geojson.geometry && geojson.geometry.coordinates) || [];
    const nbPoints = countCoords(coords);
    const length = computeTraceLength(layer, coords, geomType);
    let state = "Origine";
    try {
      if (isEditing(layer)) {
        state = "En édition";
      }
      else if (layer.leafletEditSel) {
        state = "Sélectionnée";
      }
      if (layer.leafletEditUpd) {
        state += state === "Origine" ? "Modifiée" : " + modifiée";
      }
    }
    catch (err) {}
    return {
      id: tid != null ? tid : "—",
      title,
      type: geomType,
      nbPoints,
      length,
      state,
      filename: filename || "—",
    };
  }

  function countCoords(coords) {
    if (!coords || !coords.length) {
      return 0;
    }
    if (typeof coords[0] === "number") {
      return 1;
    }
    let n = 0;
    coords.forEach((c) => { n += countCoords(c); });
    return n;
  }

  function computeTraceLength(layer, coords, geomType) {
    let lines = [];
    if (geomType === "LineString") {
      lines = [coords];
    }
    else if (geomType === "MultiLineString") {
      lines = coords;
    }
    else {
      return "—";
    }
    // Use turf if available
    let totalKm = 0;
    try {
      if (adapters.turf && typeof adapters.turf.length === "function") {
        lines.forEach((line) => {
          const geojson = { type: "LineString", coordinates: line };
          totalKm += adapters.turf.length(geojson, { units: "kilometers" });
        });
      }
    }
    catch (err) {}
    if (totalKm > 0) {
      return (totalKm < 1 ? (totalKm * 1000).toFixed(0) + " m" : totalKm.toFixed(2) + " km");
    }
    return "—";
  }

  function isEditing(layer) {
    try {
      const le = context.editState();
      return !!(le && le.styleLayer === layer);
    }
    catch (err) {
      return false;
    }
  }

  return { showTraceInfo };
}