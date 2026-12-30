import { escapeHtml } from "./html.js";
import { getTraceBaseStyle } from "./trace-style.js";
import { refreshTraceStyle } from "./trace-state.js";
import { selectFeature } from "./trace-state.js";
import { infoRow, dashOption, toHexColor, attrsTableHtml } from "./trace-info.js";

/**
 * File detail dialog: one group per source file, with per-trace name
 * and style edits persisted via updateTrace.
 */
export function createFileDetailService({ context, traceStore, adapters, toolService, saveService, events }) {
  function showFileDetail(fid) {
    fid = parseInt(fid, 10) || 0;
    const registry = context.traces();
    const fileEntry = (context.files() && context.files()[fid]) || null;
    let tids = (fileEntry && fileEntry.tids) || [];
    if (!tids.length) {
      tids = Object.keys(registry).filter((tid) => {
        try {
          const le = (registry[tid] && registry[tid].defaultOptions && registry[tid].defaultOptions.leafletEdit) || {};
          return (le.source_fid || 0) === fid;
        }
        catch (err) {
          return false;
        }
      });
    }

    let rowsHtml = "";
    tids.forEach((tid) => {
      const layer = registry[tid];
      if (!layer) {
        return;
      }
      const le = (layer.defaultOptions && layer.defaultOptions.leafletEdit) || {};
      const st = getTraceBaseStyle(layer);
      const label = le.description || ("Trace " + tid);
      const color = (st.color && toHexColor(st.color)) || "#3388ff";
      const weight = st.weight != null ? st.weight : 3;
      const dash = st.dashArray || "";
      const attrs = {};
      try {
        const props = (layer.feature && layer.feature.properties) || {};
        Object.keys(props).forEach((k) => {
          if (k.charAt(0) !== "_") {
            attrs[k] = props[k];
          }
        });
      }
      catch (err) {}
      rowsHtml +=
        '<div class="leaflet-edit-file-row" data-tid="' + escapeHtml(String(tid)) + '">' +
        '<div class="leaflet-edit-file-row-head">' +
        '<input type="text" class="leaflet-edit-file-label" value="' + escapeHtml(label) + '" maxlength="255">' +
        '<button type="button" class="leaflet-edit-file-zoom" title="Zoomer sur la trace">⌖</button>' +
        '<button type="button" class="leaflet-edit-file-toggle" title="Afficher / masquer">👁</button>' +
        "</div>" +
        '<div class="leaflet-edit-file-row-style">' +
        '<input type="color" class="leaflet-edit-file-color" value="' + escapeHtml(color) + '" title="Couleur">' +
        '<input type="number" class="leaflet-edit-file-weight" min="1" max="20" step="1" value="' + escapeHtml(String(weight)) + '" title="Largeur (px)">' +
        '<select class="leaflet-edit-file-dash" title="Pointillés">' +
        dashOption("", dash, "Continu") +
        dashOption("10 10", dash, "Pointillés larges") +
        dashOption("4 6", dash, "Pointillés") +
        dashOption("1 6", dash, "Pointillés fins") +
        dashOption("15,10,1,10", dash, "Mixte") +
        "</select>" +
        "</div>" +
        attrsTableHtml(attrs) +
        "</div>";
    });
    if (!rowsHtml) {
      rowsHtml = "<p><i>Aucune trace chargée pour ce fichier.</i></p>";
    }
    const filename = (fileEntry && fileEntry.filename) || ("Fichier " + fid);
    const contentHtml =
      '<div class="leaflet-edit-file-detail">' +
      "<p><b>" + escapeHtml(String(tids.length)) + "</b> trace(s) — " + escapeHtml(filename) + "</p>" +
      rowsHtml +
      "</div>";

    function applyFileDetailFromDom() {
      const rows = document.querySelectorAll(".leaflet-edit-file-row");
      if (!rows.length) {
        return;
      }
      let pending = rows.length;
      let errors = 0;
      rows.forEach((row) => {
        const tid = row.getAttribute("data-tid");
        const layer = context.traces()[tid] || null;
        if (!layer) {
          if (--pending === 0) {
            finishFileDetail(errors);
          }
          return;
        }
        const labelEl = row.querySelector(".leaflet-edit-file-label");
        const colorEl = row.querySelector(".leaflet-edit-file-color");
        const weightEl = row.querySelector(".leaflet-edit-file-weight");
        const dashEl = row.querySelector(".leaflet-edit-file-dash");
        const newLabel = labelEl ? labelEl.value : null;
        const newStyle = {};
        if (colorEl && colorEl.value) {
          newStyle.color = colorEl.value;
        }
        if (weightEl && weightEl.value !== "") {
          const w = parseInt(weightEl.value, 10);
          if (!isNaN(w) && w >= 1 && w <= 20) {
            newStyle.weight = w;
          }
        }
        if (dashEl) {
          newStyle.dashArray = dashEl.value || null;
        }
        try {
          layer.setStyle(newStyle);
          try {
            toolService.refreshArrows(layer);
          }
          catch (err2) {}
          layer.defaultOptions = layer.defaultOptions || {};
          layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, newStyle);
          layer.orig_style = undefined;
          try {
            delete layer.orig_style;
          }
          catch (err3) {}
          if (newLabel && newLabel !== ((layer.defaultOptions.leafletEdit || {}).description || "")) {
            layer.defaultOptions.leafletEdit.description = newLabel;
            try {
              layer.unbindTooltip();
            }
            catch (err4) {}
            try {
              layer.bindTooltip(newLabel, { sticky: true });
            }
            catch (err5) {}
          }
          refreshTraceStyle(layer);
        }
        catch (err) {}
        const tidValue = parseInt(tid, 10);
        saveService.updateTrace(tidValue, newLabel, layer.defaultOptions.style).then((ok) => {
          if (!ok) {
            errors++;
          }
          if (--pending === 0) {
            finishFileDetail(errors);
          }
        });
      });
    }

    // Emit DOM event to open the Vue modal
    document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
      detail: {
        id: "file-detail-" + fid,
        title: "Fichier : " + filename,
        content: contentHtml,
        confirmTitle: "Appliquer",
        cancelTitle: "Fermer",
        onConfirm: applyFileDetailFromDom,
        onCancel: () => {},
      }
    }));

    events.emit("trace:file-detail-opened", { fid: fid });
    return true;
  }

  function finishFileDetail(errors) {
    if (errors > 0) {
      adapters.notifications.error("Fichier", errors + " trace(s) non sauvegardée(s).");
    }
    else {
      adapters.notifications.success("Fichier", "Noms + styles appliqués et sauvegardées.");
    }
  }

  function zoomToTrace(tid) {
    try {
      const layer = context.traces()[parseInt(tid, 10)];
      if (!layer) {
        return;
      }
      let bounds = null;
      if (typeof layer.getLatLngs === "function") {
        bounds = adapters.leaflet.latLngBounds(layer.getLatLngs());
      }
      else if (typeof layer.getBounds === "function") {
        bounds = layer.getBounds();
      }
      else if (layer.getLatLng) {
        bounds = adapters.leaflet.latLngBounds([layer.getLatLng(), layer.getLatLng()]);
      }
      if (!bounds) {
        return;
      }
      try {
        context.map.leafletEditProgrammaticMove = true;
      }
      catch (err) {}
      adapters.leaflet.fitBounds(bounds);
      setTimeout(() => {
        try {
          context.map.leafletEditProgrammaticMove = false;
        }
        catch (err2) {}
      }, 500);
      selectFeature(traceStore, layer);
    }
    catch (err) {}
  }

  function toggleTraceVisibility(tid) {
    try {
      const layer = context.traces()[parseInt(tid, 10)];
      if (!layer) {
        return;
      }
      if (adapters.leaflet.hasLayer(layer)) {
        adapters.leaflet.removeLayer(layer);
      }
      else {
        layer.addTo(adapters.leaflet.getMap());
      }
      syncPanelCheckbox(layer);
    }
    catch (err) {}
  }

  function syncPanelCheckbox(layer) {
    try {
      const panel = adapters.leaflet.getPanelLayers();
      if (!panel) {
        return;
      }
      const L = adapters.leaflet.getL();
      if (!panel._form || !L || typeof L.stamp !== "function") {
        return;
      }
      const input = panel._form.querySelector('input[value="' + L.stamp(layer) + '"]');
      if (input) {
        input.checked = adapters.leaflet.hasLayer(layer);
        input.defaultChecked = input.checked;
      }
      if (typeof panel._onInputClick === "function") {
        panel._onInputClick();
      }
    }
    catch (err) {}
  }

  return { showFileDetail };
}