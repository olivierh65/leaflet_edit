import { refreshTraceStyle, setUpdated, flashFeatures, cancelFlashFeatures } from "./trace-state.js";

function cloneLatLngs(layer) {
  try {
    return JSON.parse(JSON.stringify(layer.getLatLngs()));
  }
  catch (err) {
    return layer.getLatLngs();
  }
}

/**
 * Trace geometry/lifecycle operations: Geoman edition, simplify (Turf)
 * and delete with confirmation window.
 */
export function createTraceEditService({
  context,
  traceStore,
  adapters,
  toolService,
  styleSession,
  events,
}) {
  function showEditConfirmBar(layer) {
    adapters.confirmBar.show({
      validateTitle: "Valider les modifications",
      onValidate: () => finishEdit(layer, true),
      cancelTitle: "Annuler les modifications",
      onCancel: () => finishEdit(layer, false),
    });
  }

  function editTrace(layer) {
    if (!layer) {
      return false;
    }
    // Une session de style en cours libère la barre de confirmation et le
    // panneau (style gardé tel quel) avant l'édition géométrique.
    try {
      if (styleSession && styleSession.isActive()) {
        styleSession.finish(true);
      }
    }
    catch (errStyle) {}

    if (!layer.leafletEditOrigLatLngs) {
      layer.leafletEditOrigLatLngs = cloneLatLngs(layer);
    }
    const started = adapters.geoman.enableEdit(layer, {
      allowSelfIntersection: true,
      allowEditing: true,
      snapDistance: 10,
      moveVertexValidation: () => true,
      removeVertexValidation: () => true,
      allowRemoval: false,
      allowCutting: false,
      addVertexOn: "click",
      limitMarkersToCount: 25,
      removeVertexOn: "dblclick",
    });
    if (!started) {
      return false;
    }
    refreshTraceStyle(layer);
    // Retire les flèches pendant l'édition (géométrie en cours de
    // modification) : reconstruites à la validation.
    toolService.clearArrows(layer);
    showEditConfirmBar(layer);
    events.emit("trace:edit-started", { layer: layer });
    return true;
  }

  function finishEdit(layer, save) {
    if (!layer) {
      return false;
    }
    if (save === false) {
      try {
        if (layer.leafletEditOrigLatLngs) {
          layer.setLatLngs(layer.leafletEditOrigLatLngs);
        }
      }
      catch (err) {
        console.error("[leaflet_edit] cancel edit:", err);
      }
    }
    else if (save === true) {
      setUpdated(layer);
    }
    layer.leafletEditOrigLatLngs = null;
    try {
      delete layer.leafletEditOrigLatLngs;
    }
    catch (errDel) {}
    adapters.geoman.disableEdit(layer);
    refreshTraceStyle(layer);
    adapters.confirmBar.hide();
    toolService.refreshArrows(layer);
    events.emit("trace:edit-finished", { layer: layer, save: save === true });
    return true;
  }

  function simplifyTrace(layer) {
    console.log("Simplify");
    if (!layer) {
      return false;
    }
    if (!adapters.turf.pluginLoaded()) {
      console.error("[leaflet_edit] turf.js non chargé, simplification impossible.");
      adapters.notifications.error("Simplify", "Librairie turf.js non chargée.");
      return false;
    }
    if (!adapters.turf.simplifyEnabled()) {
      adapters.notifications.warning(
        "Simplify",
        "Opération désactivée dans la configuration du type de contenu."
      );
      return false;
    }
    const options = adapters.turf.simplifyOptions();
    let simplified = null;
    try {
      simplified = adapters.turf.simplify(layer.toGeoJSON(), {
        tolerance: options.tolerance,
        highQuality: options.highQuality,
      });
    }
    catch (errTurf) {
      console.error("[leaflet_edit] simplify:", errTurf);
      adapters.notifications.error("Simplify", "Simplification impossible.");
      return false;
    }
    const b = adapters.leaflet.createGeoJsonLayer(simplified);
    if (b.getLayers().length === 1) {
      const before = layer.getLatLngs();
      const beforeElem = before[before.length - 1].length;
      layer.setLatLngs(b.getLayers()[0].getLatLngs());
      const afterElem = layer.getLatLngs()[before.length - 1].length;
      setUpdated(layer);
      toolService.refreshArrows(layer);
      adapters.notifications.success(
        "Simplify",
        "Path simplified (" + beforeElem + " => " + afterElem + ")"
      );
      events.emit("trace:simplified", { layer: layer, before: beforeElem, after: afterElem });
      return true;
    }
    adapters.notifications.warning(
      "Simplify",
      "not simplified, number of layers " + b.getLayers().length
    );
    return false;
  }

  function deleteTrace(layer) {
    if (!layer) {
      return false;
    }
    const flashObj = flashFeatures([layer], 100000);
    const cleanup = () => cancelFlashFeatures(flashObj);
    const win = adapters.windows.open({
      title: "Suppression trace",
      content: "<b>Vraiment supprimer cette trace ?</b>",
      modal: true,
      visible: false,
      position: "top",
      prompt: {
        buttonOK: "Ok",
        buttonCancel: "Cancel",
        callback: () => {
          cleanup();
          adapters.leaflet.removeLayer(layer);
          events.emit("trace:deleted", { layer: layer });
        },
      },
    });
    if (!win) {
      cleanup();
      adapters.notifications.error("Delete", "Fenêtre de confirmation indisponible.");
      return false;
    }
    adapters.windows.on(win, "close hide", cleanup);
    return true;
  }

  return {
    editTrace,
    finishEdit,
    showEditConfirmBar,
    simplifyTrace,
    deleteTrace,
  };
}

