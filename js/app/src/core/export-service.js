import { traceGeoJSON } from "./trace-geojson.js";
import { selectFeature } from "./trace-state.js";

/**
 * GPX exports: current trace, all traces of the same source file, and
 * merged export of the same source file.
 */
export function createExportService({ traceStore, adapters, events }) {
  function layerLe(layer) {
    return (layer.defaultOptions && layer.defaultOptions.leafletEdit) ||
      (layer.options && layer.options.leafletEdit) || {};
  }

  function layerType(layer) {
    try {
      return (layer.feature && layer.feature.properties && layer.feature.properties.type) || "";
    }
    catch (err) {
      return "";
    }
  }

  function downloadResponse(response) {
    const documents = (response && Array.isArray(response.gpx)) ? response.gpx : [];
    documents.forEach((g) => {
      const filename = g.filename + ".gpx";
      adapters.download.downloadText({ filename: filename, content: g.gpx });
      adapters.notifications.success("Export GPX", "Export " + filename + " OK");
    });
    return documents.length > 0;
  }

  async function postExport(url, data, layer) {
    const fd = new FormData();
    fd.append("geojson", JSON.stringify(data));
    fd.append("filename", layer.defaultOptions.leafletEdit.filename);
    fd.append("description", layer.defaultOptions.leafletEdit.description);
    const response = await adapters.http.postForm(url, fd);
    return downloadResponse(response);
  }

  async function exportCurrent(layer) {
    if (!layer) {
      return false;
    }
    selectFeature(traceStore, layer, { duree: 5000 });
    try {
      const url = adapters.http.endpoint("exportGpx", "/leaflet-edit/export-gpx");
      const ok = await postExport(url, [{ geojson: traceGeoJSON(layer), type: layerType(layer) }], layer);
      events.emit("trace:exported", { mode: "current", layer: layer });
      return ok;
    }
    catch (err) {
      adapters.notifications.error("Export GPX", "Export KO");
      return false;
    }
  }

  async function exportAll(layer) {
    if (!layer) {
      return false;
    }
    const curSource = layerLe(layer).filename || "";
    const leafletid = layer._leaflet_id;
    const data = [{
      geojson: traceGeoJSON(layer),
      type: layerType(layer),
    }];
    selectFeature(traceStore, layer, { duree: 10000 });
    traceStore.each((value) => {
      if (!value || value._leaflet_id === leafletid) {
        return;
      }
      if (!value.feature || typeof value.toGeoJSON !== "function") {
        return;
      }
      if ((layerLe(value).filename || "") !== curSource) {
        return;
      }
      data.push({
        geojson: traceGeoJSON(value),
        type: layerType(value),
      });
      selectFeature(traceStore, value, { duree: 10000 });
    });
    try {
      const url = adapters.http.endpoint("exportGpx", "/leaflet-edit/export-gpx");
      const ok = await postExport(url, data, layer);
      events.emit("trace:exported", { mode: "all", layer: layer, count: data.length });
      return ok;
    }
    catch (err) {
      adapters.notifications.error("Export GPX", "Export KO");
      return false;
    }
  }

  async function exportMerge(layer) {
    if (!layer) {
      return false;
    }
    const curSource = layerLe(layer).filename || "";
    const data = [];
    traceStore.each((lvalue) => {
      if (!lvalue || typeof lvalue.toGeoJSON !== "function" || !lvalue.feature) {
        return;
      }
      if ((layerLe(lvalue).filename || "") !== curSource) {
        return;
      }
      let props = {};
      try {
        props = lvalue.feature.properties || {};
      }
      catch (errProps) {}
      data.push({
        geojson: traceGeoJSON(lvalue),
        type: props.type || "",
        properties: JSON.stringify(layer.feature.properties) || "",
        color: (lvalue.options && lvalue.options.color) || "",
        width: (lvalue.options && lvalue.options.weight) || "",
      });
      selectFeature(traceStore, lvalue, { duree: 10000 });
    });
    try {
      const url = adapters.http.endpoint("exportGpxMerge", "/leaflet-edit/export-gpx-merge");
      const ok = await postExport(url, data, layer);
      events.emit("trace:exported", { mode: "merge", layer: layer, count: data.length });
      return ok;
    }
    catch (err) {
      adapters.notifications.error("Export GPX", "Export KO");
      return false;
    }
  }

  return { exportCurrent, exportAll, exportMerge };
}
