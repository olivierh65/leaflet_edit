/**
 * Business tools (arrows, km markers, fullscreen, fit bounds, locate).
 * Owns their state and delegates cartographic work to adapters.
 */
export function createToolService({ context, traceStore, adapters, events }) {
  const state = {
    arrows: false,
    kmPoints: false,
  };

  try {
    const legacyState = context.editState();
    state.arrows = !!legacyState.arrows;
    state.kmPoints = !!legacyState.kmPoints;
  }
  catch (err) {}

  function syncLegacyState() {
    try {
      const legacyState = context.editState();
      legacyState.arrows = state.arrows;
      legacyState.kmPoints = state.kmPoints;
    }
    catch (err) {}
  }

  function isArrowsEnabled() {
    return !!state.arrows;
  }

  // Active / coupe les flèches de sens (barre Outils).
  function setArrowsEnabled(enabled) {
    try {
      if (enabled && !adapters.arrowheads.pluginLoaded()) {
        adapters.notifications.error(
          "Flèches de sens",
          "Librairie leaflet-arrowheads non chargée (outil désactivé dans la configuration)."
        );
        return false;
      }
      state.arrows = !!enabled;
      syncLegacyState();
      traceStore.each((layer) => {
        if (enabled) {
          adapters.arrowheads.refresh(layer, true);
        }
        else {
          adapters.arrowheads.clear(layer);
        }
      });
      adapters.notifications.info(
        "Flèches de sens",
        enabled ? "Flèches de sens affichées." : "Flèches de sens masquées."
      );
      events.emit("tool:changed", { tool: "arrows", enabled: state.arrows });
      return state.arrows;
    }
    catch (err) {
      return state.arrows;
    }
  }

  function toggleArrows() {
    return setArrowsEnabled(!state.arrows);
  }

  function clearArrows(layer) {
    adapters.arrowheads.clear(layer);
  }

  function refreshArrows(layer) {
    adapters.arrowheads.refresh(layer, state.arrows);
  }

  function isKmPointsEnabled() {
    return !!state.kmPoints;
  }

  // Active / coupe les points km au survol (barre Outils).
  // Quand on coupe, retire les marqueurs éventuellement affichés.
  function setKmPointsEnabled(enabled) {
    try {
      state.kmPoints = !!enabled;
      syncLegacyState();
      if (!enabled) {
        traceStore.each((layer) => adapters.distanceMarkers.remove(layer));
      }
      adapters.notifications.info(
        "Points km",
        enabled ? "Points kilométriques affichés au survol." : "Points kilométriques masqués."
      );
      events.emit("tool:changed", { tool: "kmPoints", enabled: state.kmPoints });
      return state.kmPoints;
    }
    catch (err) {
      return state.kmPoints;
    }
  }

  function toggleKmPoints() {
    return setKmPointsEnabled(!state.kmPoints);
  }

  function isFullscreen() {
    return adapters.fullscreen.isFullscreen();
  }

  function toggleFullscreen() {
    return adapters.fullscreen.toggle();
  }

  function zoomToTraces() {
    try {
      const drupalMap = context.map;
      // Visibles d'abord, totalité en repli (ex. que des fonds désactivés).
      let bounds = drupalMap.bounds && drupalMap.bounds.isValid() ? drupalMap.bounds : null;
      if (!bounds && drupalMap.boundsAll && drupalMap.boundsAll.isValid()) {
        bounds = drupalMap.boundsAll;
      }
      if (bounds) {
        console.log("[leaflet_edit] zoomToTraces:", bounds.toBBoxString());
        adapters.leaflet.fitBounds(bounds);
        return true;
      }
      adapters.notifications.info("Outils", "Aucune trace a cadrer.");
    }
    catch (err) {
      console.error("[leaflet_edit] zoomToTraces:", err);
    }
    return false;
  }

  function locateMe() {
    return adapters.locate.start();
  }

  return {
    isArrowsEnabled,
    setArrowsEnabled,
    toggleArrows,
    clearArrows,
    refreshArrows,
    isKmPointsEnabled,
    setKmPointsEnabled,
    toggleKmPoints,
    isFullscreen,
    toggleFullscreen,
    zoomToTraces,
    locateMe,
  };
}
