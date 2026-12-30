export const TURF_SIMPLIFY_FALLBACK = {
  tolerance: 0.0001,
  highQuality: true,
};

/**
 * Turf.js simplify boundary and settings resolution.
 */
export function createTurfAdapter({ settings }) {
  function pluginLoaded() {
    return typeof window !== "undefined" && typeof window.turf !== "undefined" && !!window.turf.simplify;
  }

  function simplifyEnabled() {
    try {
      const turf = settings && settings.turf;
      if (!turf || !turf.operations) {
        return true;
      }
      return !!turf.operations.simplify;
    }
    catch (err) {
      return true;
    }
  }

  function simplifyOptions() {
    const out = {
      tolerance: TURF_SIMPLIFY_FALLBACK.tolerance,
      highQuality: TURF_SIMPLIFY_FALLBACK.highQuality,
    };
    try {
      const cfg = settings && settings.turf && settings.turf.simplify;
      if (!cfg) {
        return out;
      }
      const tolerance = parseFloat(cfg.tolerance);
      if (!isNaN(tolerance) && tolerance >= 0) {
        out.tolerance = tolerance;
      }
      out.highQuality = !!cfg.high_quality;
    }
    catch (err) {}
    return out;
  }

  function simplify(feature, options) {
    if (!pluginLoaded()) {
      throw new Error("turf.js non chargé");
    }
    return window.turf.simplify(feature, options);
  }

  function length(feature, options) {
    if (!pluginLoaded() || typeof window.turf.length !== "function") {
      throw new Error("turf.js length indisponible");
    }
    return window.turf.length(feature, options);
  }

  return { pluginLoaded, simplifyEnabled, simplifyOptions, simplify, length };
}
