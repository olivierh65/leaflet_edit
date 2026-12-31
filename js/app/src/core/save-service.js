import { escapeHtml } from "./html.js";
import { traceGeoJSON } from "./trace-geojson.js";
import { getTraceBaseStyle } from "./trace-style.js";
import { clearUpdated, refreshTraceStyle } from "./trace-state.js";

/**
 * AJAX save of a trace: GeoJSON reassembly, persisted base style, CSRF
 * token for the exact trace path, busy modal and updated flag clearing.
 */
export function createSaveService({ context, adapters, events }) {
  const state = { busyModal: null };

  function showBusy(title, message) {
    hideBusy();
    const content = '<div class="leaflet-edit-busy"><div class="leaflet-edit-spinner"></div><p>' +
      escapeHtml(message || "Veuillez patienter…") + "</p></div>";

    // Open via Vue modal container instead of L.control.window
    document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
      detail: {
        id: "busy",
        title: title || "Opération en cours",
        content: content,
        confirmTitle: null,
        cancelTitle: "Annuler",
        hasConfirm: false,
        hasCancel: false,
        onConfirm: null,
        onCancel: hideBusy,
      }
    }));

    // Keep an in-memory handle so existing callers can still read it
    const win = { id: "busy", close: hideBusy };
    state.busyModal = win;
    try { context.editState().busyModal = win; } catch (err) {}
    return win;
  }

  function hideBusy() {
    const win = state.busyModal;
    state.busyModal = null;
    if (win) {
      document.dispatchEvent(new CustomEvent("leaflet-edit-modal-close"));
    }
    try {
      if (context.editState().busyModal && context.editState().busyModal !== win) {
        const other = context.editState().busyModal;
        context.editState().busyModal = null;
        try { other.close(); } catch (err2) {}
      }
      context.editState().busyModal = null;
    }
    catch (err) {}
  }

  async function saveTrace(layer) {
    if (!layer) {
      return false;
    }
    const le = (layer.defaultOptions && layer.defaultOptions.leafletEdit) ||
      (layer.options && layer.options.leafletEdit) || {};
    const tid = le.tid || layer._geofileTid || null;
    if (!tid) {
      adapters.notifications.error("Save", "Trace sans identifiant (rechargez la carte).");
      return false;
    }

    // Si c'est une trace importée non encore sauvegardée sur Drupal
    // (filename présente et pas de revision_id), ouvrir le modal de nom/
    // description avant de créer la trace.
    if (le.filename && le.revision_id === null) {
      const result = await new Promise((resolve) => {
        // Default status to "gps" for GPX files, empty otherwise
        const defaultStatus = /\.[g][p][x]$/i.test(le.filename || "") ? "gps" : "";
        document.dispatchEvent(new CustomEvent("leaflet-edit-save-modal-open", {
          detail: {
            title: "Sauvegarder la trace",
            confirmTitle: "Sauvegarder",
            cancelTitle: "Annuler",
            filename: le.filename,
            name: (le.description && le.description.trim()) ? le.description.trim() : le.filename,
            description: (layer.feature && layer.feature.properties && layer.feature.properties.description) || "",
            date: "",
            status: defaultStatus,
            onConfirm: async function(name, description, date, status) {
              // Mise à jour du layer avec le nouveau nom et description
              if (layer.feature) {
                layer.feature.properties = layer.feature.properties || {};
                if (name) {
                  layer.feature.properties.name = name;
                  le.description = name;
                }
                if (typeof description === "string") {
                  layer.feature.properties.description = description;
                }
                // Also store date/status in properties for attrs persistence
                if (date) {
                  layer.feature.properties.trace_date = date;
                }
                if (status) {
                  layer.feature.properties.status = status;
                }
                try {
                  layer.unbindTooltip();
                  layer.bindTooltip(name || le.description || "", { sticky: true });
                }
                catch (e) {}
              }
              // Rafraîchir le style de la trace sur la carte
              try {
                if (typeof refreshTraceStyle === "function") {
                  refreshTraceStyle(layer);
                }
              }
              catch (err) {}
              // Mettre à jour le nom dans le panel (PanelLayers) si possible
              try {
                const panel = adapters.leaflet.getPanelLayers();
                if (panel && Array.isArray(panel._layers)) {
                  panel._layers.forEach((def) => {
                    if (def && def.layer === layer) {
                      def.name = name || def.name;
                    }
                  });
                  if (typeof panel._update === "function") {
                    panel._update();
                  }
                }
              }
              catch (err) {}

              // Création de la trace via createTrace
              let saveGeojson = null;
              try { saveGeojson = traceGeoJSON(layer); }
              catch (errGj) { saveGeojson = null; }
              if (!saveGeojson) {
                resolve(false);
                return;
              }
              const fd = new FormData();
              const nid = (context.settings && context.settings.nid) ? String(context.settings.nid) : "0";
              fd.append("nid", nid);
              const label = name || "Trace";
              fd.append("label", String(label));
              fd.append("geojson", JSON.stringify(saveGeojson));
              if (description) {
                fd.append("description", String(description));
              }
              if (date) {
                fd.append("trace_date", String(date));
              }
              if (status) {
                fd.append("status", String(status));
              }

              showBusy("Création", "Création de la trace en cours…");
              try {
                const createBase = adapters.http.endpoint("createTrace", "/leaflet-edit/trace").split("?")[0];
                let saveUrl = createBase + "?nid=" + nid;
                saveUrl = await adapters.http.ensureCsrfToken(saveUrl);
                const response = await adapters.http.postForm(saveUrl, fd);
                hideBusy();
                if (response && response.success) {
                  const realTid = response.trace_id || 0;
                  if (layer.defaultOptions && layer.defaultOptions.leafletEdit) {
                    layer.defaultOptions.leafletEdit.tid = realTid;
                    le.tid = realTid;
                    le.revision_id = response.revision_id || 0;
                  }
                  if (response.filename) {
                    le.filename = response.filename;
                  }
                  adapters.notifications.success("Create", "Trace créée (révision " + response.revision_id + ")");
                  events.emit("trace:saved", { layer: layer, response: response });
                  resolve(true);
                  return;
                }
                resolve(false);
              }
              catch (err) {
                hideBusy();
                resolve(false);
              }
            },
            onCancel: () => {
              resolve(false);
            }
          }
        }));
      });
      if (!result) {
        // Annulation par l'utilisateur
        return false;
      }
      // La trace a été créée dans onConfirm
      return true;
    }

    let saveGeojson = null;
    try {
      saveGeojson = traceGeoJSON(layer);
    }
    catch (errGj) {
      saveGeojson = null;
    }
    if (!saveGeojson) {
      adapters.notifications.error("Save", "Géométrie illisible (rechargez la carte).");
      return false;
    }

    const fd = new FormData();
    fd.append("geojson", JSON.stringify(saveGeojson));
    try {
      const baseStyle = getTraceBaseStyle(layer);
      fd.append("style", JSON.stringify({
        color: baseStyle.color,
        weight: baseStyle.weight,
        dashArray: baseStyle.dashArray || null,
      }));
    }
    catch (err) {}

    showBusy("Sauvegarde", "Sauvegarde de la trace en cours…");
    try {
      const saveBase = adapters.http.endpoint("saveTrace", "/leaflet-edit/trace").split("?")[0];
      let saveUrl = saveBase + "/" + tid;
      saveUrl = await adapters.http.ensureCsrfToken(saveUrl);
      const response = await adapters.http.postForm(saveUrl, fd);
      hideBusy();
      if (response && response.success) {
        adapters.notifications.success("Save", "Saved (révision " + response.revision_id + ")");
        try {
          layer.defaultOptions.leafletEdit.revision_id = response.revision_id;
        }
        catch (errRev) {}
        clearUpdated(layer);
        events.emit("trace:saved", { layer: layer, response: response });
        return true;
      }
      adapters.notifications.error(
        "Save",
        "file not uploaded: " + ((response && response.message) || "?")
      );
      return false;
    }
    catch (err) {
      hideBusy();
      let detail = "";
      try {
        const resp = err && err.response ? err.response : null;
        if (resp && (resp.message || resp.error)) {
          detail = " - " + (resp.message || resp.error);
        }
      }
      catch (errDetail) {}
      adapters.notifications.error(
        "Save",
        "file not uploaded (" + ((err && err.status) || "?") + ")" + detail
      );
      return false;
    }
  }

  async function updateTrace(tid, label, style) {
    try {
      if (!tid) {
        return false;
      }
      const saveBase = adapters.http.endpoint("updateTrace", "/leaflet-edit/trace").split("?")[0];
      const url = await adapters.http.ensureCsrfToken(saveBase + "/" + tid + "/update");
      const fd = new FormData();
      if (label !== null && label !== undefined) {
        fd.append("label", label);
      }
      fd.append("style", JSON.stringify(style || {}));
      const response = await adapters.http.postForm(url, fd);
      return !!(response && response.success);
    }
    catch (err) {
      return false;
    }
  }

  return { saveTrace, showBusy, hideBusy, updateTrace };
}
