/**
 * Transitional boundary for the remaining deep operations still
 * migrated in legacy: dialogs and trace info/file detail.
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
    openNewTraceDialog: () => callGlobal("openNewTraceDialog"),
    showTraceInfo: (layer) => callGlobal("showTraceInfo", { relatedTarget: layer, latlng: null }),
    openFileDetail: (fid) => callGlobal("openFileDetail", fid),
  };
}
