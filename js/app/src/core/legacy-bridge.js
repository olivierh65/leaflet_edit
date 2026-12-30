/**
 * Transitional bridge to legacy business actions not migrated yet.
 * Only this module knows the legacy global function names; the UI model
 * calls semantic methods, so each action can be replaced one by one.
 */
export function createLegacyBridge() {
  function callGlobal(name, ...args) {
    const fn = typeof window !== "undefined" && typeof window[name] === "function"
      ? window[name]
      : null;
    if (!fn) {
      throw new Error("[leaflet_edit][bridge] Commande legacy introuvable: " + name);
    }
    return fn(...args);
  }

  function callFactory(name, ...args) {
    const command = callGlobal(name, ...args);
    if (typeof command === "function") {
      return command();
    }
    return command;
  }

  return {
    importGPX: () => callFactory("importFileGlobal", "GPX"),
    importGeoJSON: () => callFactory("importFileGlobal", "GeoJSON"),
    saveCurrentTrace: () => callGlobal("saveCurrentTrace"),
    saveAllTraces: () => callGlobal("saveAllTraces"),
    exportCurrentTrace: () => callGlobal("exportCurrentTrace"),
    exportAllTraces: () => callGlobal("exportAllTraces"),
    exportAllMergeTraces: () => callGlobal("exportAllMergeTraces"),
    openNewTraceDialog: () => callGlobal("openNewTraceDialog"),
    editCurrentTrace: () => callGlobal("editCurrentTrace"),
    showTraceInfo: () => callGlobal("showTraceInfo"),
    editStyleInteractive: () => callGlobal("editStyleInteractive"),
    openCurrentFileDetail: () => callGlobal("openCurrentFileDetail"),
    simplifyCurrentTrace: () => callGlobal("simplifyCurrentTrace"),
    deleteCurrentTrace: () => callGlobal("deleteCurrentTrace"),
  };
}
