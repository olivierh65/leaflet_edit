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
import { createHttpAdapter } from "./adapters/http-adapter.js";
import { createWindowAdapter } from "./adapters/window-adapter.js";
import { createDownloadAdapter } from "./adapters/download-adapter.js";
import { createGeoJsonParserAdapter } from "./adapters/geojson-parser-adapter.js";
import { createTurfAdapter } from "./adapters/turf-adapter.js";
import { createTraceRegistrationAdapter } from "./adapters/trace-registration-adapter.js";
import { createConfirmBarAdapter } from "./adapters/confirm-bar-adapter.js";
import { createStyleEditorAdapter } from "./adapters/style-editor-adapter.js";
import { createToolService } from "./tool-service.js";
import { createActionService } from "./action-service.js";
import { createImportService } from "./import-service.js";
import { createSaveService } from "./save-service.js";
import { createExportService } from "./export-service.js";
import { createTraceEditService } from "./trace-edit-service.js";
import { createStyleSessionService } from "./style-session-service.js";
import { createTraceInfoService } from "./trace-info-service.js";
import { createFileDetailService } from "./file-detail-service.js";
import { createNewTraceService } from "./new-trace-service.js";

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
  const http = createHttpAdapter({ context });
  const windows = createWindowAdapter({ lmap: context.lmap, leaflet });
  const download = createDownloadAdapter();
  const geoJsonParser = createGeoJsonParserAdapter();
  const turf = createTurfAdapter({ settings: context.settings });
  const traceRegistration = createTraceRegistrationAdapter({ context });
  const confirmBar = createConfirmBarAdapter({ lmap: context.lmap, leaflet });
  const styleEditor = createStyleEditorAdapter({ lmap: context.lmap, leaflet });

  const adapters = {
    leaflet,
    notifications,
    geoman,
    arrowheads,
    distanceMarkers,
    fullscreen,
    locate,
    filePicker,
    http,
    windows,
    download,
    geoJsonParser,
    turf,
    traceRegistration,
    confirmBar,
    styleEditor,
  };
  const traceStore = createTraceStore({ context });
  const toolService = createToolService({
    context,
    traceStore,
    adapters,
    events,
  });
  const styleSession = createStyleSessionService({
    context,
    traceStore,
    adapters,
    toolService,
    events,
  });
  const saveService = createSaveService({ context, adapters, events });
  const services = {
    import: createImportService({ context, adapters, events }),
    save: saveService,
    export: createExportService({ traceStore, adapters, events }),
    styleSession,
    traceEdit: createTraceEditService({
      context,
      traceStore,
      adapters,
      toolService,
      styleSession,
      events,
    }),
    traceInfo: createTraceInfoService({
      context,
      traceStore,
      adapters,
      toolService,
      saveService,
      events,
    }),
    fileDetail: createFileDetailService({
      context,
      traceStore,
      adapters,
      toolService,
      saveService,
      events,
    }),
    newTrace: createNewTraceService({
      context,
      adapters,
      notifications,
      events,
    }),
  };
  const actions = createActionService({
    context,
    traceStore,
    adapters,
    events,
    services,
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
    services,
    actions,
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
