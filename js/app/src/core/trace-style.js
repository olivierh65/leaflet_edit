/**
 * Returns the persisted/base style of a trace, never the transient
 * selected/updated/editing highlight style.
 */
export function getTraceBaseStyle(layer) {
  try {
    if (layer && layer.orig_style && (layer.orig_style.color !== undefined || layer.orig_style.weight !== undefined)) {
      return {
        color: layer.orig_style.color,
        weight: layer.orig_style.weight,
        opacity: layer.orig_style.opacity,
        lineCap: layer.orig_style.lineCap,
        lineJoin: layer.orig_style.lineJoin,
        dashArray: layer.orig_style.dashArray,
        dashOffset: layer.orig_style.dashOffset,
        fillColor: layer.orig_style.fillColor,
        fillOpacity: layer.orig_style.fillOpacity,
        fillRule: layer.orig_style.fillRule,
        fill: layer.orig_style.fill,
      };
    }
  }
  catch (err) {}
  try {
    var ds = layer && layer.defaultOptions && layer.defaultOptions.style;
    if (ds) {
      if (typeof ds === "string") {
        try {
          ds = JSON.parse(ds);
        }
        catch (e2) {
          ds = null;
        }
      }
      if (ds && typeof ds === "object") {
        return ds;
      }
    }
  }
  catch (err) {}
  try {
    var o = (layer && layer.options) || {};
    return {
      color: o.color,
      weight: o.weight,
      opacity: o.opacity,
      dashArray: o.dashArray,
      fillColor: o.fillColor,
      fillOpacity: o.fillOpacity,
      fill: o.fill,
    };
  }
  catch (err) {
    return {};
  }
}
