/**
 * Transitional boundary for deep operations still implemented by the
 * legacy scripts (AJAX save/export, Geoman edit, dialogs, style editor).
 * The action layer lives in core/action-service.js; only methods still
 * listed here need a future migration.
 */
export function createLegacyOperations() {
  function callGlobal(name, ...args) {
    const fn = typeof window !== "undefined" && typeof window[name] === "function"
      ? window[name]
      : null;
    if (!fn) {
      throw new Error("[leaflet_edit][operations] Opération legacy introuvable: " + name);
    }
    return fn(...args);
  }

  return {
    importTrack: (contents, file) => callGlobal("importTrack", contents, file),
    saveTrace: (layer) => callGlobal("saveEntity", { relatedTarget: layer, latlng: null }),
    exportTrace: (layer) => callGlobal("exportGPX", { relatedTarget: layer, latlng: null }),
    exportTracesSameFile: (layer) => callGlobal("exportGPXAll", { relatedTarget: layer, latlng: null }),
    exportTracesMerge: (layer) => callGlobal("exportGPXAllMerge", { relatedTarget: layer, latlng: null }),
    editTrace: (layer) => callGlobal("editLayer", { relatedTarget: layer, latlng: null }),
    simplifyTrace: (layer) => callGlobal("simplify", { relatedTarget: layer, latlng: null }),
    deleteTrace: (layer) => callGlobal("deleteLay", { relatedTarget: layer, latlng: null }),
    openNewTraceDialog: () => callGlobal("openNewTraceDialog"),
    showTraceInfo: (layer) => callGlobal("showTraceInfo", { relatedTarget: layer, latlng: null }),
    editStyle: (layer) => callGlobal("editStyleInteractive", { relatedTarget: layer, latlng: null }),
    openFileDetail: (fid) => callGlobal("openFileDetail", fid),
    isStyleEditorActive: () => callGlobal("isStyleEditorActive"),
    finishStyleSession: (commit) => callGlobal("finishStyleSession", commit),
  };
}
