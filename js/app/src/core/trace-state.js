/**
 * Styles d'état des traces et sélection exclusive.
 * Copie core de référence des règles historiques :
 * édition > sélection > modifié > origine.
 */
export const LE_STYLE_EDITING = {
  color: "#666",
  weight: 5,
  opacity: 0.7,
  fillOpacity: 0.7,
  dashArray: "10 10",
};
export const LE_STYLE_SELECTED = {
  color: "#6a1b9a",
  weight: 6,
  opacity: 1,
  dashArray: null,
};
export const LE_STYLE_UPDATED = {
  color: "#ff8f00",
  weight: 5,
  opacity: 1,
  dashArray: "4 6",
};

export function saveStyle(feature) {
  if (!feature || feature.orig_style) {
    return;
  }
  const o = feature.options || {};
  feature.orig_style = {
    stroke: o.stroke,
    color: o.color,
    weight: o.weight,
    opacity: o.opacity,
    lineCap: o.lineCap,
    lineJoin: o.lineJoin,
    dashArray: o.dashArray,
    dashOffset: o.dashOffset,
    fillColor: o.fillColor,
    fillOpacity: o.fillOpacity,
    fillRule: o.fillRule,
    fill: o.fill,
  };
}

export function isEditing(layer) {
  try {
    return !!(layer && layer.pm && typeof layer.pm.enabled === "function" && layer.pm.enabled());
  }
  catch (err) {
    return false;
  }
}

export function refreshTraceStyle(layer) {
  if (!layer || typeof layer.setStyle !== "function") {
    return;
  }
  saveStyle(layer);
  if (isEditing(layer)) {
    layer.setStyle(LE_STYLE_EDITING);
  }
  else if (layer.leafletEditSel) {
    layer.setStyle(LE_STYLE_SELECTED);
  }
  else if (layer.leafletEditUpd) {
    layer.setStyle(LE_STYLE_UPDATED);
  }
  else if (layer.orig_style) {
    layer.setStyle(layer.orig_style);
  }
}

export function restoreStyle(feature) {
  if (!feature) {
    return;
  }
  if (!feature.leafletEditSel && !feature.leafletEditUpd && !isEditing(feature)) {
    if (feature.orig_style) {
      feature.setStyle(feature.orig_style);
      feature.orig_style = undefined;
      try {
        delete feature.orig_style;
      }
      catch (err) {}
    }
    return;
  }
  refreshTraceStyle(feature);
}

export function setUpdated(layer) {
  if (layer) {
    layer.leafletEditUpd = true;
    refreshTraceStyle(layer);
  }
}

export function clearUpdated(layer) {
  if (layer) {
    layer.leafletEditUpd = false;
    refreshTraceStyle(layer);
  }
}

export function setSelected(layer) {
  if (layer) {
    layer.leafletEditSel = true;
    refreshTraceStyle(layer);
  }
}

export function clearSelected(layer) {
  if (layer) {
    layer.leafletEditSel = false;
    refreshTraceStyle(layer);
  }
}

export function deselectAll(traceStore, except) {
  try {
    traceStore.each((layer) => {
      if (except && except._leaflet_id !== undefined && layer._leaflet_id === except._leaflet_id) {
        return;
      }
      if (except && layer === except) {
        return;
      }
      if (layer.leafletEditSel) {
        layer.leafletEditSel = false;
        refreshTraceStyle(layer);
      }
    });
  }
  catch (err) {}
}

export function selectFeature(traceStore, layer, { duree = 0 } = {}) {
  if (!layer) {
    return;
  }
  deselectAll(traceStore, layer);
  setSelected(layer);
  refreshTraceStyle(layer);
  if (duree > 0) {
    setTimeout(() => {
      if (!layer.leafletEditSel) {
        return;
      }
      clearSelected(layer);
      refreshTraceStyle(layer);
    }, duree);
  }
}

export function unselectFeature(traceStore, layer) {
  if (!layer) {
    return;
  }
  clearSelected(layer);
  refreshTraceStyle(layer);
}

export function flashFeatures(layers, duree = 1000) {
  if (!Array.isArray(layers)) {
    layers = [layers];
  }
  layers.forEach((layer) => {
    if (layer && !layer.orig_style) {
      saveStyle(layer);
    }
  });
  const colors = ["red", "yellow"];
  const obj = { tid: 0, layers: layers };
  let index = 0;

  function changeColor() {
    if (index >= colors.length) {
      index = 0;
    }
    layers.forEach((layer) => {
      if (layer && typeof layer.setStyle === "function") {
        layer.setStyle({
          color: colors[index],
          weight: 5,
          opacity: 1,
          dashArray: "10,15",
        });
      }
    });
    index++;
    obj.tid = setTimeout(changeColor, 250);
  }
  changeColor();
  setTimeout(() => {
    clearTimeout(obj.tid);
    layers.forEach((layer) => restoreStyle(layer));
  }, duree);
  return obj;
}

export function cancelFlashFeatures(obj) {
  if (!obj) {
    return;
  }
  clearTimeout(obj.tid);
  (obj.layers || []).forEach((layer) => restoreStyle(layer));
}
