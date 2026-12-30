import { escapeHtml } from "./html.js";
import { traceGeoJSON } from "./trace-geojson.js";
import { getTraceBaseStyle } from "./trace-style.js";
import { clearUpdated } from "./trace-state.js";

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
    const win = adapters.windows.open({
      title: title || "Opération en cours",
      content: content,
      modal: true,
      visible: false,
      position: "top",
      closeButton: false,
    });
    state.busyModal = win;
    try {
      context.editState().busyModal = win;
    }
    catch (err) {}
    return win;
  }

  function hideBusy() {
    const win = state.busyModal;
    state.busyModal = null;
    if (win) {
      adapters.windows.close(win);
    }
    try {
      if (context.editState().busyModal && context.editState().busyModal !== win) {
        adapters.windows.close(context.editState().busyModal);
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

  return { saveTrace, showBusy, hideBusy };
}

