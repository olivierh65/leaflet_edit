/**
 * Boundary to the map bootstrap trace registration (event wiring, map
 * highlight classes, registry). Imported traces still go through this
 * registration hook so existing interactions stay identical.
 */
export function createTraceRegistrationAdapter({ context }) {
  function prepare(layer) {
    if (typeof window !== "undefined" && typeof window.processLoadedData === "function") {
      window.processLoadedData(layer);
      return true;
    }
    return false;
  }

  function register(layer, tid, label, filename) {
    const map = context.map;
    if (map && typeof map.registerTraceLayer === "function") {
      map.registerTraceLayer(layer, tid, label, filename, false);
      return true;
    }
    if (context.lmap && !context.lmap.hasLayer(layer)) {
      try {
        layer.addTo(context.lmap);
      }
      catch (err) {}
    }
    map.leafletEditTraces = map.leafletEditTraces || {};
    map.leafletEditTraces[tid] = layer;
    return true;
  }

  return { prepare, register };
}
