/**
 * Business actions exposed to the UI (import, save, export, edition,
 * style, file detail, simplify, delete). Resolves the current trace and
 * messages in the core; migrated operations call core services, remaining
 * deep operations go through the transitional bridge.
 */
export function createActionService({ context, traceStore, adapters, events, services, operations }) {
  function requireCurrent(title, message) {
    const current = traceStore.current();
    if (!current) {
      adapters.notifications.warning(title, message);
      return null;
    }
    return current;
  }

  async function importFile(fileType) {
    try {
      const file = await adapters.filePicker.pickTextFile({
        accept: "." + fileType,
        onLoaded: (contents, selectedFile) => {
          services.import.importTrack(contents, selectedFile);
        },
      });
      if (file) {
        events.emit("action:executed", { action: "import", fileType });
      }
      return !!file;
    }
    catch (err) {
      console.error("[leaflet_edit][actions] import " + fileType + ":", err);
      adapters.notifications.error(
        "Import",
        "Import " + fileType + " impossible : " + ((err && err.message) || "?")
      );
      return false;
    }
  }

  function importGPX() {
    return importFile("GPX");
  }

  function importGeoJSON() {
    return importFile("GeoJSON");
  }

  function saveCurrentTrace() {
    const current = requireCurrent(
      "Save",
      "Aucune trace a sauvegarder. Touchez d'abord une trace."
    );
    if (!current) {
      return false;
    }
    services.save.saveTrace(current);
    events.emit("action:executed", { action: "save", layer: current });
    return true;
  }

  function saveAllTraces() {
    const updated = traceStore.updated();
    if (!updated.length) {
      adapters.notifications.info("Save", "Aucune modification a sauvegarder.");
      return false;
    }
    updated.forEach((layer) => {
      if (layer) {
        services.save.saveTrace(layer);
      }
    });
    events.emit("action:executed", { action: "save-all", count: updated.length });
    return true;
  }

  function exportCurrentTrace() {
    const current = requireCurrent(
      "Export GPX",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.export.exportCurrent(current);
    events.emit("action:executed", { action: "export", layer: current });
    return true;
  }

  function exportAllTraces() {
    const current = requireCurrent(
      "Export GPX",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.export.exportAll(current);
    events.emit("action:executed", { action: "export-all", layer: current });
    return true;
  }

  function exportAllMergeTraces() {
    const current = requireCurrent(
      "Export GPX",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.export.exportMerge(current);
    events.emit("action:executed", { action: "export-all-merge", layer: current });
    return true;
  }

  function openNewTraceDialog() {
    operations.openNewTraceDialog();
    events.emit("action:executed", { action: "new-trace" });
    return true;
  }

  function editCurrentTrace() {
    const current = requireCurrent(
      "Edit",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.traceEdit.editTrace(current);
    events.emit("action:executed", { action: "edit", layer: current });
    return true;
  }

  function simplifyCurrentTrace() {
    const current = requireCurrent(
      "Simplify",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.traceEdit.simplifyTrace(current);
    events.emit("action:executed", { action: "simplify", layer: current });
    return true;
  }

  function deleteCurrentTrace() {
    const current = requireCurrent(
      "Delete",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.traceEdit.deleteTrace(current);
    events.emit("action:executed", { action: "delete", layer: current });
    return true;
  }

  function editStyleInteractive() {
    // Pendant une session de style active, une nouvelle action termine
    // et valide la session (comportement historique de la barre métier).
    if (services.styleSession.isActive()) {
      services.styleSession.finish(true);
      events.emit("action:executed", { action: "style-finish" });
      return true;
    }
    const current = requireCurrent(
      "Style interactif",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    services.styleSession.open(current);
    events.emit("action:executed", { action: "style", layer: current });
    return true;
  }

  function showTraceInfo() {
    const current = requireCurrent(
      "Infos",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    operations.showTraceInfo(current);
    events.emit("action:executed", { action: "info", layer: current });
    return true;
  }

  function openCurrentFileDetail() {
    const current = requireCurrent(
      "Fichier",
      "Touchez d'abord une trace sur la carte."
    );
    if (!current) {
      return false;
    }
    let fid = 0;
    try {
      const le = (current.defaultOptions && current.defaultOptions.leafletEdit) ||
        (current.options && current.options.leafletEdit) || {};
      fid = le.source_fid || 0;
    }
    catch (err) {}
    operations.openFileDetail(fid);
    events.emit("action:executed", { action: "file-detail", layer: current, fid });
    return true;
  }

  return {
    importFile,
    importGPX,
    importGeoJSON,
    saveCurrentTrace,
    saveAllTraces,
    exportCurrentTrace,
    exportAllTraces,
    exportAllMergeTraces,
    openNewTraceDialog,
    editCurrentTrace,
    simplifyCurrentTrace,
    deleteCurrentTrace,
    editStyleInteractive,
    showTraceInfo,
    openCurrentFileDetail,
  };
}
