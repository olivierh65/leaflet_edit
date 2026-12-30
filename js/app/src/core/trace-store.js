/**
 * Trace store: single access point for the map's business trace registry.
 * During the migration it reads the legacy map.leafletEditTraces registry,
 * keeping the same object identity for existing scripts.
 */
export function createTraceStore({ context }) {
  function registry() {
    return context.traces();
  }

  function list() {
    const reg = registry();
    return Object.keys(reg)
      .map((key) => reg[key])
      .filter(Boolean);
  }

  function each(callback) {
    list().forEach((layer) => {
      try {
        callback(layer);
      }
      catch (err) {
        console.warn("[leaflet_edit][trace-store] callback:", err);
      }
    });
  }

  function get(tid) {
    return registry()[tid] || null;
  }

  function current() {
    try {
      const state = context.lmap.leafletEdit || {};
      const cur = state.currentTrace;
      if (cur && context.lmap.hasLayer(cur)) {
        return cur;
      }
    }
    catch (err) {}
    return null;
  }

  function setCurrent(layer) {
    context.editState().currentTrace = layer || null;
  }

  return { list, each, get, current, setCurrent };
}
