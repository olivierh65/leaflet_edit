import { createEventBus } from "./events.js";
import { createMapContext } from "./map-context.js";
import { createTraceStore } from "./trace-store.js";
import { createLeafletAdapter } from "./adapters/leaflet-adapter.js";
import { createGeomanAdapter } from "./adapters/geoman-adapter.js";
import { createArrowheadsAdapter } from "./adapters/arrowheads-adapter.js";
import { createDistanceMarkersAdapter } from "./adapters/distance-markers-adapter.js";
import { createNotificationAdapter } from "./adapters/notifications-adapter.js";
import { createFullscreenAdapter } from "./adapters/fullscreen-adapter.js";
import { createLocateAdapter } from "./adapters/locate-adapter.js";
import { createFilePickerAdapter } from "./adapters/file-picker-adapter.js";
import { createToolService } from "./tool-service.js";
import { createActionService } from "./action-service.js";
import { createLegacyOperations } from "./operations-bridge.js";

/**
 * Builds the per-map application: context, adapters, stores and services.
 * Legacy scripts and the Vue UI both consume this object.
 */
export function createLeafletEditApp({ mapid, map, settings }) {
  const events = createEventBus();
  const context = createMapContext({ mapid, map, settings });

  const leaflet = createLeafletAdapter(context.lmap);
  const notifications = createNotificationAdapter({ lmap: context.lmap });
  const geoman = createGeomanAdapter({ lmap: context.lmap });
  const arrowheads = createArrowheadsAdapter({ settings: context.settings });
  const distanceMarkers = createDistanceMarkersAdapter();
  const fullscreen = createFullscreenAdapter({ lmap: context.lmap });
  const locate = createLocateAdapter({
    lmap: context.lmap,
    leaflet,
    notifications,
  });
  const filePicker = createFilePickerAdapter();

  const adapters = {
    leaflet,
    notifications,
    geoman,
    arrowheads,
    distanceMarkers,
    fullscreen,
    locate,
    filePicker,
  };
  const traceStore = createTraceStore({ context });
  const toolService = createToolService({
    context,
    traceStore,
    adapters,
    events,
  });
  const operations = createLegacyOperations();
  const actions = createActionService({
    context,
    traceStore,
    adapters,
    events,
    operations,
  });

  // Forward map interactions to the UI without exposing Leaflet to it.
  leaflet.onMapInteraction(() => events.emit("map:interaction"));

  return {
    mapid,
    map,
    version: "0.2.0",
    context,
    events,
    adapters,
    traceStore,
    toolService,
    actions,
    operations,
    leaflet,
    geoman,
    notifications,
    // Legacy wrappers helpers.
    geomanOption: (geomanSettings, name) => geoman.option(geomanSettings, name),
    removeGeomanEditButtons: () => geoman.removeEditButtons(),
    showGeomanToolbar: () => geoman.showToolbar(),
    hideGeomanToolbar: () => geoman.hideToolbar(),
    notify: (type, title, message) => notifications.notify(type, title, message),
  };
}
