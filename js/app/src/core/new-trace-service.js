const LE_NEWTRACE_DRAW_DELAY = 250;

/**
 * New trace dialog: choose an existing file or a new filename, then start
 * a Geoman draw. The draw completion remains handled by the legacy
 * evtMapCreate flow (pendingNewTrace is stored on the edit state).
 *
 * The dialog is rendered by the Vue modal container (MapModals.vue) which
 * listens to the leaflet-edit-modal-open DOM event. This service now
 * dispatches that event instead of opening a L.control.window.
 */
export function createNewTraceService({ context, adapters, notifications, events }) {
  function open() {
    if (!adapters.windows.available()) {
      return false;
    }
    if (!context.lmap || !context.lmap.pm || typeof context.lmap.pm.enableDraw !== "function") {
      notifications.warning("Nouvelle trace", "Dessin Geoman indisponible (outil désactivé dans la configuration).");
      return false;
    }

    const files = context.files();
    let fids = Object.keys(files || {}).sort((a, b) => {
      const fa = ((files[a] && files[a].filename) || "").toLowerCase();
      const fb = ((files[b] && files[b].filename) || "").toLowerCase();
      return fa < fb ? -1 : fa > fb ? 1 : 0;
    });

    const contentHtml =
      '<div class="leaflet-edit-newtrace">' +
      '<div class="leaflet-edit-newtrace-group">' +
      "<label><b>Fichier de la trace</b></label><br>" +
      '<label><input type="radio" name="le-newtrace-mode" value="existing" checked> Fichier existant</label> ' +
      '<label><input type="radio" name="le-newtrace-mode" value="new"> Nouveau fichier</label>' +
      "</div>" +
      '<div class="leaflet-edit-newtrace-group le-newtrace-existing">' +
      "<label><b>Choisir le fichier</b></label>" +
      '<select class="le-newtrace-file" style="width:100%"></select>' +
      "</div>" +
      '<div class="leaflet-edit-newtrace-group le-newtrace-new" style="display:none">' +
      "<label><b>Nom du nouveau fichier (.geojson)</b></label>" +
      '<input type="text" class="le-newtrace-filename" style="width:100%" placeholder="ex. sortie-matinale.geojson">' +
      "</div>" +
      '<div class="leaflet-edit-newtrace-group">' +
      "<label><b>Nom de la trace</b></label>" +
      '<input type="text" class="le-newtrace-label" style="width:100%" value="Nouvelle trace">' +
      "</div>" +
      '<div class="leaflet-edit-newtrace-group">' +
      "<label><b>Forme à dessiner</b></label>" +
      '<select class="le-newtrace-shape" style="width:100%">' +
      '<option value="Line">Polyligne</option>' +
      '<option value="Marker">Marqueur</option>' +
      "</select>" +
      "</div>" +
      '<div class="leaflet-edit-newtrace-group" style="font-size:0.9em;opacity:0.85">' +
      "Astuce : pendant le dessin, re-cliquez sur le bouton de dessin actif" +
      " pour Terminer, Retirer le dernier sommet ou Annuler." +
      "</div>" +
      "</div>";

    const state = context.editState();

    function applyNewTrace() {
      const modeEl = document.querySelector('input[name="le-newtrace-mode"]:checked');
      const fileSel = document.querySelector(".le-newtrace-file");
      const nameEl = document.querySelector(".le-newtrace-filename");
      const labelEl = document.querySelector(".le-newtrace-label");
      const shapeEl = document.querySelector(".le-newtrace-shape");
      const label = labelEl && labelEl.value.trim() !== "" ? labelEl.value.trim() : "Nouvelle trace";
      const shape = shapeEl && shapeEl.value === "Marker" ? "Marker" : "Line";
      const pending = {
        mode: modeEl ? modeEl.value : "existing",
        fid: fileSel ? parseInt(fileSel.value, 10) || 0 : 0,
        filename: "",
        label,
        shape,
      };
      if (pending.mode === "existing") {
        pending.fid = fileSel ? parseInt(fileSel.value, 10) || 0 : 0;
      } else {
        pending.filename = nameEl ? nameEl.value.trim() : "";
        if (pending.filename === "") {
          notifications.warning("Nouvelle trace", "Indiquez le nom du nouveau fichier.");
          return;
        }
      }
      state.pendingNewTrace = pending;
      try {
        adapters.geoman.disableDraw();
      } catch (err) {}
      try {
        adapters.geoman.showToolbar();
      } catch (err2) {}
      setTimeout(() => {
        try {
          adapters.geoman.enableDraw(pending.shape);
        } catch (err3) {}
      }, LE_NEWTRACE_DRAW_DELAY);
      notifications.info("Nouvelle trace", "Dessinez la trace sur la carte (double-clic pour terminer).");
    }

    // Emit DOM event to open the Vue modal
    document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
      detail: {
        id: "newtrace",
        title: "Nouvelle trace",
        content: contentHtml,
        confirmTitle: "Dessiner",
        cancelTitle: "Annuler",
        onConfirm: applyNewTrace,
        onCancel: () => {
          try { state.pendingNewTrace = null; } catch (err) {}
          try { adapters.geoman.hideToolbar(); } catch (err2) {}
        },
      }
    }));

    events.emit("trace:new-trace-dialog-opened", { fid: 0 });
    return true;
  }

  return { open };
}
