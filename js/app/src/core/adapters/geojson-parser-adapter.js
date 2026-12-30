/**
 * GPX text parsing boundary (togeojson global).
 */
export function createGeoJsonParserAdapter() {
  function parseGpx(text) {
    if (typeof window === "undefined" || typeof window.DOMParser !== "function") {
      throw new Error("DOMParser indisponible");
    }
    if (typeof window.gpx !== "function") {
      throw new Error("Parser togeojson (gpx) indisponible");
    }
    const content = new window.DOMParser().parseFromString(text, "text/xml");
    return window.gpx(content);
  }

  return { parseGpx };
}
