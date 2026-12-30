function getLeaflet() {
  if (typeof window !== "undefined" && window.L) {
    return window.L;
  }
  if (typeof L !== "undefined") {
    return L;
  }
  return null;
}

/**
 * Leaflet/DOM boundary. Core services and Vue UI must not touch L or
 * Leaflet map internals directly: everything goes through this adapter.
 */
export function createLeafletAdapter(lmap) {
  function requireLeaflet() {
    const L = getLeaflet();
    if (!L) {
      throw new Error("[leaflet_edit][core] Leaflet indisponible");
    }
    return L;
  }

  function getL() {
    return getLeaflet();
  }

  function getMap() {
    return lmap;
  }

  function getContainer() {
    return lmap.getContainer();
  }

  function getZoom() {
    return lmap.getZoom();
  }

  function getMaxZoom() {
    return lmap.getMaxZoom();
  }

  function hasLayer(layer) {
    return lmap.hasLayer(layer);
  }

  function fitBounds(bounds, options) {
    return lmap.fitBounds(bounds, options);
  }

  function latLngBounds(value) {
    const L = requireLeaflet();
    return L.latLngBounds(value);
  }

  function addLayer(layer) {
    if (!layer) {
      return;
    }
    try {
      lmap.addLayer(layer);
    }
    catch (err) {}
  }

  function getPanelLayers() {
    try {
      return lmap.leafletEdit && lmap.leafletEdit.LAYGROUP_CONTROL;
    }
    catch (err) {
      return null;
    }
  }

  function createGeoJsonLayer(geojson, options) {
    const L = requireLeaflet();
    return L.geoJSON(geojson, options || {});
  }

  function createCircleMarker(latlng, options) {
    const L = requireLeaflet();
    return L.circleMarker(latlng, options || {});
  }

  function removeLayer(layer) {
    if (!layer) {
      return;
    }
    try {
      layer.remove();
    }
    catch (err) {}
  }

  function addLayer(layer) {
    if (!layer) {
      return;
    }
    try {
      lmap.addLayer(layer);
    }
    catch (err) {}
  }

  function addControl(control) {
    return lmap.addControl(control);
  }

  function removeControl(control) {
    if (!control) {
      return;
    }
    try {
      lmap.removeControl(control);
    }
    catch (err) {}
  }

  function ensureControlCorner(name) {
    if (!name) {
      return null;
    }
    if (lmap._controlCorners && lmap._controlCorners[name]) {
      return lmap._controlCorners[name];
    }
    if (!lmap._controlContainer) {
      return null;
    }
    const classes = {
      topcenter: "leaflet-top leaflet-center leaflet-top-center",
      bottomcenter: "leaflet-bottom leaflet-center leaflet-bottom-center",
    };
    if (!classes[name]) {
      return null;
    }
    const L = requireLeaflet();
    const corner = L.DomUtil.create("div", classes[name], lmap._controlContainer);
    corner.setAttribute("aria-hidden", "true");
    lmap._controlCorners = lmap._controlCorners || {};
    lmap._controlCorners[name] = corner;
    return corner;
  }

  function createControlHost({ position = "topcenter", className, onAdd, onRemove }) {
    const L = requireLeaflet();
    ensureControlCorner(position);
    const Control = L.Control.extend({
      options: { position },
      onAdd(leafletMap) {
        const container = L.DomUtil.create(
          "div",
          "leaflet-control " + (className || "")
        );
        L.DomEvent.disableClickPropagation(container);
        try {
          if (typeof L.DomEvent.disableScrollPropagation === "function") {
            L.DomEvent.disableScrollPropagation(container);
          }
        }
        catch (err) {}
        try {
          container.addEventListener(
            "touchstart",
            function (ev) {
              ev.stopPropagation();
            },
            { passive: true }
          );
        }
        catch (err) {}
        if (typeof onAdd === "function") {
          onAdd(container, leafletMap);
        }
        return container;
      },
      onRemove() {
        if (typeof onRemove === "function") {
          onRemove();
        }
      },
    });
    const control = new Control();
    control.addTo(lmap);
    return control;
  }

  function onMapInteraction(handler) {
    if (typeof handler !== "function") {
      return () => {};
    }
    const events = ["movestart", "zoomstart", "dragstart", "click"];
    events.forEach((eventName) => lmap.on(eventName, handler));
    return () => {
      events.forEach((eventName) => lmap.off(eventName, handler));
    };
  }

  return {
    getL,
    getMap,
    getContainer,
    getZoom,
    getMaxZoom,
    hasLayer,
    fitBounds,
    latLngBounds,
    addLayer,
    removeLayer,
    getPanelLayers,
    createGeoJsonLayer,
    createCircleMarker,
    addControl,
    removeControl,
    ensureControlCorner,
    createControlHost,
    onMapInteraction,
  };
}
