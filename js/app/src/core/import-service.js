/**
 * Trace import (GPX file contents -> Leaflet GeoJSON layers registered as
 * business traces).
 */
export function createImportService({ context, adapters, events }) {
  function importTrack(contents, file) {
    const geojson = adapters.geoJsonParser.parseGpx(contents);
    let filename = "Import GPX";
    try {
      if (file && file.name) {
        filename = String(file.name);
      }
    }
    catch (errName) {}

    const distanceMarkers = {
      lazy: true,
      offset: 1000,
      showAll: 14,
      cssClass: "leaflet-edit-km-marker",
      textFunction: (distance) => (distance / 1000) + " km",
    };

    const lay = adapters.leaflet.createGeoJsonLayer(geojson, {
      pointToLayer: (f, latlng) => adapters.leaflet.createCircleMarker(
        latlng,
        f.style || { color: "red", weight: 5 }
      ),
      distanceMarkers: distanceMarkers,
    });

    let imported = 0;
    lay.eachLayer((value) => {
      try {
        const props = (value.feature && value.feature.properties) || {};
        const label = props.name || props._label || props.description || filename;
        const tid = "import-" + Date.now() + "-" + imported + "-" +
          Math.random().toString(36).slice(2, 7);
        value.defaultOptions = value.defaultOptions || {};
        value.defaultOptions.leafletEdit = {
          nid: context.mapid,
          tid: tid,
          revision_id: null,
          description: label,
          filename: filename,
          source_fid: 0,
          _selected: false,
          _updated: false,
          _editable: true,
          _renderer: "svg",
        };
        value.defaultOptions.style = value.defaultOptions.style ||
          (value.feature && value.feature.style) || null;
        value.options = value.options || {};
        value.options.distanceMarkers = value.options.distanceMarkers || distanceMarkers;
        value.feature = value.feature || { type: "Feature", properties: {}, geometry: null };
        adapters.traceRegistration.prepare(value);
        adapters.traceRegistration.register(value, tid, label, filename);
        imported++;
      }
      catch (err) {
        console.error("[leaflet_edit] importTrack:", err);
      }
    });

    if (!imported && context.lmap) {
      try {
        lay.addTo(context.lmap);
      }
      catch (errAdd) {}
    }
    events.emit("traces:imported", { count: imported, filename: filename });
    return imported;
  }

  return { importTrack };
}
