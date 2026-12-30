import { createLeafletEditApp } from "./core/app.js";
import { mountBusinessBar as mountBusinessBarUi } from "./ui/business-bar/controller.js";
import { createApp } from "vue";
import MapModals from "./ui/modals/MapModals.vue";

export const version = "0.2.0";

const apps = new Map();
let modalsApp = null;

/**
 * Mounts the global Vue modal container (once per page).
 * It listens for leaflet-edit-modal-open / leaflet-edit-style-open events.
 */
export function mountMapModals() {
  if (modalsApp) {
    return modalsApp;
  }
  try {
    let container = document.getElementById("leaflet-edit-modals");
    if (!container) {
      container = document.createElement("div");
      container.id = "leaflet-edit-modals";
      document.body.appendChild(container);
    }
    modalsApp = createApp(MapModals);
    modalsApp.mount(container);
    return modalsApp;
  }
  catch (err) {
    console.error("[leaflet_edit][core] mountMapModals:", err);
    return null;
  }
}

/**
 * Initialises the core application for one Drupal Leaflet map.
 */
export function initMap({ mapid, map, settings }) {
  if (!mapid || !map || !map.lMap) {
    console.error("[leaflet_edit][core] initMap: carte invalide", { mapid });
    return null;
  }
  if (apps.has(mapid)) {
    return apps.get(mapid);
  }
  const app = createLeafletEditApp({ mapid, map, settings });
  apps.set(mapid, app);
  console.info("[leaflet_edit][core] Application initialisée", {
    mapid,
    version,
  });
  return app;
}

/**
 * Returns the core application of a map, if initialised.
 */
export function getApp(mapid) {
  return apps.get(mapid) || null;
}

/**
 * Mounts the Vue business bar for a map.
 */
export function mountBusinessBar(mapid) {
  const app = getApp(mapid);
  if (!app) {
    console.warn("[leaflet_edit][core] mountBusinessBar: application absente", { mapid });
    return null;
  }
  // Ensure global modal container (MapModals) is mounted.
  try { mountMapModals(); } catch (err) {}
  return mountBusinessBarUi({
    context: app.context,
    toolService: app.toolService,
    actions: app.actions,
    adapters: app.adapters,
    events: app.events,
    version,
  });
}
