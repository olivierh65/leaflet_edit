/**
 * leaflet-distance-markers boundary.
 */
export function createDistanceMarkersAdapter() {
  function remove(layer) {
    try {
      if (layer && typeof layer.removeDistanceMarkers === "function") {
        layer.removeDistanceMarkers();
      }
    }
    catch (err) {}
  }

  function hasPlugin(layer) {
    return !!(layer && typeof layer.addDistanceMarkers === "function");
  }

  return { remove, hasPlugin };
}
