/**
 * GeoJSON complet d'une trace à partir d'une de ses couches.
 * Les traces de couches groupées (parts) sont réassemblées en Multi* /
 * GeometryCollection ; sinon repli sur layer.toGeoJSON().
 */
export function traceGeoJSON(layer) {
  function single() {
    try {
      return layer.toGeoJSON();
    }
    catch (err) {
      return null;
    }
  }
  try {
    const le = (layer && layer.defaultOptions && layer.defaultOptions.leafletEdit) || {};
    const parts = le.parts || null;
    if (!Array.isArray(parts) || parts.length < 2) {
      return single();
    }
    const geoms = [];
    for (let i = 0; i < parts.length; i++) {
      let g = null;
      try {
        const fj = parts[i] && typeof parts[i].toGeoJSON === "function" ? parts[i].toGeoJSON() : null;
        g = fj && fj.geometry ? fj.geometry : null;
      }
      catch (errPart) {
        g = null;
      }
      if (!g || !g.type || g.coordinates === undefined) {
        return single();
      }
      geoms.push(g);
    }
    const kinds = {};
    geoms.forEach((g) => {
      kinds[g.type] = true;
    });
    let geometry = null;
    if (kinds.Point && Object.keys(kinds).length === 1) {
      geometry = { type: "MultiPoint", coordinates: geoms.map((g) => g.coordinates) };
    }
    else if (kinds.LineString && Object.keys(kinds).length === 1) {
      geometry = { type: "MultiLineString", coordinates: geoms.map((g) => g.coordinates) };
    }
    else if (kinds.Polygon && Object.keys(kinds).length === 1) {
      geometry = { type: "MultiPolygon", coordinates: geoms.map((g) => g.coordinates) };
    }
    else {
      geometry = { type: "GeometryCollection", geometries: geoms };
    }
    let base = null;
    try {
      base = layer.toGeoJSON();
    }
    catch (errBase) {
      base = null;
    }
    const out = { type: "Feature", geometry: geometry, properties: {} };
    if (base && base.type === "Feature") {
      out.properties = base.properties || {};
    }
    else if (layer.feature && layer.feature.type === "Feature") {
      out.properties = layer.feature.properties || {};
    }
    return out;
  }
  catch (err) {
    try {
      return layer.toGeoJSON();
    }
    catch (err2) {
      return null;
    }
  }
}
