var LeafletEditApp = (function(exports) {
  "use strict";
  function createEventBus() {
    const listeners = /* @__PURE__ */ new Map();
    function on(type, handler) {
      if (typeof handler !== "function") {
        return () => {
        };
      }
      let handlers = listeners.get(type);
      if (!handlers) {
        handlers = /* @__PURE__ */ new Set();
        listeners.set(type, handlers);
      }
      handlers.add(handler);
      return () => off(type, handler);
    }
    function off(type, handler) {
      const handlers = listeners.get(type);
      if (!handlers) {
        return;
      }
      handlers.delete(handler);
      if (handlers.size === 0) {
        listeners.delete(type);
      }
    }
    function emit2(type, payload) {
      const handlers = listeners.get(type);
      if (!handlers) {
        return;
      }
      Array.from(handlers).forEach((handler) => {
        try {
          handler(payload);
        } catch (err) {
          console.error("[leaflet_edit][events] " + type + ":", err);
        }
      });
    }
    return { on, off, emit: emit2 };
  }
  function createMapContext({ mapid, map, settings }) {
    if (!map || !map.lMap) {
      throw new Error("[leaflet_edit][core] Carte Leaflet introuvable pour " + mapid);
    }
    const lmap = map.lMap;
    const editSettings = settings || {};
    const permissions = editSettings.permissions || {};
    const toolsEnabled = editSettings.tools_enabled || null;
    function can(action) {
      if (typeof permissions[action] === "undefined") {
        return true;
      }
      return !!permissions[action];
    }
    function toolEnabled(name) {
      if (!toolsEnabled) {
        return true;
      }
      return toolsEnabled.indexOf(name) !== -1;
    }
    function editState() {
      lmap.leafletEdit = lmap.leafletEdit || {};
      return lmap.leafletEdit;
    }
    function traces() {
      return map.leafletEditTraces || {};
    }
    function files() {
      return map.leafletEditFiles || {};
    }
    return {
      mapid,
      map,
      lmap,
      settings: editSettings,
      can,
      toolEnabled,
      editState,
      traces,
      files
    };
  }
  function createTraceStore({ context }) {
    function registry() {
      return context.traces();
    }
    function list() {
      const reg = registry();
      return Object.keys(reg).map((key) => reg[key]).filter(Boolean);
    }
    function each(callback) {
      list().forEach((layer) => {
        try {
          callback(layer);
        } catch (err) {
          console.warn("[leaflet_edit][trace-store] callback:", err);
        }
      });
    }
    function get(tid) {
      return registry()[tid] || null;
    }
    function selected() {
      return list().filter((layer) => !!(layer && layer.leafletEditSel));
    }
    function updated() {
      return list().filter((layer) => !!(layer && layer.leafletEditUpd));
    }
    function current() {
      try {
        const state = context.lmap.leafletEdit || {};
        const cur = state.currentTrace;
        if (cur && context.lmap.hasLayer(cur)) {
          return cur;
        }
        const sel = selected();
        if (sel.length) {
          return sel[0];
        }
        const upd = updated();
        if (upd.length) {
          return upd[0];
        }
      } catch (err) {
      }
      return null;
    }
    function setCurrent(layer) {
      context.editState().currentTrace = layer || null;
    }
    return { list, each, get, selected, updated, current, setCurrent };
  }
  function getLeaflet() {
    if (typeof window !== "undefined" && window.L) {
      return window.L;
    }
    if (typeof L !== "undefined") {
      return L;
    }
    return null;
  }
  function createLeafletAdapter(lmap) {
    function requireLeaflet() {
      const L2 = getLeaflet();
      if (!L2) {
        throw new Error("[leaflet_edit][core] Leaflet indisponible");
      }
      return L2;
    }
    function getL() {
      return getLeaflet();
    }
    function getMap() {
      return lmap;
    }
    function getContainer() {
      return lmap.getContainer();
    }
    function getZoom() {
      return lmap.getZoom();
    }
    function getMaxZoom() {
      return lmap.getMaxZoom();
    }
    function hasLayer(layer) {
      return lmap.hasLayer(layer);
    }
    function fitBounds(bounds, options) {
      return lmap.fitBounds(bounds, options);
    }
    function latLngBounds(value) {
      const L2 = requireLeaflet();
      return L2.latLngBounds(value);
    }
    function addLayer(layer) {
      if (!layer) {
        return;
      }
      try {
        lmap.addLayer(layer);
      } catch (err) {
      }
    }
    function getPanelLayers() {
      try {
        return lmap.leafletEdit && lmap.leafletEdit.LAYGROUP_CONTROL;
      } catch (err) {
        return null;
      }
    }
    function createGeoJsonLayer(geojson, options) {
      const L2 = requireLeaflet();
      return L2.geoJSON(geojson, options || {});
    }
    function createCircleMarker(latlng, options) {
      const L2 = requireLeaflet();
      return L2.circleMarker(latlng, options || {});
    }
    function removeLayer(layer) {
      if (!layer) {
        return;
      }
      try {
        layer.remove();
      } catch (err) {
      }
    }
    function addLayer(layer) {
      if (!layer) {
        return;
      }
      try {
        lmap.addLayer(layer);
      } catch (err) {
      }
    }
    function addControl(control) {
      return lmap.addControl(control);
    }
    function removeControl(control) {
      if (!control) {
        return;
      }
      try {
        lmap.removeControl(control);
      } catch (err) {
      }
    }
    function ensureControlCorner(name) {
      if (!name) {
        return null;
      }
      if (lmap._controlCorners && lmap._controlCorners[name]) {
        return lmap._controlCorners[name];
      }
      if (!lmap._controlContainer) {
        return null;
      }
      const classes = {
        topcenter: "leaflet-top leaflet-center leaflet-top-center",
        bottomcenter: "leaflet-bottom leaflet-center leaflet-bottom-center"
      };
      if (!classes[name]) {
        return null;
      }
      const L2 = requireLeaflet();
      const corner = L2.DomUtil.create("div", classes[name], lmap._controlContainer);
      corner.setAttribute("aria-hidden", "true");
      lmap._controlCorners = lmap._controlCorners || {};
      lmap._controlCorners[name] = corner;
      return corner;
    }
    function createControlHost({ position = "topcenter", className, onAdd, onRemove }) {
      const L2 = requireLeaflet();
      ensureControlCorner(position);
      const Control = L2.Control.extend({
        options: { position },
        onAdd(leafletMap) {
          const container = L2.DomUtil.create(
            "div",
            "leaflet-control " + (className || "")
          );
          L2.DomEvent.disableClickPropagation(container);
          try {
            if (typeof L2.DomEvent.disableScrollPropagation === "function") {
              L2.DomEvent.disableScrollPropagation(container);
            }
          } catch (err) {
          }
          try {
            container.addEventListener(
              "touchstart",
              function(ev) {
                ev.stopPropagation();
              },
              { passive: true }
            );
          } catch (err) {
          }
          if (typeof onAdd === "function") {
            onAdd(container, leafletMap);
          }
          return container;
        },
        onRemove() {
          if (typeof onRemove === "function") {
            onRemove();
          }
        }
      });
      const control = new Control();
      control.addTo(lmap);
      return control;
    }
    function onMapInteraction(handler) {
      if (typeof handler !== "function") {
        return () => {
        };
      }
      const events = ["movestart", "zoomstart", "dragstart", "click"];
      events.forEach((eventName) => lmap.on(eventName, handler));
      return () => {
        events.forEach((eventName) => lmap.off(eventName, handler));
      };
    }
    return {
      getL,
      getMap,
      getContainer,
      getZoom,
      getMaxZoom,
      hasLayer,
      fitBounds,
      latLngBounds,
      addLayer,
      removeLayer,
      getPanelLayers,
      createGeoJsonLayer,
      createCircleMarker,
      addControl,
      removeControl,
      ensureControlCorner,
      createControlHost,
      onMapInteraction
    };
  }
  const GEOMAN_EDIT_BUTTONS = [
    "editMode",
    "dragMode",
    "cutPolygon",
    "removalMode",
    "rotateMode",
    "editControls"
  ];
  const GEOMAN_DRAW_FALLBACKS = {
    drawMarker: true,
    drawCircleMarker: false,
    drawPolyline: true,
    drawRectangle: false,
    drawPolygon: false,
    drawCircle: false,
    drawText: false,
    oneBlock: true,
    drawControls: true,
    customControls: true
  };
  function geomanOption(geomanSettings, name) {
    if (GEOMAN_EDIT_BUTTONS.indexOf(name) !== -1) {
      return false;
    }
    const opts = geomanSettings && geomanSettings.options || {};
    if (typeof opts[name] === "undefined" || opts[name] === null) {
      return !!GEOMAN_DRAW_FALLBACKS[name];
    }
    return opts[name] !== 0 && opts[name] !== "0" && opts[name] !== false && opts[name] !== "";
  }
  function createGeomanAdapter({ lmap }) {
    function option(geomanSettings, name) {
      return geomanOption(geomanSettings, name);
    }
    function removeEditButtons() {
      try {
        const pmToolbar = lmap && lmap.pm && lmap.pm.Toolbar;
        if (!pmToolbar || typeof pmToolbar.getButtons !== "function") {
          return false;
        }
        let removed = 0;
        const tbButtons = pmToolbar.getButtons() || {};
        Object.keys(tbButtons).forEach((key) => {
          try {
            const btn = tbButtons[key];
            if (btn && btn._button && btn._button.tool === "edit") {
              btn.remove();
              try {
                delete pmToolbar.buttons[key];
              } catch (errDel) {
              }
              removed++;
            }
          } catch (errBtn) {
          }
        });
        return removed;
      } catch (errTb) {
        return false;
      }
    }
    function showToolbar() {
      try {
        if (!lmap || !lmap.pm || typeof lmap.pm.addControls !== "function") {
          return false;
        }
        try {
          if (typeof lmap.pm.removeControls === "function") {
            lmap.pm.removeControls();
          }
        } catch (errRm) {
        }
        const opts = lmap.leafletEdit && lmap.leafletEdit.geomanControlsOptions || {
          position: "topleft"
        };
        lmap.pm.addControls(opts);
        removeEditButtons();
        return true;
      } catch (err) {
        return false;
      }
    }
    function isBusy(layers) {
      try {
        const pm = lmap && lmap.pm;
        if (pm && pm.Draw && typeof pm.Draw.getActiveShape === "function" && pm.Draw.getActiveShape()) {
          return true;
        }
      } catch (errDraw) {
      }
      return (layers || []).some((layer) => {
        try {
          return !!(layer && layer.pm && typeof layer.pm.enabled === "function" && layer.pm.enabled());
        } catch (errLayer) {
          return false;
        }
      });
    }
    function enableEdit(layer, options) {
      try {
        if (!layer || !layer.pm || typeof layer.pm.enable !== "function") {
          return false;
        }
        layer.pm.enable(options || {});
        return true;
      } catch (err) {
        return false;
      }
    }
    function disableEdit(layer) {
      try {
        if (layer && layer.pm && typeof layer.pm.disable === "function") {
          layer.pm.disable();
        }
        return true;
      } catch (err) {
        return false;
      }
    }
    function enableDraw(shape) {
      try {
        if (!lmap || !lmap.pm || typeof lmap.pm.enableDraw !== "function") {
          return false;
        }
        lmap.pm.enableDraw(shape);
        return true;
      } catch (err) {
        return false;
      }
    }
    function disableDraw() {
      try {
        if (!lmap || !lmap.pm || typeof lmap.pm.disableDraw !== "function") {
          return true;
        }
        lmap.pm.disableDraw();
        return true;
      } catch (err) {
        return false;
      }
    }
    function hideToolbar() {
      try {
        if (!lmap || !lmap.pm) {
          return false;
        }
        try {
          if (typeof lmap.pm.disableDraw === "function") {
            lmap.pm.disableDraw();
          }
        } catch (errDraw) {
        }
        if (typeof lmap.pm.removeControls === "function") {
          lmap.pm.removeControls();
        }
        return true;
      } catch (err) {
        return false;
      }
    }
    return {
      option,
      removeEditButtons,
      showToolbar,
      hideToolbar,
      isBusy,
      enableEdit,
      disableEdit,
      enableDraw,
      disableDraw
    };
  }
  function getTraceBaseStyle$1(layer) {
    try {
      if (layer && layer.orig_style && (layer.orig_style.color !== void 0 || layer.orig_style.weight !== void 0)) {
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
          fill: layer.orig_style.fill
        };
      }
    } catch (err) {
    }
    try {
      var ds = layer && layer.defaultOptions && layer.defaultOptions.style;
      if (ds) {
        if (typeof ds === "string") {
          try {
            ds = JSON.parse(ds);
          } catch (e2) {
            ds = null;
          }
        }
        if (ds && typeof ds === "object") {
          return ds;
        }
      }
    } catch (err) {
    }
    try {
      var o = layer && layer.options || {};
      return {
        color: o.color,
        weight: o.weight,
        opacity: o.opacity,
        dashArray: o.dashArray,
        fillColor: o.fillColor,
        fillOpacity: o.fillOpacity,
        fill: o.fill
      };
    } catch (err) {
      return {};
    }
  }
  const ARROWHEADS_FALLBACK = {
    yawn: 50,
    size: "30px",
    frequency: "endonly",
    fill: true,
    contrast: true
  };
  function parseCssColor(input) {
    if (input === void 0 || input === null) {
      return null;
    }
    let s = String(input).trim().toLowerCase();
    if (!s) {
      return null;
    }
    const named = {
      black: "#000000",
      white: "#ffffff",
      red: "#ff0000",
      lime: "#00ff00",
      blue: "#0000ff",
      yellow: "#ffff00",
      cyan: "#00ffff",
      aqua: "#00ffff",
      magenta: "#ff00ff",
      fuchsia: "#ff00ff",
      gray: "#808080",
      grey: "#808080",
      green: "#008000",
      maroon: "#800000",
      navy: "#000080",
      olive: "#808000",
      purple: "#800080",
      silver: "#c0c0c0",
      teal: "#008080",
      orange: "#ffa500"
    };
    if (named[s]) {
      s = named[s];
    }
    let m = /^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
    if (m) {
      let h2 = m[1];
      if (h2.length === 3) {
        h2 = h2.charAt(0) + h2.charAt(0) + h2.charAt(1) + h2.charAt(1) + h2.charAt(2) + h2.charAt(2);
      }
      return {
        r: parseInt(h2.substr(0, 2), 16),
        g: parseInt(h2.substr(2, 2), 16),
        b: parseInt(h2.substr(4, 2), 16)
      };
    }
    m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(s);
    if (m) {
      return { r: Math.min(255, +m[1]), g: Math.min(255, +m[2]), b: Math.min(255, +m[3]) };
    }
    return null;
  }
  function contrastColor(input) {
    try {
      const rgb = parseCssColor(input);
      if (!rgb) {
        return "#000000";
      }
      const mx = Math.max(rgb.r, rgb.g, rgb.b) / 255;
      const mn = Math.min(rgb.r, rgb.g, rgb.b) / 255;
      if (mx - mn < 0.12) {
        const lum = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
        return lum > 140 ? "#000000" : "#ffffff";
      }
      const hx = (v) => {
        const s = Math.round(Math.max(0, Math.min(255, v))).toString(16);
        return s.length < 2 ? "0" + s : s;
      };
      return "#" + hx(255 - rgb.r) + hx(255 - rgb.g) + hx(255 - rgb.b);
    } catch (err) {
      return "#000000";
    }
  }
  function createArrowheadsAdapter({ settings }) {
    const config = settings || {};
    function pluginLoaded() {
      try {
        const L2 = typeof window !== "undefined" ? window.L : void 0;
        return !!(L2 && L2.Polyline && L2.Polyline.prototype && typeof L2.Polyline.prototype.arrowheads === "function");
      } catch (err) {
        return false;
      }
    }
    function defaults() {
      const out = {
        yawn: ARROWHEADS_FALLBACK.yawn,
        size: ARROWHEADS_FALLBACK.size,
        frequency: ARROWHEADS_FALLBACK.frequency,
        fill: ARROWHEADS_FALLBACK.fill,
        contrast: ARROWHEADS_FALLBACK.contrast
      };
      try {
        const cfg = config.arrowheads;
        if (!cfg) {
          return out;
        }
        const yawn = parseInt(cfg.yawn, 10);
        if (!isNaN(yawn)) {
          out.yawn = Math.min(120, Math.max(10, yawn));
        }
        const size = (cfg.size || "").toString().trim();
        if (size !== "") {
          out.size = size;
        }
        out.fill = !!cfg.fill;
        out.contrast = !(cfg.contrast === false || cfg.contrast === 0 || cfg.contrast === "0");
        const mode = (cfg.frequency_mode || "endonly").toString();
        const value = (cfg.frequency_value || "").toString().trim();
        if (mode === "allvertices" || mode === "endonly") {
          out.frequency = mode;
        } else if (mode === "count") {
          const n = parseInt(value, 10);
          out.frequency = !isNaN(n) && n > 0 ? n : ARROWHEADS_FALLBACK.frequency;
        } else if (mode === "distance") {
          out.frequency = /^\d+(\.\d+)?(m|px)$/.test(value) ? value : ARROWHEADS_FALLBACK.frequency;
        }
      } catch (err) {
      }
      return out;
    }
    function clear(layer) {
      try {
        if (layer && typeof layer.deleteArrowheads === "function") {
          layer.deleteArrowheads();
        }
      } catch (err) {
      }
    }
    function refresh(layer, enabled) {
      try {
        if (!layer || typeof layer.arrowheads !== "function" || typeof layer.deleteArrowheads !== "function") {
          return;
        }
        try {
          layer.deleteArrowheads();
        } catch (e) {
        }
        if (!enabled || !layer._map) {
          return;
        }
        const arrowOpts = defaults();
        if (arrowOpts.contrast) {
          try {
            const baseSt = getTraceBaseStyle$1(layer);
            const baseColor = baseSt && baseSt.color || layer.options && layer.options.color || "#3388ff";
            const contrast = contrastColor(baseColor);
            arrowOpts.color = contrast;
            arrowOpts.fillColor = contrast;
          } catch (eColor) {
          }
        }
        layer.arrowheads(arrowOpts);
        if (typeof layer._reset === "function") {
          layer._reset();
        }
      } catch (err) {
      }
    }
    return { pluginLoaded, defaults, clear, refresh };
  }
  function createDistanceMarkersAdapter() {
    function remove2(layer) {
      try {
        if (layer && typeof layer.removeDistanceMarkers === "function") {
          layer.removeDistanceMarkers();
        }
      } catch (err) {
      }
    }
    function hasPlugin(layer) {
      return !!(layer && typeof layer.addDistanceMarkers === "function");
    }
    return { remove: remove2, hasPlugin };
  }
  function createNotificationAdapter({ lmap }) {
    function notify(type, title, message) {
      try {
        const n = lmap && lmap.notification;
        if (n && typeof n[type] === "function") {
          n[type](title, message);
          return;
        }
      } catch (err) {
      }
      try {
        if (type === "error") {
          console.error("[leaflet_edit] " + title + ": " + message);
        } else {
          console.log("[leaflet_edit] " + title + ": " + message);
        }
      } catch (err2) {
      }
    }
    return {
      notify,
      info: (title, message) => notify("info", title, message),
      warning: (title, message) => notify("warning", title, message),
      error: (title, message) => notify("error", title, message),
      success: (title, message) => notify("success", title, message)
    };
  }
  function createFullscreenAdapter({ lmap }) {
    function isFullscreen() {
      try {
        return !!(typeof document !== "undefined" && document.fullscreenElement);
      } catch (err) {
        return false;
      }
    }
    function toggle() {
      try {
        if (isFullscreen()) {
          document.exitFullscreen();
          return false;
        }
        const el = lmap.getContainer();
        if (el.requestFullscreen) {
          el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
        return true;
      } catch (err) {
        console.error("[leaflet_edit] fullscreen:", err);
        return false;
      }
    }
    return { isFullscreen, toggle };
  }
  function createLocateAdapter({ lmap, leaflet, notifications }) {
    function getOrCreateControl() {
      lmap.leafletEdit = lmap.leafletEdit || {};
      const existing = lmap.leafletEdit.locateControl;
      if (existing) {
        return existing;
      }
      const L2 = leaflet.getL();
      if (!L2 || !L2.control || typeof L2.control.locate !== "function") {
        throw new Error("locate lib missing");
      }
      const locateCtrl = L2.control.locate({
        strings: { title: "Où suis-je ???" },
        position: "bottomright"
      });
      lmap.addControl(locateCtrl);
      try {
        const el = locateCtrl.getContainer ? locateCtrl.getContainer() : null;
        if (el) {
          el.style.display = "none";
        }
      } catch (errHide) {
      }
      lmap.leafletEdit.locateControl = locateCtrl;
      return locateCtrl;
    }
    function start() {
      try {
        const locateCtrl = getOrCreateControl();
        if (locateCtrl && typeof locateCtrl.start === "function") {
          locateCtrl.start();
          return true;
        }
      } catch (err) {
      }
      notifications.warning("Outils", "Localisation désactivée dans la configuration.");
      return false;
    }
    return { start, getOrCreateControl };
  }
  function createFilePickerAdapter() {
    function pickTextFile({ accept = ".GPX", onLoaded } = {}) {
      return new Promise((resolve, reject) => {
        if (typeof document === "undefined") {
          reject(new Error("DOM indisponible"));
          return;
        }
        const previous = document.getElementById("leaflet_edit-file-input");
        if (previous) {
          previous.remove();
        }
        const input = document.createElement("input");
        input.setAttribute("type", "file");
        input.setAttribute("id", "leaflet_edit-file-input");
        input.setAttribute("accept", accept);
        input.style.display = "none";
        document.body.appendChild(input);
        input.addEventListener("change", () => {
          const file = input.files && input.files[0];
          input.remove();
          if (!file) {
            resolve(null);
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            try {
              if (typeof onLoaded === "function") {
                onLoaded(reader.result, file);
              }
              resolve(file);
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = () => reject(reader.error || new Error("Lecture du fichier impossible"));
          reader.readAsText(file);
        }, { once: true });
        input.click();
      });
    }
    return { pickTextFile };
  }
  function createHttpAdapter({ context }) {
    function endpoint(key, fallback) {
      try {
        const endpoints = context.settings && context.settings.endpoints;
        if (endpoints && endpoints[key]) {
          return endpoints[key];
        }
      } catch (err) {
      }
      return fallback;
    }
    async function fetchCsrfToken(path) {
      const tokenUrl = endpoint("csrfTokenUrl", "/leaflet-edit/csrf-token?path=");
      const response = await fetch(tokenUrl + encodeURIComponent(path), {
        method: "GET",
        credentials: "same-origin",
        headers: {
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest"
        }
      });
      if (!response.ok) {
        const err = new Error("CSRF token HTTP " + response.status);
        err.status = response.status;
        throw err;
      }
      const data = await response.json();
      if (!data || !data.token) {
        throw new Error("CSRF token absent");
      }
      return data.token;
    }
    async function ensureCsrfToken(url) {
      if (url.indexOf("token=") !== -1) {
        return url;
      }
      const path = url.replace(/^\//, "").split("?")[0];
      const token = await fetchCsrfToken(path);
      return url + (url.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(token);
    }
    async function postForm(url, formData) {
      const response = await fetch(url, {
        method: "POST",
        body: formData,
        credentials: "same-origin",
        headers: {
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest"
        }
      });
      let data = null;
      try {
        data = await response.json();
      } catch (err) {
      }
      if (!response.ok) {
        const err = new Error("HTTP " + response.status);
        err.status = response.status;
        err.response = data;
        throw err;
      }
      return data;
    }
    return { endpoint, ensureCsrfToken, postForm };
  }
  function createWindowAdapter({ lmap, leaflet }) {
    function available() {
      try {
        const L2 = leaflet.getL();
        return !!(L2 && L2.control && typeof L2.control.window === "function");
      } catch (err) {
        return false;
      }
    }
    function open(options) {
      if (!available()) {
        return null;
      }
      const L2 = leaflet.getL();
      const win = L2.control.window(lmap, options || {});
      if (typeof win.show === "function") {
        win.show();
      }
      return win;
    }
    function close(win) {
      if (!win) {
        return;
      }
      try {
        win.close();
      } catch (err) {
      }
    }
    function on(win, eventName, handler) {
      if (!win || typeof win.on !== "function") {
        return;
      }
      try {
        win.on(eventName, handler);
      } catch (err) {
      }
    }
    return { available, open, close, on };
  }
  function createDownloadAdapter() {
    function downloadText({ filename, content, mime = "text/octet-stream" }) {
      const isIE = !!document.documentMode;
      if (isIE && window.navigator && typeof window.navigator.msSaveBlob === "function") {
        window.navigator.msSaveBlob(new Blob([content], { type: mime }), filename);
        return;
      }
      const conv = document.createElement("a");
      conv.setAttribute(
        "href",
        "data:" + mime + ";charset=utf-8," + encodeURIComponent(content)
      );
      conv.setAttribute("download", filename);
      conv.style.display = "none";
      document.body.appendChild(conv);
      conv.click();
      document.body.removeChild(conv);
    }
    return { downloadText };
  }
  function createGeoJsonParserAdapter() {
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
  const TURF_SIMPLIFY_FALLBACK = {
    tolerance: 1e-4,
    highQuality: true
  };
  function createTurfAdapter({ settings }) {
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
      } catch (err) {
        return true;
      }
    }
    function simplifyOptions() {
      const out = {
        tolerance: TURF_SIMPLIFY_FALLBACK.tolerance,
        highQuality: TURF_SIMPLIFY_FALLBACK.highQuality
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
      } catch (err) {
      }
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
  function createTraceRegistrationAdapter({ context }) {
    function prepare(layer) {
      if (typeof window !== "undefined" && typeof window.processLoadedData === "function") {
        window.processLoadedData(layer);
        return true;
      }
      return false;
    }
    function register(layer, tid, label, filename) {
      const map = context.map;
      if (map && typeof map.registerTraceLayer === "function") {
        map.registerTraceLayer(layer, tid, label, filename, false);
        return true;
      }
      if (context.lmap && !context.lmap.hasLayer(layer)) {
        try {
          layer.addTo(context.lmap);
        } catch (err) {
        }
      }
      map.leafletEditTraces = map.leafletEditTraces || {};
      map.leafletEditTraces[tid] = layer;
      return true;
    }
    return { prepare, register };
  }
  const ICON_VALIDATE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  const ICON_CANCEL = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  function createConfirmBarAdapter({ lmap, leaflet }) {
    let bar = null;
    function clearState() {
      try {
        const le = lmap.leafletEdit || {};
        if (le.editConfirmBar) {
          leaflet.removeControl(le.editConfirmBar);
          le.editConfirmBar = null;
        }
      } catch (err) {
      }
    }
    function hide() {
      if (bar) {
        leaflet.removeControl(bar);
        bar = null;
      }
      clearState();
    }
    function show({ validateTitle, onValidate, cancelTitle, onCancel } = {}) {
      hide();
      const L2 = leaflet.getL();
      if (!L2 || typeof L2.cascadeButtons !== "function") {
        return null;
      }
      leaflet.ensureControlCorner("bottomcenter");
      bar = L2.cascadeButtons(
        [
          {
            icon: ICON_VALIDATE,
            title: validateTitle || "Valider",
            command: () => {
              try {
                if (typeof onValidate === "function") {
                  onValidate();
                }
              } catch (err) {
              }
            }
          },
          {
            icon: ICON_CANCEL,
            title: cancelTitle || "Annuler",
            command: () => {
              try {
                if (typeof onCancel === "function") {
                  onCancel();
                }
              } catch (err) {
              }
            }
          }
        ],
        {
          position: "bottomcenter",
          direction: "horizontal",
          className: "leaflet-control-editConfirm"
        }
      ).addTo(lmap);
      const le = lmap.leafletEdit = lmap.leafletEdit || {};
      le.editConfirmBar = bar;
      return bar;
    }
    return { show, hide };
  }
  function createStyleEditorAdapter({ lmap, leaflet }) {
    function available() {
      const L2 = leaflet.getL();
      return !!(L2 && L2.control && typeof L2.control.styleEditor === "function");
    }
    function ensure(onChanged) {
      if (!available()) {
        return null;
      }
      try {
        const le = lmap.leafletEdit = lmap.leafletEdit || {};
        if (!le.styleEditor) {
          const L2 = leaflet.getL();
          const ctl = L2.control.styleEditor({ showTooltip: false });
          ctl.options.map = lmap;
          if (typeof ctl.createUi === "function") {
            ctl.createUi();
          }
          le.styleEditor = ctl;
          if (typeof onChanged === "function") {
            lmap.on("styleeditor:changed", onChanged);
          }
        }
        return le.styleEditor;
      } catch (err) {
        return null;
      }
    }
    function isEnabled() {
      try {
        const ctl = lmap.leafletEdit && lmap.leafletEdit.styleEditor;
        return !!(ctl && typeof ctl.isEnabled === "function" && ctl.isEnabled());
      } catch (err) {
        return false;
      }
    }
    function enable(layer) {
      const ctl = ensure();
      if (!ctl || typeof ctl.enable !== "function") {
        return false;
      }
      try {
        ctl.enable(layer);
        return true;
      } catch (err) {
        return false;
      }
    }
    function disable() {
      try {
        const ctl = lmap.leafletEdit && lmap.leafletEdit.styleEditor;
        if (ctl && typeof ctl.disable === "function") {
          ctl.disable();
        }
        return true;
      } catch (err) {
        return false;
      }
    }
    function stamp(layer) {
      try {
        const L2 = leaflet.getL();
        if (L2 && typeof L2.stamp === "function") {
          return L2.stamp(layer);
        }
      } catch (err) {
      }
      return layer ? layer._leaflet_id : null;
    }
    return { available, ensure, isEnabled, enable, disable, stamp };
  }
  function createToolService({ context, traceStore, adapters, events }) {
    const state = {
      arrows: false,
      kmPoints: false
    };
    try {
      const legacyState = context.editState();
      state.arrows = !!legacyState.arrows;
      state.kmPoints = !!legacyState.kmPoints;
    } catch (err) {
    }
    function syncLegacyState() {
      try {
        const legacyState = context.editState();
        legacyState.arrows = state.arrows;
        legacyState.kmPoints = state.kmPoints;
      } catch (err) {
      }
    }
    function isArrowsEnabled() {
      return !!state.arrows;
    }
    function setArrowsEnabled(enabled) {
      try {
        if (enabled && !adapters.arrowheads.pluginLoaded()) {
          adapters.notifications.error(
            "Flèches de sens",
            "Librairie leaflet-arrowheads non chargée (outil désactivé dans la configuration)."
          );
          return false;
        }
        state.arrows = !!enabled;
        syncLegacyState();
        traceStore.each((layer) => {
          if (enabled) {
            adapters.arrowheads.refresh(layer, true);
          } else {
            adapters.arrowheads.clear(layer);
          }
        });
        adapters.notifications.info(
          "Flèches de sens",
          enabled ? "Flèches de sens affichées." : "Flèches de sens masquées."
        );
        events.emit("tool:changed", { tool: "arrows", enabled: state.arrows });
        return state.arrows;
      } catch (err) {
        return state.arrows;
      }
    }
    function toggleArrows() {
      return setArrowsEnabled(!state.arrows);
    }
    function clearArrows(layer) {
      adapters.arrowheads.clear(layer);
    }
    function refreshArrows(layer) {
      adapters.arrowheads.refresh(layer, state.arrows);
    }
    function isKmPointsEnabled() {
      return !!state.kmPoints;
    }
    function setKmPointsEnabled(enabled) {
      try {
        state.kmPoints = !!enabled;
        syncLegacyState();
        if (!enabled) {
          traceStore.each((layer) => adapters.distanceMarkers.remove(layer));
        }
        adapters.notifications.info(
          "Points km",
          enabled ? "Points kilométriques affichés au survol." : "Points kilométriques masqués."
        );
        events.emit("tool:changed", { tool: "kmPoints", enabled: state.kmPoints });
        return state.kmPoints;
      } catch (err) {
        return state.kmPoints;
      }
    }
    function toggleKmPoints() {
      return setKmPointsEnabled(!state.kmPoints);
    }
    function isFullscreen() {
      return adapters.fullscreen.isFullscreen();
    }
    function toggleFullscreen() {
      return adapters.fullscreen.toggle();
    }
    function zoomToTraces() {
      try {
        const drupalMap = context.map;
        let bounds = drupalMap.bounds && drupalMap.bounds.isValid() ? drupalMap.bounds : null;
        if (!bounds && drupalMap.boundsAll && drupalMap.boundsAll.isValid()) {
          bounds = drupalMap.boundsAll;
        }
        if (bounds) {
          console.log("[leaflet_edit] zoomToTraces:", bounds.toBBoxString());
          adapters.leaflet.fitBounds(bounds);
          return true;
        }
        adapters.notifications.info("Outils", "Aucune trace a cadrer.");
      } catch (err) {
        console.error("[leaflet_edit] zoomToTraces:", err);
      }
      return false;
    }
    function locateMe() {
      return adapters.locate.start();
    }
    return {
      isArrowsEnabled,
      setArrowsEnabled,
      toggleArrows,
      clearArrows,
      refreshArrows,
      isKmPointsEnabled,
      setKmPointsEnabled,
      toggleKmPoints,
      isFullscreen,
      toggleFullscreen,
      zoomToTraces,
      locateMe
    };
  }
  function createActionService({ context, traceStore, adapters, events, services }) {
    function requireCurrent(title, message) {
      const current = traceStore.current();
      if (!current) {
        adapters.notifications.warning(title, message);
        return null;
      }
      return current;
    }
    async function importFile(fileType) {
      try {
        const file = await adapters.filePicker.pickTextFile({
          accept: "." + fileType,
          onLoaded: (contents, selectedFile) => {
            services.import.importTrack(contents, selectedFile);
          }
        });
        if (file) {
          events.emit("action:executed", { action: "import", fileType });
        }
        return !!file;
      } catch (err) {
        console.error("[leaflet_edit][actions] import " + fileType + ":", err);
        adapters.notifications.error(
          "Import",
          "Import " + fileType + " impossible : " + (err && err.message || "?")
        );
        return false;
      }
    }
    function importGPX() {
      return importFile("GPX");
    }
    function importGeoJSON() {
      return importFile("GeoJSON");
    }
    function saveCurrentTrace() {
      const current = requireCurrent(
        "Save",
        "Aucune trace a sauvegarder. Touchez d'abord une trace."
      );
      if (!current) {
        return false;
      }
      services.save.saveTrace(current);
      events.emit("action:executed", { action: "save", layer: current });
      return true;
    }
    function saveAllTraces() {
      const updated = traceStore.updated();
      if (!updated.length) {
        adapters.notifications.info("Save", "Aucune modification a sauvegarder.");
        return false;
      }
      updated.forEach((layer) => {
        if (layer) {
          services.save.saveTrace(layer);
        }
      });
      events.emit("action:executed", { action: "save-all", count: updated.length });
      return true;
    }
    function exportCurrentTrace() {
      const current = requireCurrent(
        "Export GPX",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.export.exportCurrent(current);
      events.emit("action:executed", { action: "export", layer: current });
      return true;
    }
    function exportAllTraces() {
      const current = requireCurrent(
        "Export GPX",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.export.exportAll(current);
      events.emit("action:executed", { action: "export-all", layer: current });
      return true;
    }
    function exportAllMergeTraces() {
      const current = requireCurrent(
        "Export GPX",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.export.exportMerge(current);
      events.emit("action:executed", { action: "export-all-merge", layer: current });
      return true;
    }
    function openNewTraceDialog() {
      services.newTrace.open();
      events.emit("action:executed", { action: "new-trace" });
      return true;
    }
    function editCurrentTrace() {
      const current = requireCurrent(
        "Edit",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.traceEdit.editTrace(current);
      events.emit("action:executed", { action: "edit", layer: current });
      return true;
    }
    function simplifyCurrentTrace() {
      const current = requireCurrent(
        "Simplify",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.traceEdit.simplifyTrace(current);
      events.emit("action:executed", { action: "simplify", layer: current });
      return true;
    }
    function deleteCurrentTrace() {
      const current = requireCurrent(
        "Delete",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.traceEdit.deleteTrace(current);
      events.emit("action:executed", { action: "delete", layer: current });
      return true;
    }
    function editStyleInteractive() {
      if (services.styleSession.isActive()) {
        services.styleSession.finish(true);
        events.emit("action:executed", { action: "style-finish" });
        return true;
      }
      const current = requireCurrent(
        "Style interactif",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.styleSession.open(current);
      events.emit("action:executed", { action: "style", layer: current });
      return true;
    }
    function showTraceInfo() {
      const current = requireCurrent(
        "Infos",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      services.traceInfo.showTraceInfo(current);
      events.emit("action:executed", { action: "info", layer: current });
      return true;
    }
    function openCurrentFileDetail() {
      const current = requireCurrent(
        "Fichier",
        "Touchez d'abord une trace sur la carte."
      );
      if (!current) {
        return false;
      }
      let fid = 0;
      try {
        const le = current.defaultOptions && current.defaultOptions.leafletEdit || current.options && current.options.leafletEdit || {};
        fid = le.source_fid || 0;
      } catch (err) {
      }
      services.fileDetail.showFileDetail(fid);
      events.emit("action:executed", { action: "file-detail", layer: current, fid });
      return true;
    }
    return {
      importFile,
      importGPX,
      importGeoJSON,
      saveCurrentTrace,
      saveAllTraces,
      exportCurrentTrace,
      exportAllTraces,
      exportAllMergeTraces,
      openNewTraceDialog,
      editCurrentTrace,
      simplifyCurrentTrace,
      deleteCurrentTrace,
      editStyleInteractive,
      showTraceInfo,
      openCurrentFileDetail
    };
  }
  function createImportService({ context, adapters, events }) {
    function importTrack(contents, file) {
      const geojson = adapters.geoJsonParser.parseGpx(contents);
      let filename = "Import GPX";
      try {
        if (file && file.name) {
          filename = String(file.name);
        }
      } catch (errName) {
      }
      const distanceMarkers = {
        lazy: true,
        offset: 1e3,
        showAll: 14,
        cssClass: "leaflet-edit-km-marker",
        textFunction: (distance) => distance / 1e3 + " km"
      };
      const lay = adapters.leaflet.createGeoJsonLayer(geojson, {
        pointToLayer: (f, latlng) => adapters.leaflet.createCircleMarker(
          latlng,
          f.style || { color: "red", weight: 5 }
        ),
        distanceMarkers
      });
      let imported = 0;
      lay.eachLayer((value) => {
        try {
          const props = value.feature && value.feature.properties || {};
          const label = props.name || props._label || props.description || filename;
          const tid = "import-" + Date.now() + "-" + imported + "-" + Math.random().toString(36).slice(2, 7);
          value.defaultOptions = value.defaultOptions || {};
          value.defaultOptions.leafletEdit = {
            nid: context.mapid,
            tid,
            revision_id: null,
            description: label,
            filename,
            source_fid: 0,
            _selected: false,
            _updated: false,
            _editable: true,
            _renderer: "svg"
          };
          value.defaultOptions.style = value.defaultOptions.style || value.feature && value.feature.style || null;
          value.options = value.options || {};
          value.options.distanceMarkers = value.options.distanceMarkers || distanceMarkers;
          value.feature = value.feature || { type: "Feature", properties: {}, geometry: null };
          adapters.traceRegistration.prepare(value);
          adapters.traceRegistration.register(value, tid, label, filename);
          imported++;
        } catch (err) {
          console.error("[leaflet_edit] importTrack:", err);
        }
      });
      if (!imported && context.lmap) {
        try {
          lay.addTo(context.lmap);
        } catch (errAdd) {
        }
      }
      events.emit("traces:imported", { count: imported, filename });
      return imported;
    }
    return { importTrack };
  }
  function escapeHtml(value) {
    return String(value === void 0 || value === null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function traceGeoJSON(layer) {
    function single() {
      try {
        return layer.toGeoJSON();
      } catch (err) {
        return null;
      }
    }
    try {
      const le = layer && layer.defaultOptions && layer.defaultOptions.leafletEdit || {};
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
        } catch (errPart) {
          g = null;
        }
        if (!g || !g.type || g.coordinates === void 0) {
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
      } else if (kinds.LineString && Object.keys(kinds).length === 1) {
        geometry = { type: "MultiLineString", coordinates: geoms.map((g) => g.coordinates) };
      } else if (kinds.Polygon && Object.keys(kinds).length === 1) {
        geometry = { type: "MultiPolygon", coordinates: geoms.map((g) => g.coordinates) };
      } else {
        geometry = { type: "GeometryCollection", geometries: geoms };
      }
      let base = null;
      try {
        base = layer.toGeoJSON();
      } catch (errBase) {
        base = null;
      }
      const out = { type: "Feature", geometry, properties: {} };
      if (base && base.type === "Feature") {
        out.properties = base.properties || {};
      } else if (layer.feature && layer.feature.type === "Feature") {
        out.properties = layer.feature.properties || {};
      }
      return out;
    } catch (err) {
      try {
        return layer.toGeoJSON();
      } catch (err2) {
        return null;
      }
    }
  }
  const LE_STYLE_EDITING = {
    color: "#666",
    weight: 5,
    opacity: 0.7,
    fillOpacity: 0.7,
    dashArray: "10 10"
  };
  const LE_STYLE_SELECTED = {
    color: "#6a1b9a",
    weight: 6,
    opacity: 1,
    dashArray: null
  };
  const LE_STYLE_UPDATED = {
    color: "#ff8f00",
    weight: 5,
    opacity: 1,
    dashArray: "4 6"
  };
  function saveStyle(feature) {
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
      fill: o.fill
    };
  }
  function isEditing(layer) {
    try {
      return !!(layer && layer.pm && typeof layer.pm.enabled === "function" && layer.pm.enabled());
    } catch (err) {
      return false;
    }
  }
  function refreshTraceStyle(layer) {
    if (!layer || typeof layer.setStyle !== "function") {
      return;
    }
    saveStyle(layer);
    if (isEditing(layer)) {
      layer.setStyle(LE_STYLE_EDITING);
    } else if (layer.leafletEditSel) {
      layer.setStyle(LE_STYLE_SELECTED);
    } else if (layer.leafletEditUpd) {
      layer.setStyle(LE_STYLE_UPDATED);
    } else if (layer.orig_style) {
      layer.setStyle(layer.orig_style);
    }
  }
  function restoreStyle(feature) {
    if (!feature) {
      return;
    }
    if (!feature.leafletEditSel && !feature.leafletEditUpd && !isEditing(feature)) {
      if (feature.orig_style) {
        feature.setStyle(feature.orig_style);
        feature.orig_style = void 0;
        try {
          delete feature.orig_style;
        } catch (err) {
        }
      }
      return;
    }
    refreshTraceStyle(feature);
  }
  function setUpdated(layer) {
    if (layer) {
      layer.leafletEditUpd = true;
      refreshTraceStyle(layer);
    }
  }
  function clearUpdated(layer) {
    if (layer) {
      layer.leafletEditUpd = false;
      refreshTraceStyle(layer);
    }
  }
  function setSelected$1(layer) {
    if (layer) {
      layer.leafletEditSel = true;
      refreshTraceStyle(layer);
    }
  }
  function clearSelected(layer) {
    if (layer) {
      layer.leafletEditSel = false;
      refreshTraceStyle(layer);
    }
  }
  function deselectAll(traceStore, except) {
    try {
      traceStore.each((layer) => {
        if (except && except._leaflet_id !== void 0 && layer._leaflet_id === except._leaflet_id) {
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
    } catch (err) {
    }
  }
  function selectFeature(traceStore, layer, { duree = 0 } = {}) {
    if (!layer) {
      return;
    }
    deselectAll(traceStore, layer);
    setSelected$1(layer);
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
  function flashFeatures(layers, duree = 1e3) {
    if (!Array.isArray(layers)) {
      layers = [layers];
    }
    layers.forEach((layer) => {
      if (layer && !layer.orig_style) {
        saveStyle(layer);
      }
    });
    const colors = ["red", "yellow"];
    const obj = { tid: 0, layers };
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
            dashArray: "10,15"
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
  function cancelFlashFeatures(obj) {
    if (!obj) {
      return;
    }
    clearTimeout(obj.tid);
    (obj.layers || []).forEach((layer) => restoreStyle(layer));
  }
  function createSaveService({ context, adapters, events }) {
    const state = { busyModal: null };
    function showBusy(title, message) {
      hideBusy();
      const content = '<div class="leaflet-edit-busy"><div class="leaflet-edit-spinner"></div><p>' + escapeHtml(message || "Veuillez patienter…") + "</p></div>";
      document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
        detail: {
          id: "busy",
          title: title || "Opération en cours",
          content,
          confirmTitle: null,
          cancelTitle: "Annuler",
          hasConfirm: false,
          hasCancel: false,
          onConfirm: null,
          onCancel: hideBusy
        }
      }));
      const win = { id: "busy", close: hideBusy };
      state.busyModal = win;
      try {
        context.editState().busyModal = win;
      } catch (err) {
      }
      return win;
    }
    function hideBusy() {
      const win = state.busyModal;
      state.busyModal = null;
      if (win) {
        document.dispatchEvent(new CustomEvent("leaflet-edit-modal-close"));
      }
      try {
        if (context.editState().busyModal && context.editState().busyModal !== win) {
          const other = context.editState().busyModal;
          context.editState().busyModal = null;
          try {
            other.close();
          } catch (err2) {
          }
        }
        context.editState().busyModal = null;
      } catch (err) {
      }
    }
    async function saveTrace(layer) {
      if (!layer) {
        return false;
      }
      const le = layer.defaultOptions && layer.defaultOptions.leafletEdit || layer.options && layer.options.leafletEdit || {};
      const tid = le.tid || layer._geofileTid || null;
      if (!tid) {
        adapters.notifications.error("Save", "Trace sans identifiant (rechargez la carte).");
        return false;
      }
      let saveGeojson = null;
      try {
        saveGeojson = traceGeoJSON(layer);
      } catch (errGj) {
        saveGeojson = null;
      }
      if (!saveGeojson) {
        adapters.notifications.error("Save", "Géométrie illisible (rechargez la carte).");
        return false;
      }
      const fd = new FormData();
      fd.append("geojson", JSON.stringify(saveGeojson));
      try {
        const baseStyle = getTraceBaseStyle$1(layer);
        fd.append("style", JSON.stringify({
          color: baseStyle.color,
          weight: baseStyle.weight,
          dashArray: baseStyle.dashArray || null
        }));
      } catch (err) {
      }
      showBusy("Sauvegarde", "Sauvegarde de la trace en cours…");
      try {
        const saveBase = adapters.http.endpoint("saveTrace", "/leaflet-edit/trace").split("?")[0];
        let saveUrl = saveBase + "/" + tid;
        saveUrl = await adapters.http.ensureCsrfToken(saveUrl);
        const response = await adapters.http.postForm(saveUrl, fd);
        hideBusy();
        if (response && response.success) {
          adapters.notifications.success("Save", "Saved (révision " + response.revision_id + ")");
          try {
            layer.defaultOptions.leafletEdit.revision_id = response.revision_id;
          } catch (errRev) {
          }
          clearUpdated(layer);
          events.emit("trace:saved", { layer, response });
          return true;
        }
        adapters.notifications.error(
          "Save",
          "file not uploaded: " + (response && response.message || "?")
        );
        return false;
      } catch (err) {
        hideBusy();
        let detail = "";
        try {
          const resp = err && err.response ? err.response : null;
          if (resp && (resp.message || resp.error)) {
            detail = " - " + (resp.message || resp.error);
          }
        } catch (errDetail) {
        }
        adapters.notifications.error(
          "Save",
          "file not uploaded (" + (err && err.status || "?") + ")" + detail
        );
        return false;
      }
    }
    async function updateTrace(tid, label, style) {
      try {
        if (!tid) {
          return false;
        }
        const saveBase = adapters.http.endpoint("updateTrace", "/leaflet-edit/trace").split("?")[0];
        const url = await adapters.http.ensureCsrfToken(saveBase + "/" + tid + "/update");
        const fd = new FormData();
        if (label !== null && label !== void 0) {
          fd.append("label", label);
        }
        fd.append("style", JSON.stringify(style || {}));
        const response = await adapters.http.postForm(url, fd);
        return !!(response && response.success);
      } catch (err) {
        return false;
      }
    }
    return { saveTrace, showBusy, hideBusy, updateTrace };
  }
  function createExportService({ traceStore, adapters, events }) {
    function layerLe(layer) {
      return layer.defaultOptions && layer.defaultOptions.leafletEdit || layer.options && layer.options.leafletEdit || {};
    }
    function layerType(layer) {
      try {
        return layer.feature && layer.feature.properties && layer.feature.properties.type || "";
      } catch (err) {
        return "";
      }
    }
    function downloadResponse(response) {
      const documents = response && Array.isArray(response.gpx) ? response.gpx : [];
      documents.forEach((g) => {
        const filename = g.filename + ".gpx";
        adapters.download.downloadText({ filename, content: g.gpx });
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
      selectFeature(traceStore, layer, { duree: 5e3 });
      try {
        const url = adapters.http.endpoint("exportGpx", "/leaflet-edit/export-gpx");
        const ok = await postExport(url, [{ geojson: traceGeoJSON(layer), type: layerType(layer) }], layer);
        events.emit("trace:exported", { mode: "current", layer });
        return ok;
      } catch (err) {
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
        type: layerType(layer)
      }];
      selectFeature(traceStore, layer, { duree: 1e4 });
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
          type: layerType(value)
        });
        selectFeature(traceStore, value, { duree: 1e4 });
      });
      try {
        const url = adapters.http.endpoint("exportGpx", "/leaflet-edit/export-gpx");
        const ok = await postExport(url, data, layer);
        events.emit("trace:exported", { mode: "all", layer, count: data.length });
        return ok;
      } catch (err) {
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
        } catch (errProps) {
        }
        data.push({
          geojson: traceGeoJSON(lvalue),
          type: props.type || "",
          properties: JSON.stringify(layer.feature.properties) || "",
          color: lvalue.options && lvalue.options.color || "",
          width: lvalue.options && lvalue.options.weight || ""
        });
        selectFeature(traceStore, lvalue, { duree: 1e4 });
      });
      try {
        const url = adapters.http.endpoint("exportGpxMerge", "/leaflet-edit/export-gpx-merge");
        const ok = await postExport(url, data, layer);
        events.emit("trace:exported", { mode: "merge", layer, count: data.length });
        return ok;
      } catch (err) {
        adapters.notifications.error("Export GPX", "Export KO");
        return false;
      }
    }
    return { exportCurrent, exportAll, exportMerge };
  }
  function cloneLatLngs(layer) {
    try {
      return JSON.parse(JSON.stringify(layer.getLatLngs()));
    } catch (err) {
      return layer.getLatLngs();
    }
  }
  function createTraceEditService({
    context,
    traceStore,
    adapters,
    toolService,
    styleSession,
    events
  }) {
    function showEditConfirmBar(layer) {
      adapters.confirmBar.show({
        validateTitle: "Valider les modifications",
        onValidate: () => finishEdit(layer, true),
        cancelTitle: "Annuler les modifications",
        onCancel: () => finishEdit(layer, false)
      });
    }
    function editTrace(layer) {
      if (!layer) {
        return false;
      }
      try {
        if (styleSession && styleSession.isActive()) {
          styleSession.finish(true);
        }
      } catch (errStyle) {
      }
      if (!layer.leafletEditOrigLatLngs) {
        layer.leafletEditOrigLatLngs = cloneLatLngs(layer);
      }
      const started = adapters.geoman.enableEdit(layer, {
        allowSelfIntersection: true,
        allowEditing: true,
        snapDistance: 10,
        moveVertexValidation: () => true,
        removeVertexValidation: () => true,
        allowRemoval: false,
        allowCutting: false,
        addVertexOn: "click",
        limitMarkersToCount: 25,
        removeVertexOn: "dblclick"
      });
      if (!started) {
        return false;
      }
      refreshTraceStyle(layer);
      toolService.clearArrows(layer);
      showEditConfirmBar(layer);
      events.emit("trace:edit-started", { layer });
      return true;
    }
    function finishEdit(layer, save) {
      if (!layer) {
        return false;
      }
      if (save === false) {
        try {
          if (layer.leafletEditOrigLatLngs) {
            layer.setLatLngs(layer.leafletEditOrigLatLngs);
          }
        } catch (err) {
          console.error("[leaflet_edit] cancel edit:", err);
        }
      } else if (save === true) {
        setUpdated(layer);
      }
      layer.leafletEditOrigLatLngs = null;
      try {
        delete layer.leafletEditOrigLatLngs;
      } catch (errDel) {
      }
      adapters.geoman.disableEdit(layer);
      refreshTraceStyle(layer);
      adapters.confirmBar.hide();
      toolService.refreshArrows(layer);
      events.emit("trace:edit-finished", { layer, save: save === true });
      return true;
    }
    function simplifyTrace(layer) {
      console.log("Simplify");
      if (!layer) {
        return false;
      }
      if (!adapters.turf.pluginLoaded()) {
        console.error("[leaflet_edit] turf.js non chargé, simplification impossible.");
        adapters.notifications.error("Simplify", "Librairie turf.js non chargée.");
        return false;
      }
      if (!adapters.turf.simplifyEnabled()) {
        adapters.notifications.warning(
          "Simplify",
          "Opération désactivée dans la configuration du type de contenu."
        );
        return false;
      }
      const options = adapters.turf.simplifyOptions();
      let simplified = null;
      try {
        simplified = adapters.turf.simplify(layer.toGeoJSON(), {
          tolerance: options.tolerance,
          highQuality: options.highQuality
        });
      } catch (errTurf) {
        console.error("[leaflet_edit] simplify:", errTurf);
        adapters.notifications.error("Simplify", "Simplification impossible.");
        return false;
      }
      const b = adapters.leaflet.createGeoJsonLayer(simplified);
      if (b.getLayers().length === 1) {
        const before = layer.getLatLngs();
        const beforeElem = before[before.length - 1].length;
        layer.setLatLngs(b.getLayers()[0].getLatLngs());
        const afterElem = layer.getLatLngs()[before.length - 1].length;
        setUpdated(layer);
        toolService.refreshArrows(layer);
        adapters.notifications.success(
          "Simplify",
          "Path simplified (" + beforeElem + " => " + afterElem + ")"
        );
        events.emit("trace:simplified", { layer, before: beforeElem, after: afterElem });
        return true;
      }
      adapters.notifications.warning(
        "Simplify",
        "not simplified, number of layers " + b.getLayers().length
      );
      return false;
    }
    function deleteTrace(layer) {
      if (!layer) {
        return false;
      }
      const flashObj = flashFeatures([layer], 1e5);
      const cleanup = () => cancelFlashFeatures(flashObj);
      const win = adapters.windows.open({
        title: "Suppression trace",
        content: "<b>Vraiment supprimer cette trace ?</b>",
        modal: true,
        visible: false,
        position: "top",
        prompt: {
          buttonOK: "Ok",
          buttonCancel: "Cancel",
          callback: () => {
            cleanup();
            adapters.leaflet.removeLayer(layer);
            events.emit("trace:deleted", { layer });
          }
        }
      });
      if (!win) {
        cleanup();
        adapters.notifications.error("Delete", "Fenêtre de confirmation indisponible.");
        return false;
      }
      adapters.windows.on(win, "close hide", cleanup);
      return true;
    }
    return {
      editTrace,
      finishEdit,
      showEditConfirmBar,
      simplifyTrace,
      deleteTrace
    };
  }
  const STYLE_PATH_KEYS = [
    "stroke",
    "color",
    "weight",
    "opacity",
    "lineCap",
    "lineJoin",
    "dashArray",
    "dashOffset",
    "fill",
    "fillColor",
    "fillOpacity",
    "fillRule"
  ];
  function cloneJson(value, fallback) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (err) {
      return fallback;
    }
  }
  function extractPathStyle(layer) {
    let out = null;
    try {
      const options = layer && layer.options || {};
      STYLE_PATH_KEYS.forEach((key) => {
        if (typeof options[key] !== "undefined" && options[key] !== null) {
          out = out || {};
          out[key] = options[key];
        }
      });
    } catch (err) {
    }
    return out;
  }
  function createStyleSessionService({
    context,
    traceStore,
    adapters,
    toolService,
    events
  }) {
    const state = { layer: null, snapshot: null };
    function legacyState() {
      return context.editState();
    }
    function syncLegacy() {
      try {
        const le = legacyState();
        le.styleLayer = state.layer;
        le.styleSnapshot = state.snapshot;
      } catch (err) {
      }
    }
    function resolveLayer(event) {
      try {
        const registry = context.traces();
        const lid = event && event._leaflet_id;
        if (lid) {
          const found = Object.values(registry).find((layer) => {
            try {
              return layer && adapters.styleEditor.stamp(layer) === lid;
            } catch (err2) {
              return false;
            }
          });
          if (found) {
            return found;
          }
        }
      } catch (err) {
      }
      try {
        const launched = legacyState().styleLayer;
        if (launched) {
          return launched;
        }
      } catch (err3) {
      }
      if (state.layer) {
        return state.layer;
      }
      return null;
    }
    function handleChanged(event) {
      const layer = resolveLayer(event);
      if (!layer) {
        return;
      }
      const style = extractPathStyle(layer);
      if (!style) {
        return;
      }
      layer.defaultOptions = layer.defaultOptions || {};
      layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, style);
      try {
        layer.orig_style = Object.assign({}, layer.orig_style || {}, style);
      } catch (err) {
      }
      layer.leafletEditUpd = true;
      events.emit("trace:style-changed", { layer });
    }
    function ensureEditor() {
      if (!adapters.styleEditor.available()) {
        adapters.notifications.error(
          "Style interactif",
          "Librairie StyleEditor non chargée."
        );
        return null;
      }
      const ctl = adapters.styleEditor.ensure(handleChanged);
      if (!ctl) {
        adapters.notifications.error("Style interactif", "Librairie StyleEditor non chargée.");
      }
      return ctl;
    }
    function isActive() {
      return adapters.styleEditor.isEnabled();
    }
    function showStyleConfirmBar() {
    }
    function open(layer) {
      if (!layer) {
        adapters.notifications.warning(
          "Style interactif",
          "Touchez d'abord une trace sur la carte."
        );
        return false;
      }
      if (adapters.geoman.isBusy(traceStore.list())) {
        adapters.notifications.warning(
          "Style interactif",
          "Terminez d'abord l'édition géométrique en cours."
        );
        return false;
      }
      let snapshot = null;
      try {
        snapshot = {
          style: cloneJson(layer.defaultOptions && layer.defaultOptions.style || {}, {}),
          orig: layer.orig_style ? cloneJson(layer.orig_style, null) : null,
          hasOrig: !!layer.orig_style,
          options: extractPathStyle(layer) || {},
          updated: !!layer.leafletEditUpd
        };
      } catch (errSnap) {
        snapshot = null;
      }
      state.layer = layer;
      state.snapshot = snapshot;
      syncLegacy();
      try {
        const baseStyle = getTraceBaseStyle$1(layer);
        if (baseStyle && typeof baseStyle === "object") {
          const cleanStyle = {};
          Object.keys(baseStyle).forEach((key) => {
            if (baseStyle[key] !== void 0 && baseStyle[key] !== null) {
              cleanStyle[key] = baseStyle[key];
            }
          });
          if (!("dashArray" in cleanStyle)) {
            cleanStyle.dashArray = null;
          }
          layer.setStyle(cleanStyle);
        }
      } catch (errBase) {
      }
      document.dispatchEvent(new CustomEvent("leaflet-edit-style-open", {
        detail: { layer }
      }));
      adapters.notifications.info(
        "Style interactif",
        "Modifiez le style dans la fenêtre, puis Validez ou Annulez."
      );
      events.emit("trace:style-started", { layer });
      return true;
    }
    function finish(commit) {
      let le = null;
      try {
        le = legacyState();
      } catch (err) {
      }
      const layer = state.layer || le && le.styleLayer || null;
      const snapshot = state.snapshot || le && le.styleSnapshot || null;
      if (commit === false && layer && snapshot) {
        try {
          layer.defaultOptions = layer.defaultOptions || {};
          layer.defaultOptions.style = cloneJson(snapshot.style || {}, {});
          if (snapshot.hasOrig) {
            layer.orig_style = cloneJson(snapshot.orig, {});
          } else {
            layer.orig_style = void 0;
            try {
              delete layer.orig_style;
            } catch (errDel) {
            }
          }
          layer.setStyle(cloneJson(snapshot.options || {}, {}));
          layer.leafletEditUpd = !!snapshot.updated;
          refreshTraceStyle(layer);
        } catch (errRevert) {
        }
        adapters.notifications.info("Style interactif", "Modifications de style annulées.");
      } else if (commit !== false) {
        try {
          if (layer) {
            toolService.refreshArrows(layer);
          }
        } catch (errArrows) {
        }
        adapters.notifications.info(
          "Style interactif",
          "Style validé — pensez à Save pour persister."
        );
      }
      adapters.styleEditor.disable();
      state.layer = null;
      state.snapshot = null;
      try {
        const current = legacyState();
        current.styleLayer = null;
        current.styleSnapshot = null;
      } catch (errState) {
      }
      document.dispatchEvent(new CustomEvent("leaflet-edit-style-close"));
      events.emit("trace:style-finished", { layer, commit: commit !== false });
      return true;
    }
    return {
      ensureEditor,
      isActive,
      open,
      finish,
      showStyleConfirmBar
    };
  }
  function infoRow(label, value) {
    return "<tr><th>" + escapeHtml(label) + "</th><td>" + escapeHtml(String(value)) + "</td></tr>";
  }
  function dashOption(value, current, label) {
    var sel = String(value) === String(current || "") ? " selected" : "";
    return '<option value="' + escapeHtml(value) + '"' + sel + ">" + escapeHtml(label) + "</option>";
  }
  function toHexColor(c) {
    if (/^#[0-9a-f]{6}$/i.test(c)) {
      return c;
    }
    if (/^#[0-9a-f]{3}$/i.test(c)) {
      return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    }
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/i.exec(c || "");
    if (m) {
      var h2 = function(n) {
        var x = parseInt(n, 10).toString(16);
        return x.length === 1 ? "0" + x : x;
      };
      return "#" + h2(m[1]) + h2(m[2]) + h2(m[3]);
    }
    return "#3388ff";
  }
  function attrsTableHtml(attrs) {
    var keys = Object.keys(attrs || {});
    if (!keys.length) {
      return '<div class="leaflet-edit-file-attrs"><i>Aucun attribut.</i></div>';
    }
    var html = '<table class="leaflet-edit-file-attrs-table"><tbody>';
    keys.forEach(function(k) {
      var v = attrs[k];
      if (v !== null && typeof v === "object") {
        try {
          v = JSON.stringify(v);
        } catch (err) {
          v = String(v);
        }
      }
      html += "<tr><th>" + escapeHtml(k) + "</th><td>" + escapeHtml(String(v)) + "</td></tr>";
    });
    html += "</tbody></table>";
    return '<div class="leaflet-edit-file-attrs">' + html + "</div>";
  }
  function createTraceInfoService({ context, traceStore, adapters, toolService, saveService, events }) {
    function showTraceInfo(layer) {
      if (!layer) {
        adapters.notifications.warning("Infos", "Touchez d'abord une trace sur la carte.");
        return false;
      }
      const info = buildTraceInfo(layer);
      const st = getTraceBaseStyle(layer);
      const curColor = st.color || "#3388ff";
      const curWeight = st.weight != null ? st.weight : 3;
      const curDash = st.dashArray || "";
      const curAttrs = {};
      try {
        const curProps = layer.feature && layer.feature.properties || {};
        Object.keys(curProps).forEach((k) => {
          if (k.charAt(0) !== "_") {
            curAttrs[k] = curProps[k];
          }
        });
      } catch (err) {
      }
      const contentHtml = '<div class="leaflet-edit-info"><table class="leaflet-edit-info-table">' + infoRow("ID", info.id) + infoRow("Type", info.type) + infoRow("Points", info.nbPoints) + infoRow("Longueur", info.length) + infoRow("État", info.state) + infoRow("Fichier", info.filename) + '</table><div class="leaflet-edit-info-group"><label><b>Attributs</b></label>' + attrsTableHtml(curAttrs) + '</div><div class="leaflet-edit-info-group"><label><b>Couleur</b></label><input type="color" class="leaflet-edit-style-color" value="' + escapeHtml(toHexColor(curColor)) + '"></div><div class="leaflet-edit-info-group"><label><b>Largeur (px)</b></label><input type="number" class="leaflet-edit-style-weight" min="1" max="20" step="1" value="' + escapeHtml(String(curWeight)) + '"></div><div class="leaflet-edit-info-group"><label><b>Pointillés</b></label><select class="leaflet-edit-style-dash">' + dashOption("", curDash, "Continu") + dashOption("10 10", curDash, "Pointillés larges") + dashOption("4 6", curDash, "Pointillés") + dashOption("1 6", curDash, "Pointillés fins") + dashOption("15,10,1,10", curDash, "Mixte") + "</select></div></div>";
      function applyStyle() {
        const colorEl = document.querySelector(".leaflet-edit-style-color");
        const weightEl = document.querySelector(".leaflet-edit-style-weight");
        const dashEl = document.querySelector(".leaflet-edit-style-dash");
        if (!colorEl || !weightEl || !dashEl) return;
        const newStyle = {
          color: colorEl.value,
          weight: parseInt(weightEl.value, 10) || 3,
          dashArray: dashEl.value || null
        };
        try {
          layer.setStyle(newStyle);
          layer.defaultOptions = layer.defaultOptions || {};
          layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, newStyle);
          layer.orig_style = void 0;
          try {
            delete layer.orig_style;
          } catch {
          }
        } catch (err) {
        }
        saveService.updateTrace(info.id, null, layer.defaultOptions.style);
      }
      document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
        detail: {
          id: "trace-info",
          title: "Trace : " + info.title,
          content: contentHtml,
          confirmTitle: "Appliquer",
          cancelTitle: "Fermer",
          onConfirm: applyStyle,
          onCancel: () => {
          }
        }
      }));
      events.emit("trace:info-opened", { layer });
      return true;
    }
    function buildTraceInfo(layer) {
      let title = "Trace";
      let filename = "";
      let tid = null;
      try {
        const le = layer.defaultOptions && layer.defaultOptions.leafletEdit;
        if (le) {
          if (le.description) {
            title = le.description;
          } else if (le.filename) {
            title = le.filename;
          }
          filename = le.filename || "";
          tid = le.tid || null;
        }
      } catch (err) {
      }
      let geojson = null;
      try {
        geojson = layer.toGeoJSON();
      } catch (err) {
      }
      const geomType = geojson && geojson.geometry && geojson.geometry.type || "?";
      const coords = geojson && geojson.geometry && geojson.geometry.coordinates || [];
      const nbPoints = countCoords(coords);
      const length = computeTraceLength(layer, coords, geomType);
      let state = "Origine";
      try {
        if (isEditing2(layer)) {
          state = "En édition";
        } else if (layer.leafletEditSel) {
          state = "Sélectionnée";
        }
        if (layer.leafletEditUpd) {
          state += state === "Origine" ? "Modifiée" : " + modifiée";
        }
      } catch (err) {
      }
      return {
        id: tid != null ? tid : "—",
        title,
        type: geomType,
        nbPoints,
        length,
        state,
        filename: filename || "—"
      };
    }
    function countCoords(coords) {
      if (!coords || !coords.length) {
        return 0;
      }
      if (typeof coords[0] === "number") {
        return 1;
      }
      let n = 0;
      coords.forEach((c) => {
        n += countCoords(c);
      });
      return n;
    }
    function computeTraceLength(layer, coords, geomType) {
      let lines = [];
      if (geomType === "LineString") {
        lines = [coords];
      } else if (geomType === "MultiLineString") {
        lines = coords;
      } else {
        return "—";
      }
      let totalKm = 0;
      try {
        if (adapters.turf && typeof adapters.turf.length === "function") {
          lines.forEach((line) => {
            const geojson = { type: "LineString", coordinates: line };
            totalKm += adapters.turf.length(geojson, { units: "kilometers" });
          });
        }
      } catch (err) {
      }
      if (totalKm > 0) {
        return totalKm < 1 ? (totalKm * 1e3).toFixed(0) + " m" : totalKm.toFixed(2) + " km";
      }
      return "—";
    }
    function isEditing2(layer) {
      try {
        const le = context.editState();
        return !!(le && le.styleLayer === layer);
      } catch (err) {
        return false;
      }
    }
    return { showTraceInfo };
  }
  function createFileDetailService({ context, traceStore, adapters, toolService, saveService, events }) {
    function showFileDetail(fid) {
      fid = parseInt(fid, 10) || 0;
      const registry = context.traces();
      const fileEntry = context.files() && context.files()[fid] || null;
      let tids = fileEntry && fileEntry.tids || [];
      if (!tids.length) {
        tids = Object.keys(registry).filter((tid) => {
          try {
            const le = registry[tid] && registry[tid].defaultOptions && registry[tid].defaultOptions.leafletEdit || {};
            return (le.source_fid || 0) === fid;
          } catch (err) {
            return false;
          }
        });
      }
      let rowsHtml = "";
      tids.forEach((tid) => {
        const layer = registry[tid];
        if (!layer) {
          return;
        }
        const le = layer.defaultOptions && layer.defaultOptions.leafletEdit || {};
        const st = getTraceBaseStyle$1(layer);
        const label = le.description || "Trace " + tid;
        const color = st.color && toHexColor(st.color) || "#3388ff";
        const weight = st.weight != null ? st.weight : 3;
        const dash = st.dashArray || "";
        const attrs = {};
        try {
          const props = layer.feature && layer.feature.properties || {};
          Object.keys(props).forEach((k) => {
            if (k.charAt(0) !== "_") {
              attrs[k] = props[k];
            }
          });
        } catch (err) {
        }
        rowsHtml += '<div class="leaflet-edit-file-row" data-tid="' + escapeHtml(String(tid)) + '"><div class="leaflet-edit-file-row-head"><input type="text" class="leaflet-edit-file-label" value="' + escapeHtml(label) + '" maxlength="255"><button type="button" class="leaflet-edit-file-zoom" title="Zoomer sur la trace">⌖</button><button type="button" class="leaflet-edit-file-toggle" title="Afficher / masquer">👁</button></div><div class="leaflet-edit-file-row-style"><input type="color" class="leaflet-edit-file-color" value="' + escapeHtml(color) + '" title="Couleur"><input type="number" class="leaflet-edit-file-weight" min="1" max="20" step="1" value="' + escapeHtml(String(weight)) + '" title="Largeur (px)"><select class="leaflet-edit-file-dash" title="Pointillés">' + dashOption("", dash, "Continu") + dashOption("10 10", dash, "Pointillés larges") + dashOption("4 6", dash, "Pointillés") + dashOption("1 6", dash, "Pointillés fins") + dashOption("15,10,1,10", dash, "Mixte") + "</select></div>" + attrsTableHtml(attrs) + "</div>";
      });
      if (!rowsHtml) {
        rowsHtml = "<p><i>Aucune trace chargée pour ce fichier.</i></p>";
      }
      const filename = fileEntry && fileEntry.filename || "Fichier " + fid;
      const contentHtml = '<div class="leaflet-edit-file-detail"><p><b>' + escapeHtml(String(tids.length)) + "</b> trace(s) — " + escapeHtml(filename) + "</p>" + rowsHtml + "</div>";
      function applyFileDetailFromDom() {
        const rows = document.querySelectorAll(".leaflet-edit-file-row");
        if (!rows.length) {
          return;
        }
        let pending = rows.length;
        let errors = 0;
        rows.forEach((row) => {
          const tid = row.getAttribute("data-tid");
          const layer = context.traces()[tid] || null;
          if (!layer) {
            if (--pending === 0) {
              finishFileDetail(errors);
            }
            return;
          }
          const labelEl = row.querySelector(".leaflet-edit-file-label");
          const colorEl = row.querySelector(".leaflet-edit-file-color");
          const weightEl = row.querySelector(".leaflet-edit-file-weight");
          const dashEl = row.querySelector(".leaflet-edit-file-dash");
          const newLabel = labelEl ? labelEl.value : null;
          const newStyle = {};
          if (colorEl && colorEl.value) {
            newStyle.color = colorEl.value;
          }
          if (weightEl && weightEl.value !== "") {
            const w = parseInt(weightEl.value, 10);
            if (!isNaN(w) && w >= 1 && w <= 20) {
              newStyle.weight = w;
            }
          }
          if (dashEl) {
            newStyle.dashArray = dashEl.value || null;
          }
          try {
            layer.setStyle(newStyle);
            try {
              toolService.refreshArrows(layer);
            } catch (err2) {
            }
            layer.defaultOptions = layer.defaultOptions || {};
            layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, newStyle);
            layer.orig_style = void 0;
            try {
              delete layer.orig_style;
            } catch (err3) {
            }
            if (newLabel && newLabel !== ((layer.defaultOptions.leafletEdit || {}).description || "")) {
              layer.defaultOptions.leafletEdit.description = newLabel;
              try {
                layer.unbindTooltip();
              } catch (err4) {
              }
              try {
                layer.bindTooltip(newLabel, { sticky: true });
              } catch (err5) {
              }
            }
            refreshTraceStyle(layer);
          } catch (err) {
          }
          const tidValue = parseInt(tid, 10);
          saveService.updateTrace(tidValue, newLabel, layer.defaultOptions.style).then((ok) => {
            if (!ok) {
              errors++;
            }
            if (--pending === 0) {
              finishFileDetail(errors);
            }
          });
        });
      }
      document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
        detail: {
          id: "file-detail-" + fid,
          title: "Fichier : " + filename,
          content: contentHtml,
          confirmTitle: "Appliquer",
          cancelTitle: "Fermer",
          onConfirm: applyFileDetailFromDom,
          onCancel: () => {
          }
        }
      }));
      events.emit("trace:file-detail-opened", { fid });
      return true;
    }
    function finishFileDetail(errors) {
      if (errors > 0) {
        adapters.notifications.error("Fichier", errors + " trace(s) non sauvegardée(s).");
      } else {
        adapters.notifications.success("Fichier", "Noms + styles appliqués et sauvegardées.");
      }
    }
    return { showFileDetail };
  }
  const LE_NEWTRACE_DRAW_DELAY = 250;
  function createNewTraceService({ context, adapters, notifications, events }) {
    function open() {
      if (!adapters.windows.available()) {
        return false;
      }
      if (!context.lmap || !context.lmap.pm || typeof context.lmap.pm.enableDraw !== "function") {
        notifications.warning("Nouvelle trace", "Dessin Geoman indisponible (outil désactivé dans la configuration).");
        return false;
      }
      const files = context.files();
      Object.keys(files || {}).sort((a, b) => {
        const fa = (files[a] && files[a].filename || "").toLowerCase();
        const fb = (files[b] && files[b].filename || "").toLowerCase();
        return fa < fb ? -1 : fa > fb ? 1 : 0;
      });
      const contentHtml = '<div class="leaflet-edit-newtrace"><div class="leaflet-edit-newtrace-group"><label><b>Fichier de la trace</b></label><br><label><input type="radio" name="le-newtrace-mode" value="existing" checked> Fichier existant</label> <label><input type="radio" name="le-newtrace-mode" value="new"> Nouveau fichier</label></div><div class="leaflet-edit-newtrace-group le-newtrace-existing"><label><b>Choisir le fichier</b></label><select class="le-newtrace-file" style="width:100%"></select></div><div class="leaflet-edit-newtrace-group le-newtrace-new" style="display:none"><label><b>Nom du nouveau fichier (.geojson)</b></label><input type="text" class="le-newtrace-filename" style="width:100%" placeholder="ex. sortie-matinale.geojson"></div><div class="leaflet-edit-newtrace-group"><label><b>Nom de la trace</b></label><input type="text" class="le-newtrace-label" style="width:100%" value="Nouvelle trace"></div><div class="leaflet-edit-newtrace-group"><label><b>Forme à dessiner</b></label><select class="le-newtrace-shape" style="width:100%"><option value="Line">Polyligne</option><option value="Marker">Marqueur</option></select></div><div class="leaflet-edit-newtrace-group" style="font-size:0.9em;opacity:0.85">Astuce : pendant le dessin, re-cliquez sur le bouton de dessin actif pour Terminer, Retirer le dernier sommet ou Annuler.</div></div>';
      const state = context.editState();
      function applyNewTrace() {
        const modeEl = document.querySelector('input[name="le-newtrace-mode"]:checked');
        const fileSel = document.querySelector(".le-newtrace-file");
        const nameEl = document.querySelector(".le-newtrace-filename");
        const labelEl = document.querySelector(".le-newtrace-label");
        const shapeEl = document.querySelector(".le-newtrace-shape");
        const label = labelEl && labelEl.value.trim() !== "" ? labelEl.value.trim() : "Nouvelle trace";
        const shape = shapeEl && shapeEl.value === "Marker" ? "Marker" : "Line";
        const pending = {
          mode: modeEl ? modeEl.value : "existing",
          fid: fileSel ? parseInt(fileSel.value, 10) || 0 : 0,
          filename: "",
          label,
          shape
        };
        if (pending.mode === "existing") {
          pending.fid = fileSel ? parseInt(fileSel.value, 10) || 0 : 0;
        } else {
          pending.filename = nameEl ? nameEl.value.trim() : "";
          if (pending.filename === "") {
            notifications.warning("Nouvelle trace", "Indiquez le nom du nouveau fichier.");
            return;
          }
        }
        state.pendingNewTrace = pending;
        try {
          adapters.geoman.disableDraw();
        } catch (err) {
        }
        try {
          adapters.geoman.showToolbar();
        } catch (err2) {
        }
        setTimeout(() => {
          try {
            adapters.geoman.enableDraw(pending.shape);
          } catch (err3) {
          }
        }, LE_NEWTRACE_DRAW_DELAY);
        notifications.info("Nouvelle trace", "Dessinez la trace sur la carte (double-clic pour terminer).");
      }
      document.dispatchEvent(new CustomEvent("leaflet-edit-modal-open", {
        detail: {
          id: "newtrace",
          title: "Nouvelle trace",
          content: contentHtml,
          confirmTitle: "Dessiner",
          cancelTitle: "Annuler",
          onConfirm: applyNewTrace,
          onCancel: () => {
            try {
              state.pendingNewTrace = null;
            } catch (err) {
            }
            try {
              adapters.geoman.hideToolbar();
            } catch (err2) {
            }
          }
        }
      }));
      events.emit("trace:new-trace-dialog-opened", { fid: 0 });
      return true;
    }
    return { open };
  }
  function createLeafletEditApp({ mapid, map, settings }) {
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
      notifications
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
      styleEditor
    };
    const traceStore = createTraceStore({ context });
    const toolService = createToolService({
      context,
      traceStore,
      adapters,
      events
    });
    const styleSession = createStyleSessionService({
      context,
      traceStore,
      adapters,
      toolService,
      events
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
        events
      }),
      traceInfo: createTraceInfoService({
        context,
        traceStore,
        adapters,
        toolService,
        saveService,
        events
      }),
      fileDetail: createFileDetailService({
        context,
        traceStore,
        adapters,
        toolService,
        saveService,
        events
      }),
      newTrace: createNewTraceService({
        context,
        adapters,
        notifications,
        events
      })
    };
    const actions = createActionService({
      context,
      traceStore,
      adapters,
      events,
      services
    });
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
      notify: (type, title, message) => notifications.notify(type, title, message)
    };
  }
  // @__NO_SIDE_EFFECTS__
  function makeMap(str) {
    const map = /* @__PURE__ */ Object.create(null);
    for (const key of str.split(",")) map[key] = 1;
    return (val) => val in map;
  }
  const EMPTY_OBJ = {};
  const EMPTY_ARR = [];
  const NOOP = () => {
  };
  const NO = () => false;
  const isOn = (key) => key.charCodeAt(0) === 111 && key.charCodeAt(1) === 110 && // uppercase letter
  (key.charCodeAt(2) > 122 || key.charCodeAt(2) < 97);
  const isModelListener = (key) => key.startsWith("onUpdate:");
  const extend = Object.assign;
  const remove = (arr, el) => {
    const i = arr.indexOf(el);
    if (i > -1) {
      arr.splice(i, 1);
    }
  };
  const hasOwnProperty$1 = Object.prototype.hasOwnProperty;
  const hasOwn = (val, key) => hasOwnProperty$1.call(val, key);
  const isArray = Array.isArray;
  const isMap = (val) => toTypeString(val) === "[object Map]";
  const isSet = (val) => toTypeString(val) === "[object Set]";
  const isDate = (val) => toTypeString(val) === "[object Date]";
  const isFunction = (val) => typeof val === "function";
  const isString = (val) => typeof val === "string";
  const isSymbol = (val) => typeof val === "symbol";
  const isObject = (val) => val !== null && typeof val === "object";
  const isPromise = (val) => {
    return (isObject(val) || isFunction(val)) && isFunction(val.then) && isFunction(val.catch);
  };
  const objectToString = Object.prototype.toString;
  const toTypeString = (value) => objectToString.call(value);
  const toRawType = (value) => {
    return toTypeString(value).slice(8, -1);
  };
  const isPlainObject = (val) => toTypeString(val) === "[object Object]";
  const isIntegerKey = (key) => isString(key) && key !== "NaN" && key[0] !== "-" && "" + parseInt(key, 10) === key;
  const isReservedProp = /* @__PURE__ */ makeMap(
    // the leading comma is intentional so empty string "" is also included
    ",key,ref,ref_for,ref_key,onVnodeBeforeMount,onVnodeMounted,onVnodeBeforeUpdate,onVnodeUpdated,onVnodeBeforeUnmount,onVnodeUnmounted"
  );
  const STRING_CACHE_MAX_SIZE = 1e4;
  const cacheStringFunction = (fn) => {
    let cache = /* @__PURE__ */ Object.create(null);
    let size = 0;
    return ((str) => {
      const hit = cache[str];
      if (hit !== void 0) return hit;
      if (++size > STRING_CACHE_MAX_SIZE) {
        cache = /* @__PURE__ */ Object.create(null);
        size = 1;
      }
      return cache[str] = fn(str);
    });
  };
  const camelizeRE = /-\w/g;
  const camelize = /* @__PURE__ */ cacheStringFunction((str) => {
    return str.replace(camelizeRE, (c) => c.slice(1).toUpperCase());
  });
  const hyphenateRE = /\B([A-Z])/g;
  const hyphenate = /* @__PURE__ */ cacheStringFunction(
    (str) => str.replace(hyphenateRE, "-$1").toLowerCase()
  );
  const capitalize = /* @__PURE__ */ cacheStringFunction((str) => {
    return str.charAt(0).toUpperCase() + str.slice(1);
  });
  const toHandlerKey = /* @__PURE__ */ cacheStringFunction((str) => {
    const s = str ? `on${capitalize(str)}` : ``;
    return s;
  });
  const hasChanged = (value, oldValue) => !Object.is(value, oldValue);
  const invokeArrayFns = (fns, ...arg) => {
    for (let i = 0; i < fns.length; i++) {
      fns[i](...arg);
    }
  };
  const def = (obj, key, value, writable = false) => {
    Object.defineProperty(obj, key, {
      configurable: true,
      enumerable: false,
      writable,
      value
    });
  };
  const looseToNumber = (val) => {
    const n = parseFloat(val);
    return isNaN(n) ? val : n;
  };
  const toNumber = (val) => {
    const n = isString(val) ? Number(val) : NaN;
    return isNaN(n) ? val : n;
  };
  let _globalThis;
  const getGlobalThis = () => {
    return _globalThis || (_globalThis = typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : {});
  };
  function normalizeStyle(value) {
    if (isArray(value)) {
      const res = {};
      for (let i = 0; i < value.length; i++) {
        const item = value[i];
        const normalized = isString(item) ? parseStringStyle(item) : normalizeStyle(item);
        if (normalized) {
          for (const key in normalized) {
            res[key] = normalized[key];
          }
        }
      }
      return res;
    } else if (isString(value) || isObject(value)) {
      return value;
    }
  }
  const listDelimiterRE = /;(?![^(]*\))/g;
  const propertyDelimiterRE = /:([^]+)/;
  const styleCommentRE = /"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'|\\[^]|\/\*[^]*?\*\//g;
  function parseStringStyle(cssText) {
    const ret = {};
    cssText.replace(styleCommentRE, (match) => match.startsWith("/*") ? "" : match).split(listDelimiterRE).forEach((item) => {
      if (item) {
        const tmp = item.split(propertyDelimiterRE);
        tmp.length > 1 && (ret[tmp[0].trim()] = tmp[1].trim());
      }
    });
    return ret;
  }
  function normalizeClass(value) {
    let res = "";
    if (isString(value)) {
      res = value;
    } else if (isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        const normalized = normalizeClass(value[i]);
        if (normalized) {
          res += normalized + " ";
        }
      }
    } else if (isObject(value)) {
      for (const name in value) {
        if (value[name]) {
          res += name + " ";
        }
      }
    }
    return res.trim();
  }
  const specialBooleanAttrs = `itemscope,allowfullscreen,disablepictureinpicture,disableremoteplayback,formnovalidate,ismap,nomodule,novalidate,playsinline,readonly`;
  const isSpecialBooleanAttr = /* @__PURE__ */ makeMap(specialBooleanAttrs);
  function includeBooleanAttr(value) {
    return !!value || value === "";
  }
  function looseCompareArrays(a, b, seen) {
    if (a.length !== b.length) return false;
    let equal = true;
    for (let i = 0; equal && i < a.length; i++) {
      equal = looseEqual(a[i], b[i], seen);
    }
    return equal;
  }
  function looseCompareCollections(a, b, seen) {
    if (a.size !== b.size) return false;
    const candidates = Array.from(b);
    const matched = new Uint8Array(candidates.length);
    for (const item of a) {
      let index = -1;
      for (let i = 0; i < candidates.length; i++) {
        if (!matched[i] && looseEqual(item, candidates[i], seen)) {
          index = i;
          break;
        }
      }
      if (index < 0) return false;
      matched[index] = 1;
    }
    return true;
  }
  function looseCompareObjects(a, b, seen) {
    let aValidType = isMap(a);
    let bValidType = isMap(b);
    if (aValidType || bValidType) {
      return aValidType && bValidType ? looseCompareCollections(a, b, seen) : false;
    }
    aValidType = isSet(a);
    bValidType = isSet(b);
    if (aValidType || bValidType) {
      return aValidType && bValidType ? looseCompareCollections(a, b, seen) : false;
    }
    const aKeysCount = Object.keys(a).length;
    const bKeysCount = Object.keys(b).length;
    if (aKeysCount !== bKeysCount) {
      return false;
    }
    for (const key in a) {
      const aHasKey = hasOwn(a, key);
      const bHasKey = hasOwn(b, key);
      if (aHasKey && !bHasKey || !aHasKey && bHasKey || !looseEqual(a[key], b[key], seen)) {
        return false;
      }
    }
    return toComparableString(a) === toComparableString(b);
  }
  function looseCompareNested(a, b, seen, compare) {
    if (!seen) {
      seen = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()];
    }
    const [seenA, seenB] = seen;
    if (seenA.has(a) || seenB.has(b)) {
      return seenA.get(a) === b && seenB.get(b) === a;
    }
    seenA.set(a, b);
    seenB.set(b, a);
    const equal = compare(a, b, seen);
    seenA.delete(a);
    seenB.delete(b);
    return equal;
  }
  function looseEqual(a, b, seen) {
    if (a === b) return true;
    let aValidType = isDate(a);
    let bValidType = isDate(b);
    if (aValidType || bValidType) {
      return aValidType && bValidType ? a.getTime() === b.getTime() : false;
    }
    aValidType = isSymbol(a);
    bValidType = isSymbol(b);
    if (aValidType || bValidType) {
      return a === b;
    }
    aValidType = isArray(a);
    bValidType = isArray(b);
    if (aValidType || bValidType) {
      return aValidType && bValidType ? looseCompareNested(a, b, seen, looseCompareArrays) : false;
    }
    aValidType = isObject(a);
    bValidType = isObject(b);
    if (aValidType || bValidType) {
      if (!aValidType || !bValidType) {
        return false;
      }
      return looseCompareNested(a, b, seen, looseCompareObjects);
    }
    return String(a) === String(b);
  }
  function looseIndexOf(arr, val) {
    return arr.findIndex((item) => looseEqual(item, val));
  }
  function toComparableString(value) {
    return Object.getPrototypeOf(value) === null && value[Symbol.toPrimitive] == null && typeof value.toString !== "function" && typeof value.valueOf !== "function" ? toTypeString(value) : String(value);
  }
  const isRef$1 = (val) => {
    return !!(val && val["__v_isRef"] === true);
  };
  const toDisplayString = (val) => {
    return isString(val) ? val : val == null ? "" : isArray(val) || isObject(val) && (val.toString === objectToString || !isFunction(val.toString)) ? isRef$1(val) ? toDisplayString(val.value) : JSON.stringify(val, replacer, 2) : String(val);
  };
  const replacer = (_key, val) => {
    if (isRef$1(val)) {
      return replacer(_key, val.value);
    } else if (isMap(val)) {
      return {
        [`Map(${val.size})`]: [...val.entries()].reduce(
          (entries, [key, val2], i) => {
            entries[stringifySymbol(key, i) + " =>"] = val2;
            return entries;
          },
          {}
        )
      };
    } else if (isSet(val)) {
      return {
        [`Set(${val.size})`]: [...val.values()].map((v) => stringifySymbol(v))
      };
    } else if (isSymbol(val)) {
      return stringifySymbol(val);
    } else if (isObject(val) && !isArray(val) && !isPlainObject(val)) {
      return String(val);
    }
    return val;
  };
  const stringifySymbol = (v, i = "") => {
    var _a;
    return (
      // Symbol.description in es2019+ so we need to cast here to pass
      // the lib: es2016 check
      isSymbol(v) ? `Symbol(${(_a = v.description) != null ? _a : i})` : v
    );
  };
  let activeEffectScope;
  class EffectScope {
    // TODO isolatedDeclarations "__v_skip"
    constructor(detached = false) {
      this.detached = detached;
      this._active = true;
      this._on = 0;
      this.effects = [];
      this.cleanups = [];
      this._isPaused = false;
      this._warnOnRun = true;
      this.__v_skip = true;
      if (!detached && activeEffectScope) {
        if (activeEffectScope.active) {
          this.parent = activeEffectScope;
          this.index = (activeEffectScope.scopes || (activeEffectScope.scopes = [])).push(
            this
          ) - 1;
        } else {
          this._active = false;
          this._warnOnRun = false;
        }
      }
    }
    get active() {
      return this._active;
    }
    pause() {
      if (this._active) {
        this._isPaused = true;
        let i, l;
        if (this.scopes) {
          const scopes = this.scopes.slice();
          for (i = 0, l = scopes.length; i < l; i++) {
            scopes[i].pause();
          }
        }
        for (i = 0, l = this.effects.length; i < l; i++) {
          this.effects[i].pause();
        }
      }
    }
    /**
     * Resumes the effect scope, including all child scopes and effects.
     */
    resume() {
      if (this._active) {
        if (this._isPaused) {
          this._isPaused = false;
          let i, l;
          if (this.scopes) {
            const scopes = this.scopes.slice();
            for (i = 0, l = scopes.length; i < l; i++) {
              scopes[i].resume();
            }
          }
          const effects = this.effects.slice();
          for (i = 0, l = effects.length; i < l; i++) {
            effects[i].resume();
          }
        }
      }
    }
    run(fn) {
      if (this._active) {
        const currentEffectScope = activeEffectScope;
        try {
          activeEffectScope = this;
          return fn();
        } finally {
          activeEffectScope = currentEffectScope;
        }
      }
    }
    /**
     * This should only be called on non-detached scopes
     * @internal
     */
    on() {
      if (++this._on === 1) {
        this.prevScope = activeEffectScope;
        activeEffectScope = this;
      }
    }
    /**
     * This should only be called on non-detached scopes
     * @internal
     */
    off() {
      if (this._on > 0 && --this._on === 0) {
        if (activeEffectScope === this) {
          activeEffectScope = this.prevScope;
        } else {
          let current = activeEffectScope;
          while (current) {
            if (current.prevScope === this) {
              current.prevScope = this.prevScope;
              break;
            }
            current = current.prevScope;
          }
        }
        this.prevScope = void 0;
      }
    }
    stop(fromParent) {
      if (this._active) {
        this._active = false;
        let i, l;
        for (i = 0, l = this.effects.length; i < l; i++) {
          this.effects[i].stop();
        }
        this.effects.length = 0;
        for (i = 0, l = this.cleanups.length; i < l; i++) {
          this.cleanups[i]();
        }
        this.cleanups.length = 0;
        if (this.scopes) {
          const scopes = this.scopes.slice();
          for (i = 0, l = scopes.length; i < l; i++) {
            scopes[i].stop(true);
          }
          this.scopes.length = 0;
        }
        if (!this.detached && this.parent && !fromParent) {
          const last = this.parent.scopes.pop();
          if (last && last !== this) {
            this.parent.scopes[this.index] = last;
            last.index = this.index;
          }
        }
        this.parent = void 0;
      }
    }
  }
  function getCurrentScope() {
    return activeEffectScope;
  }
  function onScopeDispose(fn, failSilently = false) {
    if (activeEffectScope) {
      if (activeEffectScope.active) {
        activeEffectScope.cleanups.push(fn);
      } else {
        fn();
      }
    }
  }
  let activeSub;
  const pausedQueueEffects = /* @__PURE__ */ new WeakSet();
  class ReactiveEffect {
    constructor(fn) {
      this.fn = fn;
      this.deps = void 0;
      this.depsTail = void 0;
      this.flags = 1 | 4;
      this.next = void 0;
      this.cleanup = void 0;
      this.scheduler = void 0;
      if (activeEffectScope) {
        if (activeEffectScope.active) {
          activeEffectScope.effects.push(this);
        } else {
          this.flags &= -2;
        }
      }
    }
    pause() {
      this.flags |= 64;
    }
    resume() {
      if (this.flags & 64) {
        this.flags &= -65;
        if (pausedQueueEffects.has(this)) {
          pausedQueueEffects.delete(this);
          this.trigger();
        }
      }
    }
    /**
     * @internal
     */
    notify() {
      if (this.flags & 2 && !(this.flags & 32)) {
        return;
      }
      if (!(this.flags & 8)) {
        batch(this);
      }
    }
    run() {
      if (!(this.flags & 1)) {
        return this.fn();
      }
      this.flags |= 2;
      cleanupEffect(this);
      prepareDeps(this);
      const prevEffect = activeSub;
      const prevShouldTrack = shouldTrack;
      activeSub = this;
      shouldTrack = true;
      try {
        return this.fn();
      } finally {
        cleanupDeps(this);
        activeSub = prevEffect;
        shouldTrack = prevShouldTrack;
        this.flags &= -3;
      }
    }
    stop() {
      if (this.flags & 1) {
        for (let link = this.deps; link; link = link.nextDep) {
          removeSub(link);
        }
        this.deps = this.depsTail = void 0;
        cleanupEffect(this);
        this.onStop && this.onStop();
        this.flags &= -2;
      }
    }
    trigger() {
      if (this.flags & 64) {
        pausedQueueEffects.add(this);
      } else if (this.scheduler) {
        this.scheduler();
      } else {
        this.runIfDirty();
      }
    }
    /**
     * @internal
     */
    runIfDirty() {
      if (isDirty(this)) {
        this.run();
      }
    }
    get dirty() {
      return isDirty(this);
    }
  }
  let batchDepth = 0;
  let batchedSub;
  let batchedComputed;
  function batch(sub, isComputed = false) {
    sub.flags |= 8;
    if (isComputed) {
      sub.next = batchedComputed;
      batchedComputed = sub;
      return;
    }
    sub.next = batchedSub;
    batchedSub = sub;
  }
  function startBatch() {
    batchDepth++;
  }
  function endBatch() {
    if (--batchDepth > 0) {
      return;
    }
    if (batchedComputed) {
      let e = batchedComputed;
      batchedComputed = void 0;
      while (e) {
        const next = e.next;
        e.next = void 0;
        e.flags &= -9;
        e = next;
      }
    }
    let error;
    while (batchedSub) {
      let e = batchedSub;
      batchedSub = void 0;
      while (e) {
        const next = e.next;
        e.next = void 0;
        e.flags &= -9;
        if (e.flags & 1) {
          try {
            ;
            e.trigger();
          } catch (err) {
            if (!error) error = err;
          }
        }
        e = next;
      }
    }
    if (error) throw error;
  }
  function prepareDeps(sub) {
    for (let link = sub.deps; link; link = link.nextDep) {
      link.version = -1;
      link.prevActiveLink = link.dep.activeLink;
      link.dep.activeLink = link;
    }
  }
  function cleanupDeps(sub) {
    let head;
    let tail = sub.depsTail;
    let link = tail;
    while (link) {
      const prev = link.prevDep;
      if (link.version === -1) {
        if (link === tail) tail = prev;
        removeSub(link);
        removeDep(link);
      } else {
        head = link;
      }
      link.dep.activeLink = link.prevActiveLink;
      link.prevActiveLink = void 0;
      link = prev;
    }
    sub.deps = head;
    sub.depsTail = tail;
  }
  function isDirty(sub) {
    for (let link = sub.deps; link; link = link.nextDep) {
      if (link.dep.version !== link.version || link.dep.computed && (refreshComputed(link.dep.computed) || link.dep.version !== link.version)) {
        return true;
      }
    }
    if (sub._dirty) {
      return true;
    }
    return false;
  }
  function refreshComputed(computed2) {
    if (computed2.flags & 4 && !(computed2.flags & 16)) {
      return;
    }
    computed2.flags &= -17;
    if (computed2.globalVersion === globalVersion) {
      return;
    }
    computed2.globalVersion = globalVersion;
    if (!computed2.isSSR && computed2.flags & 128 && (!computed2.deps && !computed2._dirty || !isDirty(computed2))) {
      return;
    }
    computed2.flags |= 2;
    const dep = computed2.dep;
    const prevSub = activeSub;
    const prevShouldTrack = shouldTrack;
    activeSub = computed2;
    shouldTrack = true;
    try {
      prepareDeps(computed2);
      const value = computed2.fn(computed2._value);
      if (dep.version === 0 || hasChanged(value, computed2._value)) {
        computed2.flags |= 128;
        computed2._value = value;
        dep.version++;
      }
    } catch (err) {
      dep.version++;
      throw err;
    } finally {
      activeSub = prevSub;
      shouldTrack = prevShouldTrack;
      cleanupDeps(computed2);
      computed2.flags &= -3;
    }
  }
  function removeSub(link, soft = false) {
    const { dep, prevSub, nextSub } = link;
    if (prevSub) {
      prevSub.nextSub = nextSub;
      link.prevSub = void 0;
    }
    if (nextSub) {
      nextSub.prevSub = prevSub;
      link.nextSub = void 0;
    }
    if (dep.subs === link) {
      dep.subs = prevSub;
      if (!prevSub && dep.computed) {
        dep.computed.flags &= -5;
        for (let l = dep.computed.deps; l; l = l.nextDep) {
          removeSub(l, true);
        }
      }
    }
    if (!soft && !--dep.sc && dep.map) {
      dep.map.delete(dep.key);
    }
  }
  function removeDep(link) {
    const { prevDep, nextDep } = link;
    if (prevDep) {
      prevDep.nextDep = nextDep;
      link.prevDep = void 0;
    }
    if (nextDep) {
      nextDep.prevDep = prevDep;
      link.nextDep = void 0;
    }
  }
  let shouldTrack = true;
  const trackStack = [];
  function pauseTracking() {
    trackStack.push(shouldTrack);
    shouldTrack = false;
  }
  function resetTracking() {
    const last = trackStack.pop();
    shouldTrack = last === void 0 ? true : last;
  }
  function cleanupEffect(e) {
    const { cleanup } = e;
    e.cleanup = void 0;
    if (cleanup) {
      const prevSub = activeSub;
      activeSub = void 0;
      try {
        cleanup();
      } finally {
        activeSub = prevSub;
      }
    }
  }
  let globalVersion = 0;
  class Link {
    constructor(sub, dep) {
      this.sub = sub;
      this.dep = dep;
      this.version = dep.version;
      this.nextDep = this.prevDep = this.nextSub = this.prevSub = this.prevActiveLink = void 0;
    }
  }
  class Dep {
    // TODO isolatedDeclarations "__v_skip"
    constructor(computed2) {
      this.computed = computed2;
      this.version = 0;
      this.activeLink = void 0;
      this.subs = void 0;
      this.map = void 0;
      this.key = void 0;
      this.sc = 0;
      this.__v_skip = true;
    }
    track(debugInfo) {
      if (!activeSub || !shouldTrack || activeSub === this.computed) {
        return;
      }
      let link = this.activeLink;
      if (link === void 0 || link.sub !== activeSub) {
        link = this.activeLink = new Link(activeSub, this);
        if (!activeSub.deps) {
          activeSub.deps = activeSub.depsTail = link;
        } else {
          link.prevDep = activeSub.depsTail;
          activeSub.depsTail.nextDep = link;
          activeSub.depsTail = link;
        }
        addSub(link);
      } else if (link.version === -1) {
        link.version = this.version;
        if (link.nextDep) {
          const next = link.nextDep;
          next.prevDep = link.prevDep;
          if (link.prevDep) {
            link.prevDep.nextDep = next;
          }
          link.prevDep = activeSub.depsTail;
          link.nextDep = void 0;
          activeSub.depsTail.nextDep = link;
          activeSub.depsTail = link;
          if (activeSub.deps === link) {
            activeSub.deps = next;
          }
        }
      }
      return link;
    }
    trigger(debugInfo) {
      this.version++;
      globalVersion++;
      this.notify(debugInfo);
    }
    notify(debugInfo) {
      startBatch();
      try {
        if (false) ;
        for (let link = this.subs; link; link = link.prevSub) {
          if (link.sub.notify()) {
            ;
            link.sub.dep.notify();
          }
        }
      } finally {
        endBatch();
      }
    }
  }
  function addSub(link) {
    link.dep.sc++;
    if (link.sub.flags & 4) {
      const computed2 = link.dep.computed;
      if (computed2 && !link.dep.subs) {
        computed2.flags |= 4 | 16;
        for (let l = computed2.deps; l; l = l.nextDep) {
          addSub(l);
        }
      }
      const currentTail = link.dep.subs;
      if (currentTail !== link) {
        link.prevSub = currentTail;
        if (currentTail) currentTail.nextSub = link;
      }
      link.dep.subs = link;
    }
  }
  const targetMap = /* @__PURE__ */ new WeakMap();
  const ITERATE_KEY = /* @__PURE__ */ Symbol(
    ""
  );
  const MAP_KEY_ITERATE_KEY = /* @__PURE__ */ Symbol(
    ""
  );
  const ARRAY_ITERATE_KEY = /* @__PURE__ */ Symbol(
    ""
  );
  function track(target, type, key) {
    if (shouldTrack && activeSub) {
      let depsMap = targetMap.get(target);
      if (!depsMap) {
        targetMap.set(target, depsMap = /* @__PURE__ */ new Map());
      }
      let dep = depsMap.get(key);
      if (!dep) {
        depsMap.set(key, dep = new Dep());
        dep.map = depsMap;
        dep.key = key;
      }
      {
        dep.track();
      }
    }
  }
  function trigger(target, type, key, newValue, oldValue, oldTarget) {
    const depsMap = targetMap.get(target);
    if (!depsMap) {
      globalVersion++;
      return;
    }
    const run = (dep) => {
      if (dep) {
        {
          dep.trigger();
        }
      }
    };
    startBatch();
    if (type === "clear") {
      depsMap.forEach(run);
    } else {
      const targetIsArray = isArray(target);
      const isArrayIndex = targetIsArray && isIntegerKey(key);
      if (targetIsArray && key === "length") {
        const newLength = Number(newValue);
        depsMap.forEach((dep, key2) => {
          if (key2 === "length" || key2 === ARRAY_ITERATE_KEY || !isSymbol(key2) && key2 >= newLength) {
            run(dep);
          }
        });
      } else {
        if (key !== void 0 || depsMap.has(void 0)) {
          run(depsMap.get(key));
        }
        if (isArrayIndex) {
          run(depsMap.get(ARRAY_ITERATE_KEY));
        }
        switch (type) {
          case "add":
            if (!targetIsArray) {
              run(depsMap.get(ITERATE_KEY));
              if (isMap(target)) {
                run(depsMap.get(MAP_KEY_ITERATE_KEY));
              }
            } else if (isArrayIndex) {
              run(depsMap.get("length"));
            }
            break;
          case "delete":
            if (!targetIsArray) {
              run(depsMap.get(ITERATE_KEY));
              if (isMap(target)) {
                run(depsMap.get(MAP_KEY_ITERATE_KEY));
              }
            }
            break;
          case "set":
            if (isMap(target)) {
              run(depsMap.get(ITERATE_KEY));
            }
            break;
        }
      }
    }
    endBatch();
  }
  function reactiveReadArray(array) {
    const raw = /* @__PURE__ */ toRaw(array);
    if (raw === array) return raw;
    track(raw, "iterate", ARRAY_ITERATE_KEY);
    if (/* @__PURE__ */ isShallow(array)) return raw;
    if (!/* @__PURE__ */ isReadonly(array)) return raw.map(toReactive);
    return /* @__PURE__ */ isReactive(array) ? raw.map((item) => toReadonly(toReactive(item))) : raw.map(toReadonly);
  }
  function shallowReadArray(arr) {
    track(arr = /* @__PURE__ */ toRaw(arr), "iterate", ARRAY_ITERATE_KEY);
    return arr;
  }
  const toReadonlyReactive = (item) => toReadonly(toReactive(item));
  function getWrapper(target) {
    if (/* @__PURE__ */ isReadonly(target)) {
      return /* @__PURE__ */ isReactive(target) ? toReadonlyReactive : toReadonly;
    }
    return toReactive;
  }
  const arrayInstrumentations = {
    __proto__: null,
    [Symbol.iterator]() {
      return iterator(this, Symbol.iterator, getWrapper(this));
    },
    concat(...args) {
      return reactiveReadArray(this).concat(
        ...args.map((x) => isArray(x) ? reactiveReadArray(x) : x)
      );
    },
    entries() {
      const wrap = getWrapper(this);
      return iterator(this, "entries", (value) => {
        value[1] = wrap(value[1]);
        return value;
      });
    },
    every(fn, thisArg) {
      return apply(this, "every", fn, thisArg, void 0, arguments);
    },
    filter(fn, thisArg) {
      return apply(
        this,
        "filter",
        fn,
        thisArg,
        (v) => v.map(getWrapper(this)),
        arguments
      );
    },
    find(fn, thisArg) {
      return apply(
        this,
        "find",
        fn,
        thisArg,
        // only the found item is wrapped, so read the flags only then
        (item) => getWrapper(this)(item),
        arguments
      );
    },
    findIndex(fn, thisArg) {
      return apply(this, "findIndex", fn, thisArg, void 0, arguments);
    },
    findLast(fn, thisArg) {
      return apply(
        this,
        "findLast",
        fn,
        thisArg,
        // only the found item is wrapped, so read the flags only then
        (item) => getWrapper(this)(item),
        arguments
      );
    },
    findLastIndex(fn, thisArg) {
      return apply(this, "findLastIndex", fn, thisArg, void 0, arguments);
    },
    // flat, flatMap could benefit from ARRAY_ITERATE but are not straight-forward to implement
    forEach(fn, thisArg) {
      return apply(this, "forEach", fn, thisArg, void 0, arguments);
    },
    includes(...args) {
      return searchProxy(this, "includes", args);
    },
    indexOf(...args) {
      return searchProxy(this, "indexOf", args);
    },
    join(separator) {
      return reactiveReadArray(this).join(separator);
    },
    // keys() iterator only reads `length`, no optimization required
    lastIndexOf(...args) {
      return searchProxy(this, "lastIndexOf", args);
    },
    map(fn, thisArg) {
      return apply(this, "map", fn, thisArg, void 0, arguments);
    },
    pop() {
      return noTracking(this, "pop");
    },
    push(...args) {
      return noTracking(this, "push", args);
    },
    reduce(fn, ...args) {
      return reduce(this, "reduce", fn, args);
    },
    reduceRight(fn, ...args) {
      return reduce(this, "reduceRight", fn, args);
    },
    shift() {
      return noTracking(this, "shift");
    },
    // slice could use ARRAY_ITERATE but also seems to beg for range tracking
    some(fn, thisArg) {
      return apply(this, "some", fn, thisArg, void 0, arguments);
    },
    splice(...args) {
      return noTracking(this, "splice", args);
    },
    toReversed() {
      return reactiveReadArray(this).toReversed();
    },
    toSorted(comparer) {
      return reactiveReadArray(this).toSorted(comparer);
    },
    toSpliced(...args) {
      return reactiveReadArray(this).toSpliced(...args);
    },
    unshift(...args) {
      return noTracking(this, "unshift", args);
    },
    values() {
      return iterator(this, "values", getWrapper(this));
    }
  };
  function iterator(self2, method, wrapValue) {
    const arr = shallowReadArray(self2);
    const methodFn = arr[method];
    const iter = methodFn.call(arr);
    if (arr !== self2 && !/* @__PURE__ */ isShallow(self2)) {
      if (iter[Symbol.toStringTag] === "Array Iterator") {
        const wrapped = Object.create(Object.getPrototypeOf(iter));
        wrapped.next = () => wrapResult(iter.next(), wrapValue);
        if (methodFn !== arrayProto[method]) {
          Object.defineProperties(wrapped, {
            return: {
              get() {
                const fn = iter.return;
                return typeof fn === "function" ? fn.bind(iter) : fn;
              }
            },
            throw: {
              get() {
                const fn = iter.throw;
                return typeof fn === "function" ? fn.bind(iter) : fn;
              }
            }
          });
        }
        return wrapped;
      }
      iter._next = iter.next;
      iter.next = () => wrapResult(iter._next(), wrapValue);
    }
    return iter;
  }
  function wrapResult(result, wrapValue) {
    if (!result.done) {
      result.value = wrapValue(result.value);
    }
    return result;
  }
  const arrayProto = Array.prototype;
  function apply(self2, method, fn, thisArg, wrappedRetFn, args) {
    const arr = shallowReadArray(self2);
    const needsWrap = arr !== self2 && !/* @__PURE__ */ isShallow(self2);
    const methodFn = arr[method];
    if (methodFn !== arrayProto[method]) {
      const result2 = methodFn.apply(self2, args);
      return needsWrap ? toReactive(result2) : result2;
    }
    let wrappedFn = fn;
    if (arr !== self2) {
      if (needsWrap) {
        const wrap = getWrapper(self2);
        wrappedFn = function(item, index) {
          return fn.call(this, wrap(item), index, self2);
        };
      } else if (fn.length > 2) {
        wrappedFn = function(item, index) {
          return fn.call(this, item, index, self2);
        };
      }
    }
    const result = methodFn.call(arr, wrappedFn, thisArg);
    return needsWrap && wrappedRetFn ? wrappedRetFn(result) : result;
  }
  function reduce(self2, method, fn, args) {
    const arr = shallowReadArray(self2);
    const needsWrap = arr !== self2 && !/* @__PURE__ */ isShallow(self2);
    let wrappedFn = fn;
    let wrapInitialAccumulator = false;
    if (arr !== self2) {
      if (needsWrap) {
        const wrap = getWrapper(self2);
        wrapInitialAccumulator = args.length === 0;
        wrappedFn = function(acc, item, index) {
          if (wrapInitialAccumulator) {
            wrapInitialAccumulator = false;
            acc = wrap(acc);
          }
          return fn.call(this, acc, wrap(item), index, self2);
        };
      } else if (fn.length > 3) {
        wrappedFn = function(acc, item, index) {
          return fn.call(this, acc, item, index, self2);
        };
      }
    }
    const result = arr[method](wrappedFn, ...args);
    return wrapInitialAccumulator ? getWrapper(self2)(result) : result;
  }
  function searchProxy(self2, method, args) {
    const arr = /* @__PURE__ */ toRaw(self2);
    track(arr, "iterate", ARRAY_ITERATE_KEY);
    const res = arr[method](...args);
    if ((res === -1 || res === false) && /* @__PURE__ */ isProxy(args[0])) {
      args[0] = /* @__PURE__ */ toRaw(args[0]);
      return arr[method](...args);
    }
    return res;
  }
  function noTracking(self2, method, args = []) {
    pauseTracking();
    startBatch();
    const res = (/* @__PURE__ */ toRaw(self2))[method].apply(self2, args);
    endBatch();
    resetTracking();
    return res;
  }
  const isNonTrackableKeys = /* @__PURE__ */ makeMap(`__proto__,__v_isRef,__isVue`);
  const builtInSymbols = /* @__PURE__ */ new Set(
    /* @__PURE__ */ Object.getOwnPropertyNames(Symbol).filter((key) => key !== "arguments" && key !== "caller").map((key) => Symbol[key]).filter(isSymbol)
  );
  function hasOwnProperty(key) {
    if (!isSymbol(key)) key = String(key);
    const obj = /* @__PURE__ */ toRaw(this);
    track(obj, "has", key);
    return obj.hasOwnProperty(key);
  }
  class BaseReactiveHandler {
    constructor(_isReadonly = false, _isShallow = false) {
      this._isReadonly = _isReadonly;
      this._isShallow = _isShallow;
    }
    get(target, key, receiver) {
      if (key === "__v_skip") return target["__v_skip"];
      const isReadonly2 = this._isReadonly, isShallow2 = this._isShallow;
      if (key === "__v_isReactive") {
        return !isReadonly2;
      } else if (key === "__v_isReadonly") {
        return isReadonly2;
      } else if (key === "__v_isShallow") {
        return isShallow2;
      } else if (key === "__v_raw") {
        if (receiver === (isReadonly2 ? isShallow2 ? shallowReadonlyMap : readonlyMap : isShallow2 ? shallowReactiveMap : reactiveMap).get(target) || // receiver is not the reactive proxy, but has the same prototype
        // this means the receiver is a user proxy of the reactive proxy
        Object.getPrototypeOf(target) === Object.getPrototypeOf(receiver)) {
          return target;
        }
        return;
      }
      const targetIsArray = isArray(target);
      if (!isReadonly2) {
        let fn;
        if (targetIsArray && (fn = arrayInstrumentations[key])) {
          return fn;
        }
        if (key === "hasOwnProperty") {
          return hasOwnProperty;
        }
      }
      const res = Reflect.get(
        target,
        key,
        // if this is a proxy wrapping a ref, return methods using the raw ref
        // as receiver so that we don't have to call `toRaw` on the ref in all
        // its class methods
        /* @__PURE__ */ isRef(target) ? target : receiver
      );
      if (isSymbol(key) ? builtInSymbols.has(key) : isNonTrackableKeys(key)) {
        return res;
      }
      if (!isReadonly2) {
        track(target, "get", key);
      }
      if (isShallow2) {
        return res;
      }
      if (/* @__PURE__ */ isRef(res)) {
        const value = targetIsArray && isIntegerKey(key) ? res : res.value;
        return isReadonly2 && isObject(value) ? /* @__PURE__ */ readonly(value) : value;
      }
      if (isObject(res)) {
        return isReadonly2 ? /* @__PURE__ */ readonly(res) : /* @__PURE__ */ reactive(res);
      }
      return res;
    }
  }
  class MutableReactiveHandler extends BaseReactiveHandler {
    constructor(isShallow2 = false) {
      super(false, isShallow2);
    }
    set(target, key, value, receiver) {
      let oldValue = target[key];
      const isArrayWithIntegerKey = isArray(target) && isIntegerKey(key);
      if (!this._isShallow) {
        const isOldValueReadonly = /* @__PURE__ */ isReadonly(oldValue);
        if (!/* @__PURE__ */ isShallow(value) && !/* @__PURE__ */ isReadonly(value)) {
          oldValue = /* @__PURE__ */ toRaw(oldValue);
          value = /* @__PURE__ */ toRaw(value);
        }
        if (!isArrayWithIntegerKey && /* @__PURE__ */ isRef(oldValue) && !/* @__PURE__ */ isRef(value)) {
          if (isOldValueReadonly) {
            return true;
          } else {
            oldValue.value = value;
            return true;
          }
        }
      }
      const hadKey = isArrayWithIntegerKey ? Number(key) < target.length : hasOwn(target, key);
      const result = Reflect.set(
        target,
        key,
        value,
        /* @__PURE__ */ isRef(target) ? target : receiver
      );
      if (target === /* @__PURE__ */ toRaw(receiver) && result) {
        if (!hadKey) {
          trigger(target, "add", key, value);
        } else if (hasChanged(value, oldValue)) {
          trigger(target, "set", key, value);
        }
      }
      return result;
    }
    deleteProperty(target, key) {
      const hadKey = hasOwn(target, key);
      target[key];
      const result = Reflect.deleteProperty(target, key);
      if (result && hadKey) {
        trigger(target, "delete", key, void 0);
      }
      return result;
    }
    has(target, key) {
      const result = Reflect.has(target, key);
      if (!isSymbol(key) || !builtInSymbols.has(key)) {
        track(target, "has", key);
      }
      return result;
    }
    ownKeys(target) {
      track(
        target,
        "iterate",
        isArray(target) ? "length" : ITERATE_KEY
      );
      return Reflect.ownKeys(target);
    }
  }
  class ReadonlyReactiveHandler extends BaseReactiveHandler {
    constructor(isShallow2 = false) {
      super(true, isShallow2);
    }
    set(target, key) {
      return true;
    }
    deleteProperty(target, key) {
      return true;
    }
  }
  const mutableHandlers = /* @__PURE__ */ new MutableReactiveHandler();
  const readonlyHandlers = /* @__PURE__ */ new ReadonlyReactiveHandler();
  const shallowReactiveHandlers = /* @__PURE__ */ new MutableReactiveHandler(true);
  const shallowReadonlyHandlers = /* @__PURE__ */ new ReadonlyReactiveHandler(true);
  const toShallow = (value) => value;
  const getProto = (v) => Reflect.getPrototypeOf(v);
  function createIterableMethod(method, isReadonly2, isShallow2) {
    return function(...args) {
      const target = this["__v_raw"];
      const rawTarget = /* @__PURE__ */ toRaw(target);
      const targetIsMap = isMap(rawTarget);
      const isPair = method === "entries" || method === Symbol.iterator && targetIsMap;
      const isKeyOnly = method === "keys" && targetIsMap;
      const innerIterator = target[method](...args);
      const wrap = isShallow2 ? toShallow : isReadonly2 ? toReadonly : toReactive;
      !isReadonly2 && track(
        rawTarget,
        "iterate",
        isKeyOnly ? MAP_KEY_ITERATE_KEY : ITERATE_KEY
      );
      return extend(
        // inheriting all iterator properties
        Object.create(innerIterator),
        {
          // iterator protocol
          next() {
            const { value, done } = innerIterator.next();
            return done ? { value, done } : {
              value: isPair ? [wrap(value[0]), wrap(value[1])] : wrap(value),
              done
            };
          }
        }
      );
    };
  }
  function createReadonlyMethod(type) {
    return function(...args) {
      return type === "delete" ? false : type === "clear" ? void 0 : this;
    };
  }
  function createInstrumentations(readonly2, shallow) {
    const instrumentations = {
      get(key) {
        const target = this["__v_raw"];
        const rawTarget = /* @__PURE__ */ toRaw(target);
        const rawKey = /* @__PURE__ */ toRaw(key);
        if (!readonly2) {
          if (hasChanged(key, rawKey)) {
            track(rawTarget, "get", key);
          }
          track(rawTarget, "get", rawKey);
        }
        const { has } = getProto(rawTarget);
        const wrap = shallow ? toShallow : readonly2 ? toReadonly : toReactive;
        if (has.call(rawTarget, key)) {
          return wrap(target.get(key));
        } else if (has.call(rawTarget, rawKey)) {
          return wrap(target.get(rawKey));
        } else if (target !== rawTarget) {
          target.get(key);
        }
      },
      get size() {
        const target = this["__v_raw"];
        !readonly2 && track(/* @__PURE__ */ toRaw(target), "iterate", ITERATE_KEY);
        return target.size;
      },
      has(key) {
        const target = this["__v_raw"];
        const rawTarget = /* @__PURE__ */ toRaw(target);
        const rawKey = /* @__PURE__ */ toRaw(key);
        if (!readonly2) {
          if (hasChanged(key, rawKey)) {
            track(rawTarget, "has", key);
          }
          track(rawTarget, "has", rawKey);
        }
        return key === rawKey ? target.has(key) : target.has(key) || target.has(rawKey);
      },
      forEach(callback, thisArg) {
        const observed = this;
        const target = observed["__v_raw"];
        const rawTarget = /* @__PURE__ */ toRaw(target);
        const wrap = shallow ? toShallow : readonly2 ? toReadonly : toReactive;
        !readonly2 && track(rawTarget, "iterate", ITERATE_KEY);
        return target.forEach((value, key) => {
          return callback.call(thisArg, wrap(value), wrap(key), observed);
        });
      }
    };
    extend(
      instrumentations,
      readonly2 ? {
        add: createReadonlyMethod("add"),
        set: createReadonlyMethod("set"),
        delete: createReadonlyMethod("delete"),
        clear: createReadonlyMethod("clear")
      } : {
        add(value) {
          const target = /* @__PURE__ */ toRaw(this);
          const proto = getProto(target);
          const rawValue = /* @__PURE__ */ toRaw(value);
          const valueToAdd = !shallow && !/* @__PURE__ */ isShallow(value) && !/* @__PURE__ */ isReadonly(value) ? rawValue : value;
          const hadKey = proto.has.call(target, valueToAdd) || hasChanged(value, valueToAdd) && proto.has.call(target, value) || hasChanged(rawValue, valueToAdd) && proto.has.call(target, rawValue);
          if (!hadKey) {
            target.add(valueToAdd);
            trigger(target, "add", valueToAdd, valueToAdd);
          }
          return this;
        },
        set(key, value) {
          if (!shallow && !/* @__PURE__ */ isShallow(value) && !/* @__PURE__ */ isReadonly(value)) {
            value = /* @__PURE__ */ toRaw(value);
          }
          const target = /* @__PURE__ */ toRaw(this);
          const { has, get } = getProto(target);
          let hadKey = has.call(target, key);
          if (!hadKey) {
            key = /* @__PURE__ */ toRaw(key);
            hadKey = has.call(target, key);
          }
          const oldValue = get.call(target, key);
          target.set(key, value);
          if (!hadKey) {
            trigger(target, "add", key, value);
          } else if (hasChanged(value, oldValue)) {
            trigger(target, "set", key, value);
          }
          return this;
        },
        delete(key) {
          const target = /* @__PURE__ */ toRaw(this);
          const { has, get } = getProto(target);
          let hadKey = has.call(target, key);
          if (!hadKey) {
            key = /* @__PURE__ */ toRaw(key);
            hadKey = has.call(target, key);
          }
          get ? get.call(target, key) : void 0;
          const result = target.delete(key);
          if (hadKey) {
            trigger(target, "delete", key, void 0);
          }
          return result;
        },
        clear() {
          const target = /* @__PURE__ */ toRaw(this);
          const hadItems = target.size !== 0;
          const result = target.clear();
          if (hadItems) {
            trigger(
              target,
              "clear",
              void 0,
              void 0
            );
          }
          return result;
        }
      }
    );
    const iteratorMethods = [
      "keys",
      "values",
      "entries",
      Symbol.iterator
    ];
    iteratorMethods.forEach((method) => {
      instrumentations[method] = createIterableMethod(method, readonly2, shallow);
    });
    return instrumentations;
  }
  function createInstrumentationGetter(isReadonly2, shallow) {
    const instrumentations = createInstrumentations(isReadonly2, shallow);
    return (target, key, receiver) => {
      if (key === "__v_isReactive") {
        return !isReadonly2;
      } else if (key === "__v_isReadonly") {
        return isReadonly2;
      } else if (key === "__v_isShallow") {
        return shallow;
      } else if (key === "__v_raw") {
        return target;
      }
      return Reflect.get(
        hasOwn(instrumentations, key) && key in target ? instrumentations : target,
        key,
        receiver
      );
    };
  }
  const mutableCollectionHandlers = {
    get: /* @__PURE__ */ createInstrumentationGetter(false, false)
  };
  const shallowCollectionHandlers = {
    get: /* @__PURE__ */ createInstrumentationGetter(false, true)
  };
  const readonlyCollectionHandlers = {
    get: /* @__PURE__ */ createInstrumentationGetter(true, false)
  };
  const shallowReadonlyCollectionHandlers = {
    get: /* @__PURE__ */ createInstrumentationGetter(true, true)
  };
  const reactiveMap = /* @__PURE__ */ new WeakMap();
  const shallowReactiveMap = /* @__PURE__ */ new WeakMap();
  const readonlyMap = /* @__PURE__ */ new WeakMap();
  const shallowReadonlyMap = /* @__PURE__ */ new WeakMap();
  function targetTypeMap(rawType) {
    switch (rawType) {
      case "Object":
      case "Array":
        return 1;
      case "Map":
      case "Set":
      case "WeakMap":
      case "WeakSet":
        return 2;
      default:
        return 0;
    }
  }
  // @__NO_SIDE_EFFECTS__
  function reactive(target) {
    if (/* @__PURE__ */ isReadonly(target)) {
      return target;
    }
    return createReactiveObject(
      target,
      false,
      mutableHandlers,
      mutableCollectionHandlers,
      reactiveMap
    );
  }
  // @__NO_SIDE_EFFECTS__
  function shallowReactive(target) {
    return createReactiveObject(
      target,
      false,
      shallowReactiveHandlers,
      shallowCollectionHandlers,
      shallowReactiveMap
    );
  }
  // @__NO_SIDE_EFFECTS__
  function readonly(target) {
    return createReactiveObject(
      target,
      true,
      readonlyHandlers,
      readonlyCollectionHandlers,
      readonlyMap
    );
  }
  // @__NO_SIDE_EFFECTS__
  function shallowReadonly(target) {
    return createReactiveObject(
      target,
      true,
      shallowReadonlyHandlers,
      shallowReadonlyCollectionHandlers,
      shallowReadonlyMap
    );
  }
  function createReactiveObject(target, isReadonly2, baseHandlers, collectionHandlers, proxyMap) {
    if (!isObject(target)) {
      return target;
    }
    if (target["__v_raw"] && !(isReadonly2 && target["__v_isReactive"])) {
      return target;
    }
    if (target["__v_skip"] || !Object.isExtensible(target)) {
      return target;
    }
    const existingProxy = proxyMap.get(target);
    if (existingProxy) {
      return existingProxy;
    }
    const targetType = targetTypeMap(toRawType(target));
    if (targetType === 0) {
      return target;
    }
    const proxy = new Proxy(
      target,
      targetType === 2 ? collectionHandlers : baseHandlers
    );
    proxyMap.set(target, proxy);
    return proxy;
  }
  // @__NO_SIDE_EFFECTS__
  function isReactive(value) {
    if (/* @__PURE__ */ isReadonly(value)) {
      return /* @__PURE__ */ isReactive(value["__v_raw"]);
    }
    return !!(value && value["__v_isReactive"]);
  }
  // @__NO_SIDE_EFFECTS__
  function isReadonly(value) {
    return !!(value && value["__v_isReadonly"]);
  }
  // @__NO_SIDE_EFFECTS__
  function isShallow(value) {
    return !!(value && value["__v_isShallow"]);
  }
  // @__NO_SIDE_EFFECTS__
  function isProxy(value) {
    return value ? !!value["__v_raw"] : false;
  }
  // @__NO_SIDE_EFFECTS__
  function toRaw(observed) {
    const raw = observed && observed["__v_raw"];
    return raw ? /* @__PURE__ */ toRaw(raw) : observed;
  }
  function markRaw(value) {
    if (!hasOwn(value, "__v_skip") && Object.isExtensible(value)) {
      def(value, "__v_skip", true);
    }
    return value;
  }
  const toReactive = (value) => isObject(value) ? /* @__PURE__ */ reactive(value) : value;
  const toReadonly = (value) => isObject(value) ? /* @__PURE__ */ readonly(value) : value;
  // @__NO_SIDE_EFFECTS__
  function isRef(r) {
    return r ? r["__v_isRef"] === true : false;
  }
  // @__NO_SIDE_EFFECTS__
  function ref(value) {
    return createRef(value, false);
  }
  function createRef(rawValue, shallow) {
    if (/* @__PURE__ */ isRef(rawValue)) {
      return rawValue;
    }
    return new RefImpl(rawValue, shallow);
  }
  class RefImpl {
    constructor(value, isShallow2) {
      this.dep = new Dep();
      this["__v_isRef"] = true;
      this["__v_isShallow"] = false;
      this._rawValue = isShallow2 ? value : /* @__PURE__ */ toRaw(value);
      this._value = isShallow2 ? value : toReactive(value);
      this["__v_isShallow"] = isShallow2;
    }
    get value() {
      {
        this.dep.track();
      }
      return this._value;
    }
    set value(newValue) {
      const oldValue = this._rawValue;
      const useDirectValue = this["__v_isShallow"] || /* @__PURE__ */ isShallow(newValue) || /* @__PURE__ */ isReadonly(newValue);
      newValue = useDirectValue ? newValue : /* @__PURE__ */ toRaw(newValue);
      if (hasChanged(newValue, oldValue)) {
        this._rawValue = newValue;
        this._value = useDirectValue ? newValue : toReactive(newValue);
        {
          this.dep.trigger();
        }
      }
    }
  }
  function unref(ref2) {
    return /* @__PURE__ */ isRef(ref2) ? ref2.value : ref2;
  }
  const shallowUnwrapHandlers = {
    get: (target, key, receiver) => key === "__v_raw" ? target : unref(Reflect.get(target, key, receiver)),
    set: (target, key, value, receiver) => {
      const oldValue = target[key];
      if (/* @__PURE__ */ isRef(oldValue) && !/* @__PURE__ */ isRef(value)) {
        oldValue.value = value;
        return true;
      } else {
        return Reflect.set(target, key, value, receiver);
      }
    }
  };
  function proxyRefs(objectWithRefs) {
    return /* @__PURE__ */ isReactive(objectWithRefs) ? objectWithRefs : new Proxy(objectWithRefs, shallowUnwrapHandlers);
  }
  class ComputedRefImpl {
    constructor(fn, setter, isSSR) {
      this.fn = fn;
      this.setter = setter;
      this._value = void 0;
      this.dep = new Dep(this);
      this.__v_isRef = true;
      this.deps = void 0;
      this.depsTail = void 0;
      this.flags = 16;
      this.globalVersion = globalVersion - 1;
      this.next = void 0;
      this.effect = this;
      this["__v_isReadonly"] = !setter;
      this.isSSR = isSSR;
    }
    /**
     * @internal
     */
    notify() {
      this.flags |= 16;
      if (!(this.flags & 8) && // avoid infinite self recursion
      activeSub !== this) {
        batch(this, true);
        return true;
      }
    }
    get value() {
      const link = this.dep.track();
      refreshComputed(this);
      if (link) {
        link.version = this.dep.version;
      }
      return this._value;
    }
    set value(newValue) {
      if (this.setter) {
        this.setter(newValue);
      }
    }
  }
  // @__NO_SIDE_EFFECTS__
  function computed$1(getterOrOptions, debugOptions, isSSR = false) {
    let getter;
    let setter;
    if (isFunction(getterOrOptions)) {
      getter = getterOrOptions;
    } else {
      getter = getterOrOptions.get;
      setter = getterOrOptions.set;
    }
    const cRef = new ComputedRefImpl(getter, setter, isSSR);
    return cRef;
  }
  const INITIAL_WATCHER_VALUE = {};
  const cleanupMap = /* @__PURE__ */ new WeakMap();
  let activeWatcher = void 0;
  function onWatcherCleanup(cleanupFn, failSilently = false, owner = activeWatcher) {
    if (owner) {
      let cleanups = cleanupMap.get(owner);
      if (!cleanups) cleanupMap.set(owner, cleanups = []);
      cleanups.push(cleanupFn);
    }
  }
  function watch$1(source, cb, options = EMPTY_OBJ) {
    const { immediate, deep, once, scheduler, augmentJob, call, onStop } = options;
    const reactiveGetter = (source2) => {
      if (deep) return source2;
      if (/* @__PURE__ */ isShallow(source2) || deep === false || deep === 0)
        return traverse(source2, 1);
      return traverse(source2);
    };
    let effect2;
    let getter;
    let cleanup;
    let boundCleanup;
    let forceTrigger = false;
    let isMultiSource = false;
    if (/* @__PURE__ */ isRef(source)) {
      getter = () => source.value;
      forceTrigger = /* @__PURE__ */ isShallow(source);
    } else if (/* @__PURE__ */ isReactive(source)) {
      getter = () => reactiveGetter(source);
      forceTrigger = true;
    } else if (isArray(source)) {
      isMultiSource = true;
      forceTrigger = source.some((s) => /* @__PURE__ */ isReactive(s) || /* @__PURE__ */ isShallow(s));
      getter = () => source.map((s) => {
        if (/* @__PURE__ */ isRef(s)) {
          return s.value;
        } else if (/* @__PURE__ */ isReactive(s)) {
          return reactiveGetter(s);
        } else if (isFunction(s)) {
          return call ? call(s, 2) : s();
        } else ;
      });
    } else if (isFunction(source)) {
      if (cb) {
        getter = call ? () => call(source, 2) : source;
      } else {
        getter = () => {
          if (cleanup) {
            pauseTracking();
            try {
              cleanup();
            } finally {
              resetTracking();
            }
          }
          const currentEffect = activeWatcher;
          activeWatcher = effect2;
          try {
            return call ? call(source, 3, [boundCleanup]) : source(boundCleanup);
          } finally {
            activeWatcher = currentEffect;
          }
        };
      }
    } else {
      getter = NOOP;
    }
    if (cb && deep) {
      const baseGetter = getter;
      const depth = deep === true ? Infinity : deep;
      getter = () => traverse(baseGetter(), isMultiSource ? depth + 1 : depth);
    }
    const scope = getCurrentScope();
    const watchHandle = () => {
      effect2.stop();
      if (scope && scope.active) {
        remove(scope.effects, effect2);
      }
    };
    let onceCallbackInvoked = false;
    if (once && cb) {
      const _cb = cb;
      cb = (...args) => {
        onceCallbackInvoked = true;
        try {
          return _cb(...args);
        } finally {
          watchHandle();
        }
      };
    }
    let oldValue = isMultiSource ? new Array(source.length).fill(INITIAL_WATCHER_VALUE) : INITIAL_WATCHER_VALUE;
    const job = (immediateFirstRun) => {
      if (onceCallbackInvoked || !(effect2.flags & 1) || !effect2.dirty && !immediateFirstRun) {
        return;
      }
      if (cb) {
        const newValue = effect2.run();
        if (immediateFirstRun || deep || forceTrigger || (isMultiSource ? newValue.some((v, i) => hasChanged(v, oldValue[i])) : hasChanged(newValue, oldValue))) {
          const currentWatcher = activeWatcher;
          pauseTracking();
          try {
            if (cleanup) {
              cleanup();
            }
            activeWatcher = effect2;
            const args = [
              newValue,
              // pass undefined as the old value when it's changed for the first time
              oldValue === INITIAL_WATCHER_VALUE ? void 0 : isMultiSource && oldValue[0] === INITIAL_WATCHER_VALUE ? [] : oldValue,
              boundCleanup
            ];
            oldValue = newValue;
            call ? call(cb, 3, args) : (
              // @ts-expect-error
              cb(...args)
            );
          } finally {
            activeWatcher = currentWatcher;
            resetTracking();
          }
        }
      } else {
        effect2.run();
      }
    };
    if (augmentJob) {
      augmentJob(job);
    }
    effect2 = new ReactiveEffect(getter);
    effect2.scheduler = scheduler ? () => scheduler(job, false) : job;
    boundCleanup = (fn) => onWatcherCleanup(fn, false, effect2);
    cleanup = effect2.onStop = () => {
      const cleanups = cleanupMap.get(effect2);
      if (cleanups) {
        if (call) {
          call(cleanups, 4);
        } else {
          for (const cleanup2 of cleanups) cleanup2();
        }
        cleanupMap.delete(effect2);
      }
    };
    if (onStop) {
      effect2.onStop = () => {
        cleanup();
        onStop();
      };
    }
    if (cb) {
      if (immediate) {
        job(true);
      } else {
        oldValue = effect2.run();
      }
    } else if (scheduler) {
      scheduler(job.bind(null, true), true);
    } else {
      effect2.run();
    }
    watchHandle.pause = effect2.pause.bind(effect2);
    watchHandle.resume = effect2.resume.bind(effect2);
    watchHandle.stop = watchHandle;
    return watchHandle;
  }
  function traverse(value, depth = Infinity, seen) {
    if (depth <= 0 || !isObject(value) || value["__v_skip"]) {
      return value;
    }
    seen = seen || /* @__PURE__ */ new Map();
    if ((seen.get(value) || 0) >= depth) {
      return value;
    }
    seen.set(value, depth);
    depth--;
    if (/* @__PURE__ */ isRef(value)) {
      traverse(value.value, depth, seen);
    } else if (isArray(value)) {
      if (/* @__PURE__ */ isReactive(value) && !/* @__PURE__ */ isReadonly(value) && !/* @__PURE__ */ isShallow(value)) {
        const raw = /* @__PURE__ */ toRaw(value);
        track(raw, "iterate", ARRAY_ITERATE_KEY);
        for (let i = 0; i < raw.length; i++) {
          const item = raw[i];
          traverse(/* @__PURE__ */ isRef(item) ? item : toReactive(item), depth, seen);
        }
      } else {
        for (let i = 0; i < value.length; i++) {
          traverse(value[i], depth, seen);
        }
      }
    } else if (isSet(value) || isMap(value)) {
      value.forEach((v) => {
        traverse(v, depth, seen);
      });
    } else if (isPlainObject(value)) {
      for (const key in value) {
        traverse(value[key], depth, seen);
      }
      const raw = /* @__PURE__ */ toRaw(value);
      for (const key of Object.getOwnPropertySymbols(raw)) {
        if (Object.prototype.propertyIsEnumerable.call(raw, key)) {
          traverse(value[key], depth, seen);
        }
      }
    }
    return value;
  }
  const stack = [];
  let isWarning = false;
  function warn$1(msg, ...args) {
    if (isWarning) return;
    isWarning = true;
    pauseTracking();
    const instance = stack.length ? stack[stack.length - 1].component : null;
    const appWarnHandler = instance && instance.appContext.config.warnHandler;
    const trace = getComponentTrace();
    if (appWarnHandler) {
      callWithErrorHandling(
        appWarnHandler,
        instance,
        11,
        [
          // eslint-disable-next-line no-restricted-syntax
          msg + args.map((a) => {
            var _a, _b;
            return (_b = (_a = a.toString) == null ? void 0 : _a.call(a)) != null ? _b : JSON.stringify(a);
          }).join(""),
          instance && instance.proxy,
          trace.map(
            ({ vnode }) => `at <${formatComponentName(instance, vnode.type)}>`
          ).join("\n"),
          trace
        ]
      );
    } else {
      const warnArgs = [`[Vue warn]: ${msg}`, ...args];
      if (trace.length && // avoid spamming console during tests
      true) {
        warnArgs.push(`
`, ...formatTrace(trace));
      }
      console.warn(...warnArgs);
    }
    resetTracking();
    isWarning = false;
  }
  function getComponentTrace() {
    let currentVNode = stack[stack.length - 1];
    if (!currentVNode) {
      return [];
    }
    const normalizedStack = [];
    while (currentVNode) {
      const last = normalizedStack[0];
      if (last && last.vnode === currentVNode) {
        last.recurseCount++;
      } else {
        normalizedStack.push({
          vnode: currentVNode,
          recurseCount: 0
        });
      }
      const parentInstance = currentVNode.component && currentVNode.component.parent;
      currentVNode = parentInstance && parentInstance.vnode;
    }
    return normalizedStack;
  }
  function formatTrace(trace) {
    const logs = [];
    trace.forEach((entry, i) => {
      logs.push(...i === 0 ? [] : [`
`], ...formatTraceEntry(entry));
    });
    return logs;
  }
  function formatTraceEntry({ vnode, recurseCount }) {
    const postfix = recurseCount > 0 ? `... (${recurseCount} recursive calls)` : ``;
    const isRoot = vnode.component ? vnode.component.parent == null : false;
    const open = ` at <${formatComponentName(
      vnode.component,
      vnode.type,
      isRoot
    )}`;
    const close = `>` + postfix;
    return vnode.props ? [open, ...formatProps(vnode.props), close] : [open + close];
  }
  function formatProps(props) {
    const res = [];
    const keys = Object.keys(props);
    keys.slice(0, 3).forEach((key) => {
      res.push(...formatProp(key, props[key]));
    });
    if (keys.length > 3) {
      res.push(` ...`);
    }
    return res;
  }
  function formatProp(key, value, raw) {
    if (isString(value)) {
      value = JSON.stringify(value);
      return raw ? value : [`${key}=${value}`];
    } else if (typeof value === "number" || typeof value === "boolean" || value == null) {
      return raw ? value : [`${key}=${value}`];
    } else if (/* @__PURE__ */ isRef(value)) {
      value = formatProp(key, /* @__PURE__ */ toRaw(value.value), true);
      return raw ? value : [`${key}=Ref<`, value, `>`];
    } else if (isFunction(value)) {
      return [`${key}=fn${value.name ? `<${value.name}>` : ``}`];
    } else {
      value = /* @__PURE__ */ toRaw(value);
      return raw ? value : [`${key}=`, value];
    }
  }
  function callWithErrorHandling(fn, instance, type, args) {
    try {
      return args ? fn(...args) : fn();
    } catch (err) {
      handleError(err, instance, type);
    }
  }
  function callWithAsyncErrorHandling(fn, instance, type, args) {
    if (isFunction(fn)) {
      const res = callWithErrorHandling(fn, instance, type, args);
      if (res && isPromise(res)) {
        res.catch((err) => {
          handleError(err, instance, type, void 0, true);
        });
      }
      return res;
    }
    if (isArray(fn)) {
      const values = [];
      for (let i = 0; i < fn.length; i++) {
        values.push(callWithAsyncErrorHandling(fn[i], instance, type, args));
      }
      return values;
    }
  }
  function handleError(err, instance, type, throwInDev = true, isAsyncError = false) {
    const contextVNode = instance ? instance.vnode : null;
    const { errorHandler, throwUnhandledErrorInProduction } = instance && instance.appContext.config || EMPTY_OBJ;
    if (instance) {
      let cur = instance.parent;
      const exposedInstance = instance.proxy;
      const errorInfo = `https://vuejs.org/error-reference/#runtime-${type}`;
      while (cur) {
        const errorCapturedHooks = cur.ec;
        if (errorCapturedHooks && !cur.isUnmounted && // Async failures may outlive stopped scopes whose unmount effects
        // are deferred or discarded by Suspense.
        (!isAsyncError || cur.scope.active)) {
          for (let i = 0; i < errorCapturedHooks.length; i++) {
            if (errorCapturedHooks[i](err, exposedInstance, errorInfo) === false) {
              return;
            }
          }
        }
        cur = cur.parent;
      }
      if (errorHandler) {
        pauseTracking();
        callWithErrorHandling(errorHandler, null, 10, [
          err,
          exposedInstance,
          errorInfo
        ]);
        resetTracking();
        return;
      }
    }
    logError(err, type, contextVNode, throwInDev, throwUnhandledErrorInProduction);
  }
  function logError(err, type, contextVNode, throwInDev = true, throwInProd = false) {
    if (throwInProd) {
      throw err;
    } else {
      console.error(err);
    }
  }
  const queue = [];
  let flushIndex = -1;
  const pendingPostFlushCbs = [];
  let activePostFlushCbs = null;
  let postFlushIndex = 0;
  const resolvedPromise = /* @__PURE__ */ Promise.resolve();
  let currentFlushPromise = null;
  function nextTick(fn) {
    const p2 = currentFlushPromise || resolvedPromise;
    return fn ? p2.then(this ? fn.bind(this) : fn) : p2;
  }
  function findInsertionIndex(id) {
    let start = flushIndex + 1;
    let end = queue.length;
    while (start < end) {
      const middle = start + end >>> 1;
      const middleJob = queue[middle];
      const middleJobId = getId(middleJob);
      if (middleJobId < id || middleJobId === id && middleJob.flags & 2) {
        start = middle + 1;
      } else {
        end = middle;
      }
    }
    return start;
  }
  function queueJob(job) {
    if (!(job.flags & 1)) {
      const jobId = getId(job);
      const lastJob = queue[queue.length - 1];
      if (!lastJob || // fast path when the job id is larger than the tail
      !(job.flags & 2) && jobId >= getId(lastJob)) {
        queue.push(job);
      } else {
        queue.splice(findInsertionIndex(jobId), 0, job);
      }
      job.flags |= 1;
      queueFlush();
    }
  }
  function queueFlush() {
    if (!currentFlushPromise) {
      currentFlushPromise = resolvedPromise.then(flushJobs);
    }
  }
  function queuePostFlushCb(cb) {
    if (!isArray(cb)) {
      if (activePostFlushCbs && cb.id === -1) {
        activePostFlushCbs.splice(postFlushIndex + 1, 0, cb);
      } else if (!(cb.flags & 1)) {
        pendingPostFlushCbs.push(cb);
        cb.flags |= 1;
      }
    } else {
      for (let i = 0; i < cb.length; i++) {
        pendingPostFlushCbs.push(cb[i]);
      }
    }
    queueFlush();
  }
  function flushPreFlushCbs(instance, minUid, seen, i = flushIndex + 1) {
    for (; i < queue.length; i++) {
      const cb = queue[i];
      if (cb && cb.flags & 2) {
        if (instance && cb.id !== instance.uid || minUid !== void 0 && !(cb.id >= minUid)) {
          continue;
        }
        queue.splice(i, 1);
        i = instance ? i - 1 : flushIndex;
        if (cb.flags & 4) {
          cb.flags &= -2;
        }
        cb();
        if (!(cb.flags & 4)) {
          cb.flags &= -2;
        }
      }
    }
  }
  function flushPostFlushCbs(seen, skip, minUid = 0) {
    if (pendingPostFlushCbs.length) {
      let cbs = pendingPostFlushCbs;
      let kept = 0;
      if (skip) {
        cbs = [];
        for (let i = 0; i < pendingPostFlushCbs.length; i++) {
          const cb = pendingPostFlushCbs[i];
          if (cb.i !== void 0 ? !cb.i || cb.i.uid < minUid : skip.has(cb)) {
            pendingPostFlushCbs[kept++] = cb;
          } else {
            cbs.push(cb);
          }
        }
      }
      const deduped = [...new Set(cbs)].sort((a, b) => getId(a) - getId(b));
      pendingPostFlushCbs.length = kept;
      if (activePostFlushCbs) {
        for (let i = 0; i < deduped.length; i++) {
          activePostFlushCbs.push(deduped[i]);
        }
        return;
      }
      activePostFlushCbs = deduped;
      for (postFlushIndex = 0; postFlushIndex < activePostFlushCbs.length; postFlushIndex++) {
        const cb = activePostFlushCbs[postFlushIndex];
        if (cb.flags & 4) {
          cb.flags &= -2;
        }
        if (!(cb.flags & 8)) cb();
        cb.flags &= -2;
      }
      activePostFlushCbs = null;
      postFlushIndex = 0;
    }
  }
  let isFlushing = false;
  function flushOnAppMount(fn, minUid) {
    if (isFlushing) {
      fn();
      return;
    }
    const queued = minUid === void 0 ? void 0 : new Set(pendingPostFlushCbs);
    fn();
    isFlushing = true;
    try {
      flushPreFlushCbs(void 0, minUid);
      flushPostFlushCbs(void 0, queued, minUid);
    } finally {
      isFlushing = false;
    }
  }
  const getId = (job) => job.id == null ? job.flags & 2 ? -1 : Infinity : job.id;
  function flushJobs(seen) {
    try {
      for (flushIndex = 0; flushIndex < queue.length; flushIndex++) {
        const job = queue[flushIndex];
        if (job && !(job.flags & 8)) {
          if (false) ;
          if (job.flags & 4) {
            job.flags &= ~1;
          }
          callWithErrorHandling(
            job,
            job.i,
            job.i ? 15 : 14
          );
          if (!(job.flags & 4)) {
            job.flags &= ~1;
          }
        }
      }
    } finally {
      for (; flushIndex < queue.length; flushIndex++) {
        const job = queue[flushIndex];
        if (job) {
          job.flags &= -2;
        }
      }
      flushIndex = -1;
      queue.length = 0;
      flushPostFlushCbs();
      currentFlushPromise = null;
      if (queue.length || pendingPostFlushCbs.length) {
        flushJobs();
      }
    }
  }
  let currentRenderingInstance = null;
  let currentScopeId = null;
  function setCurrentRenderingInstance(instance) {
    const prev = currentRenderingInstance;
    currentRenderingInstance = instance;
    currentScopeId = instance && instance.type.__scopeId || null;
    return prev;
  }
  function withCtx(fn, ctx = currentRenderingInstance, isNonScopedSlot) {
    if (!ctx) return fn;
    if (fn._n) {
      return fn;
    }
    const renderFnWithContext = (...args) => {
      if (renderFnWithContext._d) {
        setBlockTracking(-1);
      }
      const prevInstance = setCurrentRenderingInstance(ctx);
      const prevStackSize = blockStack.length;
      let res;
      try {
        res = fn(...args);
      } finally {
        for (let i = blockStack.length; i > prevStackSize; i--) closeBlock();
        setCurrentRenderingInstance(prevInstance);
        if (renderFnWithContext._d) {
          setBlockTracking(1);
        }
      }
      return res;
    };
    renderFnWithContext._n = true;
    renderFnWithContext._c = true;
    renderFnWithContext._d = true;
    return renderFnWithContext;
  }
  function withDirectives(vnode, directives) {
    if (currentRenderingInstance === null) {
      return vnode;
    }
    const instance = getComponentPublicInstance(currentRenderingInstance);
    const bindings = vnode.dirs || (vnode.dirs = []);
    for (let i = 0; i < directives.length; i++) {
      const directive = directives[i];
      let dir = directive[0];
      const value = directive[1];
      const arg = directive[2];
      const modifiers = directive[3] === void 0 ? EMPTY_OBJ : directive[3];
      if (dir) {
        if (isFunction(dir)) {
          dir = {
            mounted: dir,
            updated: dir
          };
        }
        if (dir.deep) {
          traverse(value);
        }
        bindings.push({
          dir,
          instance,
          value,
          oldValue: void 0,
          arg,
          modifiers
        });
      }
    }
    return vnode;
  }
  function invokeDirectiveHook(vnode, prevVNode, instance, name) {
    let hookVNode = vnode;
    if (name === "beforeMount") {
      vnode._mount = vnode;
    } else if (name === "beforeUpdate") {
      const mount = prevVNode && prevVNode._mount;
      if (mount) {
        mount._latest = vnode;
        vnode._mount = mount;
      }
    } else if (name === "mounted") {
      const latest = vnode._latest;
      vnode._mount = vnode._latest = void 0;
      if (latest) {
        hookVNode = latest;
        latest._mount = void 0;
      }
    }
    const bindings = hookVNode.dirs;
    const oldBindings = prevVNode && prevVNode.dirs;
    for (let i = 0; i < bindings.length; i++) {
      let binding = bindings[i];
      if (oldBindings) {
        binding.oldValue = oldBindings[i].value;
      } else if (name === "mounted" && binding.oldValue !== void 0) {
        binding = extend({}, binding, { oldValue: void 0 });
      }
      let hook = binding.dir[name];
      if (hook) {
        pauseTracking();
        callWithAsyncErrorHandling(hook, instance, 8, [
          vnode.el,
          binding,
          hookVNode,
          prevVNode
        ]);
        resetTracking();
      }
    }
  }
  function provide(key, value) {
    if (currentInstance) {
      let provides = currentInstance.provides;
      const parentProvides = currentInstance.parent && currentInstance.parent.provides;
      if (parentProvides === provides) {
        provides = currentInstance.provides = Object.create(parentProvides);
      }
      provides[key] = value;
    }
  }
  function inject(key, defaultValue, treatDefaultAsFactory = false) {
    const instance = getCurrentInstance();
    if (instance || currentApp) {
      let provides = currentApp ? currentApp._context.provides : instance ? instance.parent == null || instance.ce ? instance.vnode.appContext && instance.vnode.appContext.provides : instance.parent.provides : void 0;
      if (provides && key in provides) {
        return provides[key];
      } else if (arguments.length > 1) {
        return treatDefaultAsFactory && isFunction(defaultValue) ? defaultValue.call(instance && instance.proxy) : defaultValue;
      } else ;
    }
  }
  const ssrContextKey = /* @__PURE__ */ Symbol.for("v-scx");
  const useSSRContext = () => {
    {
      const ctx = inject(ssrContextKey);
      return ctx;
    }
  };
  function watch(source, cb, options) {
    return doWatch(source, cb, options);
  }
  function doWatch(source, cb, options = EMPTY_OBJ) {
    const { immediate, deep, flush, once } = options;
    const baseWatchOptions = extend({}, options);
    const runsImmediately = cb && immediate || !cb && flush !== "post";
    let ssrCleanup;
    if (isInSSRComponentSetup) {
      if (flush === "sync") {
        const ctx = useSSRContext();
        ssrCleanup = ctx.__watcherHandles || (ctx.__watcherHandles = []);
      } else if (!runsImmediately) {
        const watchStopHandle = () => {
        };
        watchStopHandle.stop = NOOP;
        watchStopHandle.resume = NOOP;
        watchStopHandle.pause = NOOP;
        return watchStopHandle;
      }
    }
    let instance = currentInstance;
    let watcherJob;
    if (instance && getCurrentScope() !== instance.scope) {
      if (instance.scope.active) {
        const ownerScope = instance.scope.run(() => new EffectScope());
        ownerScope.run(
          () => onScopeDispose(
            () => (
              // deferred: the watchers this unmount stops still report to the owner
              Promise.resolve().then(() => {
                instance = null;
                if (watcherJob) watcherJob.i = null;
              })
            )
          )
        );
        baseWatchOptions.onStop = () => ownerScope.stop();
      } else {
        instance = null;
      }
    }
    baseWatchOptions.call = (fn, type, args) => callWithAsyncErrorHandling(fn, instance, type, args);
    let isPre = false;
    if (flush === "post") {
      baseWatchOptions.scheduler = (job) => {
        job.i = instance;
        queuePostRenderEffect(job, instance && instance.suspense);
      };
    } else if (flush !== "sync") {
      isPre = true;
      baseWatchOptions.scheduler = (job, isFirstRun) => {
        if (isFirstRun) {
          job();
        } else {
          queueJob(job);
        }
      };
    }
    baseWatchOptions.augmentJob = (job) => {
      watcherJob = job;
      if (cb) {
        job.flags |= 4;
      }
      if (isPre) {
        job.flags |= 2;
        if (instance) {
          job.id = instance.uid;
          job.i = instance;
        }
      }
    };
    const watchHandle = watch$1(source, cb, baseWatchOptions);
    if (isInSSRComponentSetup) {
      if (ssrCleanup) {
        ssrCleanup.push(watchHandle);
      } else if (runsImmediately) {
        watchHandle();
      }
    }
    return watchHandle;
  }
  function instanceWatch(source, value, options) {
    const publicThis = this.proxy;
    const getter = isString(source) ? source.includes(".") ? createPathGetter(publicThis, source) : () => publicThis[source] : source.bind(publicThis, publicThis);
    let cb;
    if (isFunction(value)) {
      cb = value;
    } else {
      cb = value.handler;
      options = value;
    }
    const reset = setCurrentInstance(this);
    const res = doWatch(getter, cb.bind(publicThis), options);
    reset();
    return res;
  }
  function createPathGetter(ctx, path) {
    const segments = path.split(".");
    return () => {
      let cur = ctx;
      for (let i = 0; i < segments.length && cur; i++) {
        cur = cur[segments[i]];
      }
      return cur;
    };
  }
  const TeleportEndKey = /* @__PURE__ */ Symbol("_vte");
  const isTeleport = (type) => type.__isTeleport;
  const leaveCbKey = /* @__PURE__ */ Symbol("_leaveCb");
  const enterCbKey = /* @__PURE__ */ Symbol("_enterCb");
  function useTransitionState() {
    const state = {
      isMounted: false,
      isLeaving: false,
      isUnmounting: false,
      leavingVNodes: /* @__PURE__ */ new Map()
    };
    onMounted(() => {
      state.isMounted = true;
    });
    onBeforeUnmount(() => {
      state.isUnmounting = true;
    });
    return state;
  }
  const TransitionHookValidator = [Function, Array];
  const BaseTransitionPropsValidators = {
    mode: String,
    appear: Boolean,
    persisted: Boolean,
    // enter
    onBeforeEnter: TransitionHookValidator,
    onEnter: TransitionHookValidator,
    onAfterEnter: TransitionHookValidator,
    onEnterCancelled: TransitionHookValidator,
    // leave
    onBeforeLeave: TransitionHookValidator,
    onLeave: TransitionHookValidator,
    onAfterLeave: TransitionHookValidator,
    onLeaveCancelled: TransitionHookValidator,
    // appear
    onBeforeAppear: TransitionHookValidator,
    onAppear: TransitionHookValidator,
    onAfterAppear: TransitionHookValidator,
    onAppearCancelled: TransitionHookValidator
  };
  const BaseTransitionImpl = {
    name: `BaseTransition`,
    props: BaseTransitionPropsValidators,
    setup(props, { slots }) {
      const instance = getCurrentInstance();
      const state = useTransitionState();
      return () => {
        const children = slots.default && getTransitionRawChildren(slots.default(), true);
        const child = children && children.length ? findNonCommentChild(children) : (
          // Keep explicit default-slot conditionals on the same transition path
          // as regular v-if branches, which render a comment placeholder.
          instance.subTree ? createCommentVNode() : void 0
        );
        if (!child) {
          return;
        }
        const rawProps = /* @__PURE__ */ toRaw(props);
        const { mode } = rawProps;
        if (state.isLeaving) {
          return emptyPlaceholder(child);
        }
        const innerChild = getInnerChild$1(child);
        if (!innerChild) {
          return emptyPlaceholder(child);
        }
        const enterHooks = resolveTransitionHooks(
          innerChild,
          rawProps,
          state,
          instance
        );
        if (innerChild.type !== Comment) {
          setTransitionHooks(innerChild, enterHooks);
        }
        let oldInnerChild = instance.subTree && getInnerChild$1(instance.subTree);
        if (oldInnerChild && oldInnerChild.type !== Comment && !isSameVNodeType(oldInnerChild, innerChild) && getTransitionRoot(instance.subTree)) {
          let leavingHooks = resolveTransitionHooks(
            oldInnerChild,
            rawProps,
            state,
            instance
          );
          setTransitionHooks(oldInnerChild, leavingHooks);
          if (mode === "out-in" && innerChild.type !== Comment) {
            state.isLeaving = true;
            leavingHooks.afterLeave = () => {
              state.isLeaving = false;
              if (!(instance.job.flags & 8)) {
                if (instance.effect.flags & 2) {
                  const job = () => {
                    if (!(instance.job.flags & 8)) {
                      instance.update();
                    }
                  };
                  job.i = instance;
                  queueJob(job);
                } else {
                  instance.update();
                }
              }
              delete leavingHooks.afterLeave;
              oldInnerChild = void 0;
            };
            return emptyPlaceholder(child);
          } else if (mode === "in-out" && innerChild.type !== Comment) {
            leavingHooks.delayLeave = (el, earlyRemove, delayedLeave) => {
              const leavingVNodesCache = getLeavingNodesForType(
                state,
                oldInnerChild
              );
              leavingVNodesCache[String(oldInnerChild.key)] = oldInnerChild;
              el[leaveCbKey] = () => {
                earlyRemove();
                el[leaveCbKey] = void 0;
                delete enterHooks.delayedLeave;
                delete leavingHooks.delayLeave;
                oldInnerChild = void 0;
              };
              enterHooks.delayedLeave = () => {
                delayedLeave();
                delete enterHooks.delayedLeave;
                delete leavingHooks.delayLeave;
                oldInnerChild = void 0;
              };
            };
          } else {
            oldInnerChild = void 0;
          }
        } else if (oldInnerChild) {
          oldInnerChild = void 0;
        }
        return child;
      };
    }
  };
  function findNonCommentChild(children) {
    let child = children[0];
    if (children.length > 1) {
      for (const c of children) {
        if (c.type !== Comment) {
          child = c;
          break;
        }
      }
    }
    return child;
  }
  const BaseTransition = BaseTransitionImpl;
  function getLeavingNodesForType(state, vnode) {
    const { leavingVNodes } = state;
    let leavingVNodesCache = leavingVNodes.get(vnode.type);
    if (!leavingVNodesCache) {
      leavingVNodesCache = /* @__PURE__ */ Object.create(null);
      leavingVNodes.set(vnode.type, leavingVNodesCache);
    }
    return leavingVNodesCache;
  }
  function resolveTransitionHooks(vnode, props, state, instance) {
    const {
      appear,
      mode,
      persisted = false,
      onBeforeEnter,
      onEnter,
      onAfterEnter,
      onEnterCancelled,
      onBeforeLeave,
      onLeave,
      onAfterLeave,
      onLeaveCancelled,
      onBeforeAppear,
      onAppear,
      onAfterAppear,
      onAppearCancelled
    } = props;
    const key = String(vnode.key);
    const leavingVNodesCache = getLeavingNodesForType(state, vnode);
    const callHook2 = (hook, args) => {
      hook && callWithAsyncErrorHandling(
        hook,
        instance,
        9,
        args
      );
    };
    const callAsyncHook = (hook, args) => {
      const done = args[1];
      callHook2(hook, args);
      if (isArray(hook)) {
        if (hook.every((hook2) => hook2.length <= 1)) done();
      } else if (hook.length <= 1) {
        done();
      }
    };
    const hooks = {
      mode,
      persisted,
      beforeEnter(el) {
        let hook = onBeforeEnter;
        if (!state.isMounted) {
          if (appear) {
            hook = onBeforeAppear || onBeforeEnter;
          } else {
            return;
          }
        }
        if (el[leaveCbKey]) {
          el[leaveCbKey](
            true
            /* cancelled */
          );
        }
        const leavingVNode = leavingVNodesCache[key];
        if (leavingVNode && isSameVNodeType(vnode, leavingVNode)) {
          let leavingCb = leavingVNode.el[leaveCbKey];
          if (!leavingCb) {
            const leavingRoot = getTransitionRoot(leavingVNode);
            leavingCb = leavingRoot && leavingRoot.el[leaveCbKey];
          }
          if (leavingCb) {
            leavingCb();
          }
        }
        callHook2(hook, [el]);
      },
      enter(el) {
        if (el[leaveCbKey]) {
          if (hooks.delayedLeave) hooks.delayedLeave();
          return;
        }
        let hook = onEnter;
        let afterHook = onAfterEnter;
        let cancelHook = onEnterCancelled;
        if (!state.isMounted) {
          if (appear) {
            hook = onAppear || onEnter;
            afterHook = onAfterAppear || onAfterEnter;
            cancelHook = onAppearCancelled || onEnterCancelled;
          } else {
            return;
          }
        }
        let called = false;
        el[enterCbKey] = (cancelled) => {
          if (called) return;
          called = true;
          if (cancelled) {
            callHook2(cancelHook, [el]);
          } else {
            callHook2(afterHook, [el]);
          }
          if (hooks.delayedLeave) {
            hooks.delayedLeave();
          }
          el[enterCbKey] = void 0;
        };
        const done = el[enterCbKey].bind(null, false);
        if (hook) {
          callAsyncHook(hook, [el, done]);
        } else {
          done();
        }
      },
      leave(el, remove2) {
        const key2 = String(vnode.key);
        if (el[enterCbKey]) {
          el[enterCbKey](
            true
            /* cancelled */
          );
        }
        if (state.isUnmounting) {
          return remove2();
        }
        callHook2(onBeforeLeave, [el]);
        let called = false;
        el[leaveCbKey] = (cancelled) => {
          if (called) return;
          called = true;
          remove2();
          if (cancelled) {
            callHook2(onLeaveCancelled, [el]);
          } else {
            callHook2(onAfterLeave, [el]);
          }
          el[leaveCbKey] = void 0;
          if (leavingVNodesCache[key2] === vnode) {
            delete leavingVNodesCache[key2];
          }
        };
        const done = el[leaveCbKey].bind(null, false);
        leavingVNodesCache[key2] = vnode;
        if (onLeave) {
          callAsyncHook(onLeave, [el, done]);
        } else {
          done();
        }
      },
      clone(vnode2) {
        const cloned = resolveTransitionHooks(vnode2, props, state, instance);
        cloned.afterLeave = () => {
          if (hooks.afterLeave) hooks.afterLeave();
        };
        cloned.delayLeave = (el, earlyRemove, delayedLeave) => {
          if (hooks.delayLeave) {
            hooks.delayLeave(el, earlyRemove, delayedLeave);
          } else {
            delayedLeave();
          }
        };
        cloned.delayedLeave = () => {
          if (hooks.delayedLeave) hooks.delayedLeave();
        };
        return cloned;
      }
    };
    return hooks;
  }
  function emptyPlaceholder(vnode) {
    if (isKeepAlive(vnode)) {
      vnode = cloneVNode(vnode);
      vnode.children = null;
      return vnode;
    }
  }
  function getInnerChild$1(vnode) {
    if (!isKeepAlive(vnode)) {
      if (isTeleport(vnode.type) && vnode.children) {
        return findNonCommentChild(vnode.children);
      }
      return vnode;
    }
    if (vnode.component) {
      return vnode.component.subTree;
    }
    const { shapeFlag, children } = vnode;
    if (children) {
      if (shapeFlag & 16) {
        return children[0];
      }
      if (shapeFlag & 32 && isFunction(children.default)) {
        return children.default();
      }
    }
  }
  function setTransitionHooks(vnode, hooks) {
    if (vnode.shapeFlag & 6 && vnode.component) {
      vnode.transition = hooks;
      const subTree = vnode.component.subTree;
      setTransitionHooks(
        isTeleport(subTree.type) ? getInnerChild$1(subTree) || subTree : subTree,
        hooks
      );
    } else if (vnode.shapeFlag & 128) {
      const suspense = vnode.suspense;
      if (suspense) {
        const branch = suspense.isHydrating ? suspense.pendingBranch : suspense.activeBranch;
        if (branch) {
          setTransitionHooks(branch, hooks.clone(branch));
        }
      } else {
        vnode.ssContent.transition = hooks.clone(vnode.ssContent);
        vnode.ssFallback.transition = hooks.clone(vnode.ssFallback);
      }
    } else {
      vnode.transition = hooks;
      if (vnode.type === Fragment && isArray(vnode.children)) {
        const child = filterSingleRoot(vnode.children, false);
        if (child) {
          setTransitionHooks(child, hooks);
        }
      }
    }
  }
  function getTransitionRawChildren(children, keepComment = false, parentKey) {
    let ret = [];
    let keyedFragmentCount = 0;
    for (let i = 0; i < children.length; i++) {
      let child = children[i];
      const key = parentKey == null ? child.key : String(parentKey) + String(child.key != null ? child.key : i);
      if (child.type === Fragment) {
        if (child.patchFlag & 128) keyedFragmentCount++;
        ret = ret.concat(
          getTransitionRawChildren(child.children, keepComment, key)
        );
      } else if (keepComment || child.type !== Comment) {
        ret.push(key != null ? cloneVNode(child, { key }) : child);
      }
    }
    if (keyedFragmentCount > 1) {
      for (let i = 0; i < ret.length; i++) {
        ret[i].patchFlag = -2;
      }
    }
    return ret;
  }
  function getTransitionRoot(vnode) {
    if (vnode.component) {
      return getTransitionRoot(vnode.component.subTree);
    }
    if (vnode.type === Fragment) {
      const child = isArray(vnode.children) && filterSingleRoot(vnode.children, false);
      return child ? getTransitionRoot(child) : void 0;
    }
    if (vnode.type !== Comment) {
      return vnode;
    }
  }
  function markAsyncBoundary(instance) {
    instance.ids = [instance.ids[0] + instance.ids[2]++ + "-", 0, 0];
  }
  function isTemplateRefKey(refs, key) {
    let desc;
    return !!((desc = Object.getOwnPropertyDescriptor(refs, key)) && !desc.configurable);
  }
  const pendingSetRefMap = /* @__PURE__ */ new WeakMap();
  function setRef(rawRef, oldRawRef, parentSuspense, vnode, isUnmount = false) {
    if (isArray(rawRef)) {
      rawRef.forEach(
        (r, i) => setRef(
          r,
          oldRawRef && (isArray(oldRawRef) ? oldRawRef[i] : oldRawRef),
          parentSuspense,
          vnode,
          isUnmount
        )
      );
      return;
    }
    if (isAsyncWrapper(vnode) && !isUnmount) {
      if (vnode.shapeFlag & 512 && vnode.type.__asyncResolved && vnode.component.subTree.component) {
        setRef(rawRef, oldRawRef, parentSuspense, vnode.component.subTree);
      }
      return;
    }
    const refValue = vnode.shapeFlag & 4 ? getComponentPublicInstance(vnode.component) : vnode.el;
    const value = isUnmount ? null : refValue;
    const { i: owner, r: ref3 } = rawRef;
    const oldRef = oldRawRef && oldRawRef.r;
    const refs = owner.refs === EMPTY_OBJ ? owner.refs = {} : owner.refs;
    const setupState = owner.setupState;
    const rawSetupState = /* @__PURE__ */ toRaw(setupState);
    const canSetSetupRef = setupState === EMPTY_OBJ ? NO : (key) => {
      if (isTemplateRefKey(refs, key)) {
        return false;
      }
      return hasOwn(rawSetupState, key);
    };
    const canSetRef = (ref22, key) => {
      if (key && isTemplateRefKey(refs, key)) {
        return false;
      }
      return true;
    };
    if (oldRef != null && oldRef !== ref3) {
      invalidatePendingSetRef(oldRawRef);
      if (isString(oldRef)) {
        refs[oldRef] = null;
        if (canSetSetupRef(oldRef)) {
          setupState[oldRef] = null;
        }
      } else if (/* @__PURE__ */ isRef(oldRef)) {
        const oldRawRefAtom = oldRawRef;
        if (canSetRef(oldRef, oldRawRefAtom.k)) {
          oldRef.value = null;
        }
        if (oldRawRefAtom.k) refs[oldRawRefAtom.k] = null;
      }
    }
    if (isFunction(ref3)) {
      callWithErrorHandling(ref3, owner, 12, [value, refs]);
    } else {
      const _isString = isString(ref3);
      const _isRef = /* @__PURE__ */ isRef(ref3);
      if (_isString || _isRef) {
        const doSet = () => {
          if (rawRef.f) {
            const existing = _isString ? canSetSetupRef(ref3) ? setupState[ref3] : refs[ref3] : canSetRef() || !rawRef.k ? ref3.value : refs[rawRef.k];
            if (isUnmount) {
              isArray(existing) && remove(existing, refValue);
            } else {
              if (!isArray(existing)) {
                if (_isString) {
                  refs[ref3] = [refValue];
                  if (canSetSetupRef(ref3)) {
                    setupState[ref3] = refs[ref3];
                  }
                } else {
                  const newVal = [refValue];
                  if (canSetRef(ref3, rawRef.k)) {
                    ref3.value = newVal;
                  }
                  if (rawRef.k) refs[rawRef.k] = newVal;
                }
              } else if (!existing.includes(refValue)) {
                existing.push(refValue);
              }
            }
          } else if (_isString) {
            refs[ref3] = value;
            if (canSetSetupRef(ref3)) {
              setupState[ref3] = value;
            }
          } else if (_isRef) {
            if (canSetRef(ref3, rawRef.k)) {
              ref3.value = value;
            }
            if (rawRef.k) refs[rawRef.k] = value;
          } else ;
        };
        if (value) {
          const job = () => {
            doSet();
            pendingSetRefMap.delete(rawRef);
          };
          job.id = -1;
          pendingSetRefMap.set(rawRef, job);
          queuePostRenderEffect(job, parentSuspense);
        } else {
          invalidatePendingSetRef(rawRef);
          doSet();
        }
      }
    }
  }
  function invalidatePendingSetRef(rawRef) {
    const pendingSetRef = pendingSetRefMap.get(rawRef);
    if (pendingSetRef) {
      pendingSetRef.flags |= 8;
      pendingSetRefMap.delete(rawRef);
    }
  }
  getGlobalThis().requestIdleCallback || ((cb) => setTimeout(cb, 1));
  getGlobalThis().cancelIdleCallback || ((id) => clearTimeout(id));
  const isAsyncWrapper = (i) => !!i.type.__asyncLoader;
  const isKeepAlive = (vnode) => vnode.type.__isKeepAlive;
  function onActivated(hook, target) {
    registerKeepAliveHook(hook, "a", target);
  }
  function onDeactivated(hook, target) {
    registerKeepAliveHook(hook, "da", target);
  }
  function registerKeepAliveHook(hook, type, target = currentInstance) {
    const wrappedHook = hook.__wdc || (hook.__wdc = () => {
      let current = target;
      while (current) {
        if (current.isDeactivated) {
          return;
        }
        current = current.parent;
      }
      return hook();
    });
    injectHook(type, wrappedHook, target);
    if (target) {
      let current = target.parent;
      while (current && current.parent) {
        if (isKeepAlive(current.parent.vnode)) {
          injectToKeepAliveRoot(wrappedHook, type, target, current);
        }
        current = current.parent;
      }
    }
  }
  function injectToKeepAliveRoot(hook, type, target, keepAliveRoot) {
    const injected = injectHook(
      type,
      hook,
      keepAliveRoot,
      true
      /* prepend */
    );
    const removal = injectHook(
      "um",
      () => remove(keepAliveRoot[type], injected),
      target
    );
    removal.flags = 16;
  }
  function injectHook(type, hook, target = currentInstance, prepend = false) {
    if (target) {
      const hooks = target[type] || (target[type] = []);
      const wrappedHook = hook.__weh || (hook.__weh = (...args) => {
        pauseTracking();
        const reset = setCurrentInstance(target);
        const res = callWithAsyncErrorHandling(hook, target, type, args);
        reset();
        resetTracking();
        return res;
      });
      if (prepend) {
        hooks.unshift(wrappedHook);
      } else {
        hooks.push(wrappedHook);
      }
      return wrappedHook;
    }
  }
  const createHook = (lifecycle) => (hook, target = currentInstance) => {
    if (!isInSSRComponentSetup || lifecycle === "sp") {
      injectHook(lifecycle, (...args) => hook(...args), target);
    }
  };
  const onBeforeMount = createHook("bm");
  const onMounted = createHook("m");
  const onBeforeUpdate = createHook(
    "bu"
  );
  const onUpdated = createHook("u");
  const onBeforeUnmount = createHook(
    "bum"
  );
  const onUnmounted = createHook("um");
  const onServerPrefetch = createHook(
    "sp"
  );
  const onRenderTriggered = createHook("rtg");
  const onRenderTracked = createHook("rtc");
  function onErrorCaptured(hook, target = currentInstance) {
    injectHook("ec", hook, target);
  }
  const NULL_DYNAMIC_COMPONENT = /* @__PURE__ */ Symbol.for("v-ndc");
  function renderList(source, renderItem, cache, index) {
    let ret;
    const cached = cache;
    const sourceIsArray = isArray(source);
    if (sourceIsArray || isString(source)) {
      const sourceIsReactiveArray = sourceIsArray && /* @__PURE__ */ isReactive(source);
      let needsWrap = false;
      let isReadonlySource = false;
      if (sourceIsReactiveArray) {
        needsWrap = !/* @__PURE__ */ isShallow(source);
        isReadonlySource = /* @__PURE__ */ isReadonly(source);
        source = shallowReadArray(source);
      }
      ret = new Array(source.length);
      for (let i = 0, l = source.length; i < l; i++) {
        ret[i] = renderItem(
          needsWrap ? isReadonlySource ? toReadonly(toReactive(source[i])) : toReactive(source[i]) : source[i],
          i,
          void 0,
          cached
        );
      }
    } else if (typeof source === "number") {
      if (!Number.isInteger(source) || source < 0) {
        ret = [];
      } else {
        ret = new Array(source);
        for (let i = 0; i < source; i++) {
          ret[i] = renderItem(i + 1, i, void 0, cached);
        }
      }
    } else if (isObject(source)) {
      if (source[Symbol.iterator]) {
        ret = Array.from(
          source,
          (item, i) => renderItem(item, i, void 0, cached)
        );
      } else {
        const keys = Object.keys(source);
        ret = new Array(keys.length);
        for (let i = 0, l = keys.length; i < l; i++) {
          const key = keys[i];
          ret[i] = renderItem(source[key], key, i, cached);
        }
      }
    } else {
      ret = [];
    }
    return ret;
  }
  const getPublicInstance = (i) => {
    if (!i) return null;
    if (isStatefulComponent(i)) return getComponentPublicInstance(i);
    return getPublicInstance(i.parent);
  };
  const publicPropertiesMap = (
    // Move PURE marker to new line to workaround compiler discarding it
    // due to type annotation
    /* @__PURE__ */ extend(/* @__PURE__ */ Object.create(null), {
      $: (i) => i,
      $el: (i) => i.vnode.el,
      $data: (i) => i.data,
      $props: (i) => i.props,
      $attrs: (i) => i.attrs,
      $slots: (i) => i.slots,
      $refs: (i) => i.refs,
      $parent: (i) => getPublicInstance(i.parent),
      $root: (i) => getPublicInstance(i.root),
      $host: (i) => i.ce,
      $emit: (i) => i.emit,
      $options: (i) => resolveMergedOptions(i),
      $forceUpdate: (i) => i.f || (i.f = () => {
        queueJob(i.update);
      }),
      $nextTick: (i) => i.n || (i.n = nextTick.bind(i.proxy)),
      $watch: (i) => instanceWatch.bind(i)
    })
  );
  const hasSetupBinding = (state, key) => state !== EMPTY_OBJ && !state.__isScriptSetup && hasOwn(state, key);
  const PublicInstanceProxyHandlers = {
    get({ _: instance }, key) {
      if (key === "__v_skip") {
        return true;
      }
      const { ctx, setupState, data, props, accessCache, type, appContext } = instance;
      if (key[0] !== "$") {
        const n = accessCache[key];
        if (n !== void 0) {
          switch (n) {
            case 1:
              return setupState[key];
            case 2:
              return data[key];
            case 4:
              return ctx[key];
            case 3:
              return props[key];
          }
        } else if (hasSetupBinding(setupState, key)) {
          accessCache[key] = 1;
          return setupState[key];
        } else if (data !== EMPTY_OBJ && hasOwn(data, key)) {
          accessCache[key] = 2;
          return data[key];
        } else if (hasOwn(props, key)) {
          accessCache[key] = 3;
          return props[key];
        } else if (ctx !== EMPTY_OBJ && hasOwn(ctx, key)) {
          accessCache[key] = 4;
          return ctx[key];
        } else if (shouldCacheAccess) {
          accessCache[key] = 0;
        }
      }
      const publicGetter = publicPropertiesMap[key];
      let cssModule, globalProperties;
      if (publicGetter) {
        if (key === "$attrs") {
          track(instance.attrs, "get", "");
        }
        return publicGetter(instance);
      } else if (
        // css module (injected by vue-loader)
        (cssModule = type.__cssModules) && (cssModule = cssModule[key])
      ) {
        return cssModule;
      } else if (ctx !== EMPTY_OBJ && hasOwn(ctx, key)) {
        accessCache[key] = 4;
        return ctx[key];
      } else if (
        // global properties
        globalProperties = appContext.config.globalProperties, hasOwn(globalProperties, key)
      ) {
        {
          return globalProperties[key];
        }
      } else ;
    },
    set({ _: instance }, key, value) {
      const { data, setupState, ctx } = instance;
      if (hasSetupBinding(setupState, key)) {
        setupState[key] = value;
        return true;
      } else if (data !== EMPTY_OBJ && hasOwn(data, key)) {
        data[key] = value;
        return true;
      } else if (hasOwn(instance.props, key)) {
        return false;
      }
      if (key[0] === "$" && key.slice(1) in instance) {
        return false;
      } else {
        {
          ctx[key] = value;
        }
      }
      return true;
    },
    has({
      _: { data, setupState, accessCache, ctx, appContext, props, type }
    }, key) {
      let cssModules;
      return !!(accessCache[key] || data !== EMPTY_OBJ && key[0] !== "$" && hasOwn(data, key) || hasSetupBinding(setupState, key) || hasOwn(props, key) || hasOwn(ctx, key) || hasOwn(publicPropertiesMap, key) || hasOwn(appContext.config.globalProperties, key) || (cssModules = type.__cssModules) && cssModules[key]);
    },
    defineProperty(target, key, descriptor) {
      if (descriptor.get != null) {
        target._.accessCache[key] = 0;
      } else if (hasOwn(descriptor, "value")) {
        this.set(target, key, descriptor.value, null);
      }
      return Reflect.defineProperty(target, key, descriptor);
    }
  };
  function normalizePropsOrEmits(props) {
    return isArray(props) ? props.reduce(
      (normalized, p2) => (normalized[p2] = null, normalized),
      {}
    ) : props;
  }
  let shouldCacheAccess = true;
  function applyOptions(instance) {
    const options = resolveMergedOptions(instance);
    const publicThis = instance.proxy;
    const ctx = instance.ctx;
    shouldCacheAccess = false;
    if (options.beforeCreate) {
      callHook$1(options.beforeCreate, instance, "bc");
    }
    const {
      // state
      data: dataOptions,
      computed: computedOptions,
      methods,
      watch: watchOptions,
      provide: provideOptions,
      inject: injectOptions,
      // lifecycle
      created,
      beforeMount,
      mounted,
      beforeUpdate,
      updated,
      activated,
      deactivated,
      beforeDestroy,
      beforeUnmount,
      destroyed,
      unmounted,
      render,
      renderTracked,
      renderTriggered,
      errorCaptured,
      serverPrefetch,
      // public API
      expose,
      inheritAttrs,
      // assets
      components,
      directives,
      filters
    } = options;
    const checkDuplicateProperties = null;
    if (injectOptions) {
      resolveInjections(injectOptions, ctx, checkDuplicateProperties);
    }
    if (methods) {
      for (const key in methods) {
        const methodHandler = methods[key];
        if (isFunction(methodHandler)) {
          {
            ctx[key] = methodHandler.bind(publicThis);
          }
        }
      }
    }
    if (dataOptions) {
      const data = dataOptions.call(publicThis, publicThis);
      if (!isObject(data)) ;
      else {
        instance.data = /* @__PURE__ */ reactive(data);
      }
    }
    shouldCacheAccess = true;
    if (computedOptions) {
      for (const key in computedOptions) {
        const opt = computedOptions[key];
        const get = isFunction(opt) ? opt.bind(publicThis, publicThis) : isFunction(opt.get) ? opt.get.bind(publicThis, publicThis) : NOOP;
        const set = !isFunction(opt) && isFunction(opt.set) ? opt.set.bind(publicThis) : NOOP;
        const c = computed({
          get,
          set
        });
        Object.defineProperty(ctx, key, {
          enumerable: true,
          configurable: true,
          get: () => c.value,
          set: (v) => c.value = v
        });
      }
    }
    if (watchOptions) {
      for (const key in watchOptions) {
        createWatcher(watchOptions[key], ctx, publicThis, key);
      }
    }
    if (provideOptions) {
      const provides = isFunction(provideOptions) ? provideOptions.call(publicThis) : provideOptions;
      Reflect.ownKeys(provides).forEach((key) => {
        provide(key, provides[key]);
      });
    }
    if (created) {
      callHook$1(created, instance, "c");
    }
    function registerLifecycleHook(register, hook) {
      if (isArray(hook)) {
        hook.forEach((_hook) => register(_hook.bind(publicThis)));
      } else if (hook) {
        register(hook.bind(publicThis));
      }
    }
    registerLifecycleHook(onBeforeMount, beforeMount);
    registerLifecycleHook(onMounted, mounted);
    registerLifecycleHook(onBeforeUpdate, beforeUpdate);
    registerLifecycleHook(onUpdated, updated);
    registerLifecycleHook(onActivated, activated);
    registerLifecycleHook(onDeactivated, deactivated);
    registerLifecycleHook(onErrorCaptured, errorCaptured);
    registerLifecycleHook(onRenderTracked, renderTracked);
    registerLifecycleHook(onRenderTriggered, renderTriggered);
    registerLifecycleHook(onBeforeUnmount, beforeUnmount);
    registerLifecycleHook(onUnmounted, unmounted);
    registerLifecycleHook(onServerPrefetch, serverPrefetch);
    if (isArray(expose)) {
      if (expose.length) {
        const exposed = instance.exposed || (instance.exposed = {});
        expose.forEach((key) => {
          Object.defineProperty(exposed, key, {
            get: () => publicThis[key],
            set: (val) => publicThis[key] = val,
            enumerable: true
          });
        });
      } else if (!instance.exposed) {
        instance.exposed = {};
      }
    }
    if (render && instance.render === NOOP) {
      instance.render = render;
    }
    if (inheritAttrs != null) {
      instance.inheritAttrs = inheritAttrs;
    }
    if (components) instance.components = components;
    if (directives) instance.directives = directives;
    if (serverPrefetch) {
      markAsyncBoundary(instance);
    }
  }
  function resolveInjections(injectOptions, ctx, checkDuplicateProperties = NOOP) {
    if (isArray(injectOptions)) {
      injectOptions = normalizeInject(injectOptions);
    }
    for (const key in injectOptions) {
      const opt = injectOptions[key];
      let injected;
      if (isObject(opt)) {
        if ("default" in opt) {
          injected = inject(
            opt.from || key,
            opt.default,
            true
          );
        } else {
          injected = inject(opt.from || key);
        }
      } else {
        injected = inject(opt);
      }
      if (/* @__PURE__ */ isRef(injected)) {
        Object.defineProperty(ctx, key, {
          enumerable: true,
          configurable: true,
          get: () => injected.value,
          set: (v) => injected.value = v
        });
      } else {
        ctx[key] = injected;
      }
    }
  }
  function callHook$1(hook, instance, type) {
    callWithAsyncErrorHandling(
      isArray(hook) ? hook.map((h2) => h2.bind(instance.proxy)) : hook.bind(instance.proxy),
      instance,
      type
    );
  }
  function createWatcher(raw, ctx, publicThis, key) {
    let getter = key.includes(".") ? createPathGetter(publicThis, key) : () => publicThis[key];
    if (isString(raw)) {
      const handler = ctx[raw];
      if (isFunction(handler)) {
        {
          watch(getter, handler);
        }
      }
    } else if (isFunction(raw)) {
      {
        watch(getter, raw.bind(publicThis));
      }
    } else if (isObject(raw)) {
      if (isArray(raw)) {
        raw.forEach((r) => createWatcher(r, ctx, publicThis, key));
      } else {
        const handler = isFunction(raw.handler) ? raw.handler.bind(publicThis) : ctx[raw.handler];
        if (isFunction(handler)) {
          watch(getter, handler, raw);
        }
      }
    } else ;
  }
  function resolveMergedOptions(instance) {
    const base = instance.type;
    const { mixins, extends: extendsOptions } = base;
    const {
      mixins: globalMixins,
      optionsCache: cache,
      config: { optionMergeStrategies }
    } = instance.appContext;
    const cached = cache.get(base);
    let resolved;
    if (cached) {
      resolved = cached;
    } else if (!globalMixins.length && !mixins && !extendsOptions) {
      resolved = base;
    } else {
      resolved = {};
      if (globalMixins.length) {
        globalMixins.forEach(
          (m) => mergeOptions(resolved, m, optionMergeStrategies, true)
        );
      }
      mergeOptions(resolved, base, optionMergeStrategies);
    }
    if (isObject(base)) {
      cache.set(base, resolved);
    }
    return resolved;
  }
  function mergeOptions(to, from, strats, asMixin = false) {
    const { mixins, extends: extendsOptions } = from;
    if (extendsOptions) {
      mergeOptions(to, extendsOptions, strats, true);
    }
    if (mixins) {
      mixins.forEach(
        (m) => mergeOptions(to, m, strats, true)
      );
    }
    for (const key in from) {
      if (asMixin && key === "expose") ;
      else {
        const strat = internalOptionMergeStrats[key] || strats && strats[key];
        to[key] = strat ? strat(to[key], from[key]) : from[key];
      }
    }
    return to;
  }
  const internalOptionMergeStrats = {
    data: mergeDataFn,
    props: mergeEmitsOrPropsOptions,
    emits: mergeEmitsOrPropsOptions,
    // objects
    methods: mergeObjectOptions,
    computed: mergeObjectOptions,
    // lifecycle
    beforeCreate: mergeAsArray,
    created: mergeAsArray,
    beforeMount: mergeAsArray,
    mounted: mergeAsArray,
    beforeUpdate: mergeAsArray,
    updated: mergeAsArray,
    beforeDestroy: mergeAsArray,
    beforeUnmount: mergeAsArray,
    destroyed: mergeAsArray,
    unmounted: mergeAsArray,
    activated: mergeAsArray,
    deactivated: mergeAsArray,
    errorCaptured: mergeAsArray,
    serverPrefetch: mergeAsArray,
    // assets
    components: mergeObjectOptions,
    directives: mergeObjectOptions,
    // watch
    watch: mergeWatchOptions,
    // provide / inject
    provide: mergeDataFn,
    inject: mergeInject
  };
  function mergeDataFn(to, from) {
    if (!from) {
      return to;
    }
    if (!to) {
      return from;
    }
    return function mergedDataFn() {
      return extend(
        isFunction(to) ? to.call(this, this) : to,
        isFunction(from) ? from.call(this, this) : from
      );
    };
  }
  function mergeInject(to, from) {
    return mergeObjectOptions(normalizeInject(to), normalizeInject(from));
  }
  function normalizeInject(raw) {
    if (isArray(raw)) {
      const res = {};
      for (let i = 0; i < raw.length; i++) {
        res[raw[i]] = raw[i];
      }
      return res;
    }
    return raw;
  }
  function mergeAsArray(to, from) {
    return to ? [...new Set([].concat(to, from))] : from;
  }
  function mergeObjectOptions(to, from) {
    return to ? extend(/* @__PURE__ */ Object.create(null), to, from) : from;
  }
  function mergeEmitsOrPropsOptions(to, from) {
    if (to) {
      if (isArray(to) && isArray(from)) {
        return [.../* @__PURE__ */ new Set([...to, ...from])];
      }
      return extend(
        /* @__PURE__ */ Object.create(null),
        normalizePropsOrEmits(to),
        normalizePropsOrEmits(from != null ? from : {})
      );
    } else {
      return from;
    }
  }
  function mergeWatchOptions(to, from) {
    if (!to) return from;
    if (!from) return to;
    const merged = extend(/* @__PURE__ */ Object.create(null), to);
    for (const key in from) {
      merged[key] = mergeAsArray(to[key], from[key]);
    }
    return merged;
  }
  function createAppContext() {
    return {
      app: null,
      config: {
        isNativeTag: NO,
        performance: false,
        globalProperties: {},
        optionMergeStrategies: {},
        errorHandler: void 0,
        warnHandler: void 0,
        compilerOptions: {}
      },
      mixins: [],
      components: {},
      directives: {},
      provides: /* @__PURE__ */ Object.create(null),
      optionsCache: /* @__PURE__ */ new WeakMap(),
      propsCache: /* @__PURE__ */ new WeakMap(),
      emitsCache: /* @__PURE__ */ new WeakMap()
    };
  }
  let uid$1 = 0;
  function createAppAPI(render, hydrate) {
    return function createApp2(rootComponent, rootProps = null) {
      if (!isFunction(rootComponent)) {
        rootComponent = extend({}, rootComponent);
      }
      if (rootProps != null && !isObject(rootProps)) {
        rootProps = null;
      }
      const context = createAppContext();
      const installedPlugins = /* @__PURE__ */ new WeakSet();
      const pluginCleanupFns = [];
      let isMounted = false;
      const app = context.app = {
        _uid: uid$1++,
        _component: rootComponent,
        _props: rootProps,
        _container: null,
        _context: context,
        _instance: null,
        version: version$1,
        get config() {
          return context.config;
        },
        set config(v) {
        },
        use(plugin, ...options) {
          if (installedPlugins.has(plugin)) ;
          else if (plugin && isFunction(plugin.install)) {
            installedPlugins.add(plugin);
            plugin.install(app, ...options);
          } else if (isFunction(plugin)) {
            installedPlugins.add(plugin);
            plugin(app, ...options);
          } else ;
          return app;
        },
        mixin(mixin) {
          {
            if (!context.mixins.includes(mixin)) {
              context.mixins.push(mixin);
            }
          }
          return app;
        },
        component(name, component) {
          if (!component) {
            return context.components[name];
          }
          context.components[name] = component;
          return app;
        },
        directive(name, directive) {
          if (!directive) {
            return context.directives[name];
          }
          context.directives[name] = directive;
          return app;
        },
        mount(rootContainer, isHydrate, namespace) {
          if (!isMounted) {
            const vnode = app._ceVNode || createVNode(rootComponent, rootProps);
            vnode.appContext = context;
            if (namespace === true) {
              namespace = "svg";
            } else if (namespace === false) {
              namespace = void 0;
            }
            {
              render(vnode, rootContainer, namespace);
            }
            isMounted = true;
            app._container = rootContainer;
            rootContainer.__vue_app__ = app;
            return getComponentPublicInstance(vnode.component);
          }
        },
        onUnmount(cleanupFn) {
          pluginCleanupFns.push(cleanupFn);
        },
        unmount() {
          if (isMounted) {
            callWithAsyncErrorHandling(
              pluginCleanupFns,
              app._instance,
              16
            );
            render(null, app._container);
            delete app._container.__vue_app__;
          }
        },
        provide(key, value) {
          context.provides[key] = value;
          return app;
        },
        runWithContext(fn) {
          const lastApp = currentApp;
          currentApp = app;
          try {
            return fn();
          } finally {
            currentApp = lastApp;
          }
        }
      };
      return app;
    };
  }
  let currentApp = null;
  const getModelModifiers = (props, modelName) => {
    return modelName === "modelValue" || modelName === "model-value" ? props.modelModifiers : props[`${modelName}Modifiers`] || props[`${camelize(modelName)}Modifiers`] || props[`${hyphenate(modelName)}Modifiers`];
  };
  function emit(instance, event, ...rawArgs) {
    if (instance.isUnmounted) return;
    const props = instance.vnode.props || EMPTY_OBJ;
    let args = rawArgs;
    const isModelListener2 = event.startsWith("update:");
    const modifiers = isModelListener2 && getModelModifiers(props, event.slice(7));
    if (modifiers) {
      if (modifiers.trim) {
        args = rawArgs.map((a) => isString(a) ? a.trim() : a);
      }
      if (modifiers.number) {
        args = args.map(looseToNumber);
      }
    }
    let handlerName;
    let handler = props[handlerName = toHandlerKey(event)] || // also try camelCase event handler (#2249)
    props[handlerName = toHandlerKey(camelize(event))];
    if (!handler && isModelListener2) {
      handler = props[handlerName = toHandlerKey(hyphenate(event))];
    }
    if (handler) {
      callWithAsyncErrorHandling(
        handler,
        instance,
        6,
        args
      );
    }
    const onceHandler = props[handlerName + `Once`];
    if (onceHandler) {
      if (!instance.emitted) {
        instance.emitted = {};
      } else if (instance.emitted[handlerName]) {
        return;
      }
      instance.emitted[handlerName] = true;
      callWithAsyncErrorHandling(
        onceHandler,
        instance,
        6,
        args
      );
    }
  }
  const mixinEmitsCache = /* @__PURE__ */ new WeakMap();
  function normalizeEmitsOptions(comp, appContext, asMixin = false) {
    const cache = asMixin ? mixinEmitsCache : appContext.emitsCache;
    const cached = cache.get(comp);
    if (cached !== void 0) {
      return cached;
    }
    const raw = comp.emits;
    let normalized = {};
    let hasExtends = false;
    if (!isFunction(comp)) {
      const extendEmits = (raw2) => {
        const normalizedFromExtend = normalizeEmitsOptions(raw2, appContext, true);
        if (normalizedFromExtend) {
          hasExtends = true;
          extend(normalized, normalizedFromExtend);
        }
      };
      if (!asMixin && appContext.mixins.length) {
        appContext.mixins.forEach(extendEmits);
      }
      if (comp.extends) {
        extendEmits(comp.extends);
      }
      if (comp.mixins) {
        comp.mixins.forEach(extendEmits);
      }
    }
    if (!raw && !hasExtends) {
      if (isObject(comp)) {
        cache.set(comp, null);
      }
      return null;
    }
    if (isArray(raw)) {
      raw.forEach((key) => normalized[key] = null);
    } else {
      extend(normalized, raw);
    }
    if (isObject(comp)) {
      cache.set(comp, normalized);
    }
    return normalized;
  }
  function isEmitListener(options, key) {
    if (!options || !isOn(key)) {
      return false;
    }
    key = key.slice(2);
    key = key === "Once" ? key : key.replace(/Once$/, "");
    return hasOwn(options, key[0].toLowerCase() + key.slice(1)) || hasOwn(options, hyphenate(key)) || hasOwn(options, key);
  }
  function markAttrsAccessed() {
  }
  function renderComponentRoot(instance) {
    const {
      type: Component,
      vnode,
      proxy,
      withProxy,
      propsOptions: [propsOptions],
      slots,
      attrs,
      emit: emit2,
      render,
      renderCache,
      props,
      data,
      setupState,
      ctx,
      inheritAttrs
    } = instance;
    const prev = setCurrentRenderingInstance(instance);
    let result;
    let fallthroughAttrs;
    try {
      if (vnode.shapeFlag & 4) {
        const proxyToUse = withProxy || proxy;
        const thisProxy = false ? new Proxy(proxyToUse, {
          get(target, key, receiver) {
            warn$1(
              `Property '${String(
                key
              )}' was accessed via 'this'. Avoid using 'this' in templates.`
            );
            return Reflect.get(target, key, receiver);
          }
        }) : proxyToUse;
        result = normalizeVNode(
          render.call(
            thisProxy,
            proxyToUse,
            renderCache,
            false ? /* @__PURE__ */ shallowReadonly(props) : props,
            setupState,
            data,
            ctx
          )
        );
        fallthroughAttrs = attrs;
      } else {
        const render2 = Component;
        if (false) ;
        result = normalizeVNode(
          render2.length > 1 ? render2(
            false ? /* @__PURE__ */ shallowReadonly(props) : props,
            false ? {
              get attrs() {
                markAttrsAccessed();
                return /* @__PURE__ */ shallowReadonly(attrs);
              },
              slots,
              emit: emit2
            } : { attrs, slots, emit: emit2 }
          ) : render2(
            false ? /* @__PURE__ */ shallowReadonly(props) : props,
            null
          )
        );
        fallthroughAttrs = Component.props ? attrs : getFunctionalFallthrough(attrs);
      }
    } catch (err) {
      blockStack.length = 0;
      handleError(err, instance, 1);
      result = createVNode(Comment);
    }
    let root = result;
    if (fallthroughAttrs && inheritAttrs !== false) {
      const keys = Object.keys(fallthroughAttrs);
      const { shapeFlag } = root;
      if (keys.length) {
        if (shapeFlag & (1 | 6)) {
          if (propsOptions && keys.some(isModelListener)) {
            fallthroughAttrs = filterModelListeners(
              fallthroughAttrs,
              propsOptions
            );
          }
          root = cloneVNode(root, fallthroughAttrs, false, true);
        }
      }
    }
    if (vnode.dirs) {
      root = cloneVNode(root, null, false, true);
      root.dirs = root.dirs ? root.dirs.concat(vnode.dirs) : vnode.dirs;
    }
    if (vnode.transition) {
      const child = isTeleport(root.type) ? getInnerChild$1(root) || root : root;
      setTransitionHooks(child, vnode.transition);
    }
    {
      result = root;
    }
    setCurrentRenderingInstance(prev);
    return result;
  }
  function filterSingleRoot(children, recurse = true) {
    let singleRoot;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (isVNode(child)) {
        if (child.type !== Comment || child.children === "v-if") {
          if (singleRoot) {
            return;
          } else {
            singleRoot = child;
          }
        }
      } else {
        return;
      }
    }
    return singleRoot;
  }
  const getFunctionalFallthrough = (attrs) => {
    let res;
    for (const key in attrs) {
      if (key === "class" || key === "style" || isOn(key)) {
        (res || (res = {}))[key] = attrs[key];
      }
    }
    return res;
  };
  const filterModelListeners = (attrs, props) => {
    const res = {};
    for (const key in attrs) {
      if (!isModelListener(key) || !(key.slice(9) in props)) {
        res[key] = attrs[key];
      }
    }
    return res;
  };
  function shouldUpdateComponent(prevVNode, nextVNode, optimized) {
    const { props: prevProps, children: prevChildren, component } = prevVNode;
    const { props: nextProps, children: nextChildren, patchFlag } = nextVNode;
    const emits = component.emitsOptions;
    if (nextVNode.dirs || nextVNode.transition) {
      return true;
    }
    if (optimized && patchFlag >= 0) {
      if (patchFlag & 1024) {
        return true;
      }
      if (patchFlag & 16) {
        if (!prevProps) {
          return !!nextProps;
        }
        return hasPropsChanged(prevProps, nextProps, emits);
      } else if (patchFlag & 8) {
        const dynamicProps = nextVNode.dynamicProps;
        for (let i = 0; i < dynamicProps.length; i++) {
          const key = dynamicProps[i];
          if (hasPropValueChanged(nextProps, prevProps, key) && !isEmitListener(emits, key)) {
            return true;
          }
        }
      }
    } else {
      if (prevChildren || nextChildren) {
        if (!nextChildren || !nextChildren.$stable) {
          return true;
        }
      }
      if (prevProps === nextProps) {
        return false;
      }
      if (!prevProps) {
        return !!nextProps;
      }
      if (!nextProps) {
        return true;
      }
      return hasPropsChanged(prevProps, nextProps, emits);
    }
    return false;
  }
  function hasPropsChanged(prevProps, nextProps, emitsOptions) {
    const nextKeys = Object.keys(nextProps);
    if (nextKeys.length !== Object.keys(prevProps).length) {
      return true;
    }
    for (let i = 0; i < nextKeys.length; i++) {
      const key = nextKeys[i];
      if (!hasOwn(prevProps, key) || hasPropValueChanged(nextProps, prevProps, key) && !isEmitListener(emitsOptions, key)) {
        return true;
      }
    }
    return false;
  }
  function hasPropValueChanged(nextProps, prevProps, key) {
    const nextProp = nextProps[key];
    const prevProp = prevProps[key];
    if (key === "style" && isObject(nextProp) && isObject(prevProp)) {
      return !looseEqual(nextProp, prevProp);
    }
    return nextProp !== prevProp;
  }
  function updateHOCHostEl({ vnode, parent, suspense }, el) {
    while (parent) {
      const root = parent.subTree;
      if (root.suspense && root.suspense.activeBranch === vnode) {
        root.suspense.vnode.el = root.el = el;
        vnode = root;
      }
      if (root === vnode) {
        (vnode = parent.vnode).el = el;
        parent = parent.parent;
      } else {
        break;
      }
    }
    if (suspense && suspense.activeBranch === vnode) {
      suspense.vnode.el = el;
    }
  }
  const internalObjectProto = {};
  const createInternalObject = () => Object.create(internalObjectProto);
  const isInternalObject = (obj) => Object.getPrototypeOf(obj) === internalObjectProto;
  function initProps(instance, rawProps, isStateful, isSSR = false) {
    const props = {};
    const attrs = createInternalObject();
    instance.propsDefaults = /* @__PURE__ */ Object.create(null);
    setFullProps(instance, rawProps, props, attrs);
    for (const key in instance.propsOptions[0]) {
      if (!(key in props)) {
        props[key] = void 0;
      }
    }
    if (isStateful) {
      instance.props = isSSR ? props : /* @__PURE__ */ shallowReactive(props);
    } else {
      if (!instance.type.props) {
        instance.props = attrs;
      } else {
        instance.props = props;
      }
    }
    instance.attrs = attrs;
  }
  function updateProps(instance, rawProps, rawPrevProps, optimized) {
    const {
      props,
      attrs,
      vnode: { patchFlag }
    } = instance;
    const rawCurrentProps = /* @__PURE__ */ toRaw(props);
    const [options] = instance.propsOptions;
    let hasAttrsChanged = false;
    if (
      // always force full diff in dev
      // - #1942 if hmr is enabled with sfc component
      // - vite#872 non-sfc component used by sfc component
      (optimized || patchFlag > 0) && !(patchFlag & 16) && // In compat mode, native and ordinary listeners can share an attr key.
      // Use raw prop order when either listener is dynamic.
      true
    ) {
      if (patchFlag & 8) {
        const propsToUpdate = instance.vnode.dynamicProps;
        for (let i = 0; i < propsToUpdate.length; i++) {
          let key = propsToUpdate[i];
          if (isEmitListener(instance.emitsOptions, key)) {
            continue;
          }
          const value = rawProps[key];
          if (options) {
            if (hasOwn(attrs, key)) {
              if (value !== attrs[key]) {
                attrs[key] = value;
                hasAttrsChanged = true;
              }
            } else {
              const camelizedKey = camelize(key);
              props[camelizedKey] = resolvePropValue(
                options,
                rawCurrentProps,
                camelizedKey,
                value,
                instance,
                false
              );
            }
          } else {
            if (value !== attrs[key]) {
              attrs[key] = value;
              hasAttrsChanged = true;
            }
          }
        }
      }
    } else {
      if (setFullProps(instance, rawProps, props, attrs)) {
        hasAttrsChanged = true;
      }
      let kebabKey;
      for (const key in rawCurrentProps) {
        if (!rawProps || // for camelCase
        !hasOwn(rawProps, key) && // it's possible the original props was passed in as kebab-case
        // and converted to camelCase (#955)
        ((kebabKey = hyphenate(key)) === key || !hasOwn(rawProps, kebabKey))) {
          if (options) {
            if (rawPrevProps && // for camelCase
            (rawPrevProps[key] !== void 0 || // for kebab-case
            rawPrevProps[kebabKey] !== void 0)) {
              props[key] = resolvePropValue(
                options,
                rawCurrentProps,
                key,
                void 0,
                instance,
                true
              );
            }
          } else {
            delete props[key];
          }
        }
      }
      if (attrs !== rawCurrentProps) {
        for (const key in attrs) {
          if (!rawProps || !hasOwn(rawProps, key) && true) {
            delete attrs[key];
            hasAttrsChanged = true;
          }
        }
      }
    }
    if (hasAttrsChanged) {
      trigger(instance.attrs, "set", "");
    }
  }
  function setFullProps(instance, rawProps, props, attrs) {
    const [options, needCastKeys] = instance.propsOptions;
    let hasAttrsChanged = false;
    let rawCastValues;
    if (rawProps) {
      for (let key in rawProps) {
        if (isReservedProp(key)) {
          continue;
        }
        const value = rawProps[key];
        let camelKey;
        if (options && hasOwn(options, camelKey = camelize(key))) {
          if (!needCastKeys || !needCastKeys.includes(camelKey)) {
            props[camelKey] = value;
          } else {
            (rawCastValues || (rawCastValues = {}))[camelKey] = value;
          }
        } else if (!isEmitListener(instance.emitsOptions, key)) {
          if (!(key in attrs) || value !== attrs[key]) {
            attrs[key] = value;
            hasAttrsChanged = true;
          }
        }
      }
    }
    if (needCastKeys) {
      const rawCurrentProps = /* @__PURE__ */ toRaw(props);
      const castValues = rawCastValues || EMPTY_OBJ;
      for (let i = 0; i < needCastKeys.length; i++) {
        const key = needCastKeys[i];
        props[key] = resolvePropValue(
          options,
          rawCurrentProps,
          key,
          castValues[key],
          instance,
          !hasOwn(castValues, key)
        );
      }
    }
    return hasAttrsChanged;
  }
  function resolvePropValue(options, props, key, value, instance, isAbsent) {
    const opt = options[key];
    if (opt != null) {
      const hasDefault = hasOwn(opt, "default");
      if (hasDefault && value === void 0) {
        const defaultValue = opt.default;
        if (opt.type !== Function && !opt.skipFactory && isFunction(defaultValue)) {
          const { propsDefaults } = instance;
          if (key in propsDefaults) {
            value = propsDefaults[key];
          } else {
            const reset = setCurrentInstance(instance);
            value = propsDefaults[key] = defaultValue.call(
              null,
              props
            );
            reset();
          }
        } else {
          value = defaultValue;
        }
        if (instance.ce) {
          instance.ce._setProp(key, value);
        }
      }
      if (opt[
        0
        /* shouldCast */
      ]) {
        if (isAbsent && !hasDefault) {
          value = false;
        } else if (opt[
          1
          /* shouldCastTrue */
        ] && (value === "" || value === hyphenate(key))) {
          value = true;
        }
      }
    }
    return value;
  }
  const mixinPropsCache = /* @__PURE__ */ new WeakMap();
  function normalizePropsOptions(comp, appContext, asMixin = false) {
    const cache = asMixin ? mixinPropsCache : appContext.propsCache;
    const cached = cache.get(comp);
    if (cached) {
      return cached;
    }
    const raw = comp.props;
    const normalized = {};
    const needCastKeys = [];
    let hasExtends = false;
    if (!isFunction(comp)) {
      const extendProps = (raw2) => {
        hasExtends = true;
        const [props, keys] = normalizePropsOptions(raw2, appContext, true);
        extend(normalized, props);
        if (keys) needCastKeys.push(...keys);
      };
      if (!asMixin && appContext.mixins.length) {
        appContext.mixins.forEach(extendProps);
      }
      if (comp.extends) {
        extendProps(comp.extends);
      }
      if (comp.mixins) {
        comp.mixins.forEach(extendProps);
      }
    }
    if (!raw && !hasExtends) {
      if (isObject(comp)) {
        cache.set(comp, EMPTY_ARR);
      }
      return EMPTY_ARR;
    }
    if (isArray(raw)) {
      for (let i = 0; i < raw.length; i++) {
        const normalizedKey = camelize(raw[i]);
        if (validatePropName(normalizedKey)) {
          normalized[normalizedKey] = EMPTY_OBJ;
        }
      }
    } else if (raw) {
      for (const key in raw) {
        const normalizedKey = camelize(key);
        if (validatePropName(normalizedKey)) {
          const opt = raw[key];
          const prop = normalized[normalizedKey] = isArray(opt) || isFunction(opt) ? { type: opt } : extend({}, opt);
          const propType = prop.type;
          let shouldCast = false;
          let shouldCastTrue = true;
          if (isArray(propType)) {
            for (let index = 0; index < propType.length; ++index) {
              const type = propType[index];
              const typeName = isFunction(type) && type.name;
              if (typeName === "Boolean") {
                shouldCast = true;
                break;
              } else if (typeName === "String") {
                shouldCastTrue = false;
              }
            }
          } else {
            shouldCast = isFunction(propType) && propType.name === "Boolean";
          }
          prop[
            0
            /* shouldCast */
          ] = shouldCast;
          prop[
            1
            /* shouldCastTrue */
          ] = shouldCastTrue;
          if (shouldCast || hasOwn(prop, "default")) {
            needCastKeys.push(normalizedKey);
          }
        }
      }
    }
    const res = [normalized, needCastKeys];
    if (isObject(comp)) {
      cache.set(comp, res);
    }
    return res;
  }
  function validatePropName(key) {
    if (key[0] !== "$" && !isReservedProp(key)) {
      return true;
    }
    return false;
  }
  const isInternalKey = (key) => key === "_" || key === "_ctx" || key === "$stable";
  const normalizeSlotValue = (value) => isArray(value) ? value.map(normalizeVNode) : [normalizeVNode(value)];
  const normalizeSlot = (key, rawSlot, ctx) => {
    if (rawSlot._n) {
      return rawSlot;
    }
    const normalized = withCtx((...args) => {
      if (false) ;
      return normalizeSlotValue(rawSlot(...args));
    }, ctx);
    normalized._c = false;
    return normalized;
  };
  const normalizeObjectSlots = (rawSlots, slots, instance) => {
    const ctx = rawSlots._ctx;
    for (const key in rawSlots) {
      if (isInternalKey(key)) continue;
      const value = rawSlots[key];
      if (isFunction(value)) {
        slots[key] = normalizeSlot(key, value, ctx);
      } else if (value != null) {
        const normalized = normalizeSlotValue(value);
        slots[key] = () => normalized;
      }
    }
  };
  const normalizeVNodeSlots = (instance, children) => {
    const normalized = normalizeSlotValue(children);
    instance.slots.default = () => normalized;
  };
  const assignSlots = (slots, children, optimized) => {
    for (const key in children) {
      if (optimized || !isInternalKey(key)) {
        slots[key] = children[key];
      }
    }
  };
  const initSlots = (instance, children, optimized) => {
    const slots = instance.slots = createInternalObject();
    if (instance.vnode.shapeFlag & 32) {
      const type = children._;
      if (type) {
        assignSlots(slots, children, optimized);
        if (optimized) {
          def(slots, "_", type, true);
        }
      } else {
        normalizeObjectSlots(children, slots);
      }
    } else if (children) {
      normalizeVNodeSlots(instance, children);
    }
  };
  const updateSlots = (instance, children, optimized) => {
    const { vnode, slots } = instance;
    let needDeletionCheck = true;
    let deletionComparisonTarget = EMPTY_OBJ;
    if (vnode.shapeFlag & 32) {
      const type = children._;
      if (type) {
        if (optimized && type === 1) {
          needDeletionCheck = false;
        } else {
          assignSlots(slots, children, optimized);
        }
      } else {
        needDeletionCheck = !children.$stable;
        normalizeObjectSlots(children, slots);
      }
      deletionComparisonTarget = children;
    } else if (children) {
      normalizeVNodeSlots(instance, children);
      deletionComparisonTarget = { default: 1 };
    }
    if (needDeletionCheck) {
      for (const key in slots) {
        if (!isInternalKey(key) && deletionComparisonTarget[key] == null) {
          delete slots[key];
        }
      }
    }
  };
  const queuePostRenderEffect = queueEffectWithSuspense;
  function createRenderer(options) {
    return baseCreateRenderer(options);
  }
  function baseCreateRenderer(options, createHydrationFns) {
    const target = getGlobalThis();
    target.__VUE__ = true;
    const {
      insert: hostInsert,
      remove: hostRemove,
      patchProp: hostPatchProp,
      createElement: hostCreateElement,
      createText: hostCreateText,
      createComment: hostCreateComment,
      setText: hostSetText,
      setElementText: hostSetElementText,
      parentNode: hostParentNode,
      nextSibling: hostNextSibling,
      setScopeId: hostSetScopeId = NOOP,
      insertStaticContent: hostInsertStaticContent
    } = options;
    const patch = (n1, n2, container, anchor = null, parentComponent = null, parentSuspense = null, namespace = void 0, slotScopeIds = null, optimized = !!n2.dynamicChildren) => {
      if (n1 === n2) {
        return;
      }
      if (n1 && !isSameVNodeType(n1, n2)) {
        anchor = getNextHostNode(n1);
        unmount(n1, parentComponent, parentSuspense, true);
        n1 = null;
      }
      if (n2.patchFlag === -2) {
        optimized = false;
        n2.dynamicChildren = null;
      }
      if (n2.dynamicChildren && n1 && n1.dynamicChildren && n1.dynamicChildren.hasOnce) {
        if (n2.dynamicChildren === EMPTY_ARR) {
          n2.dynamicChildren = [];
        }
        n2.dynamicChildren.hasOnce = true;
      }
      const { type, ref: ref3, shapeFlag } = n2;
      switch (type) {
        case Text:
          processText(n1, n2, container, anchor);
          break;
        case Comment:
          processCommentNode(n1, n2, container, anchor);
          break;
        case Static:
          if (n1 == null) {
            mountStaticNode(n2, container, anchor, namespace);
          }
          break;
        case Fragment:
          processFragment(
            n1,
            n2,
            container,
            anchor,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
          break;
        default:
          if (shapeFlag & 1) {
            processElement(
              n1,
              n2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
          } else if (shapeFlag & 6) {
            processComponent(
              n1,
              n2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
          } else if (shapeFlag & 64) {
            type.process(
              n1,
              n2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized,
              internals
            );
          } else if (shapeFlag & 128) {
            type.process(
              n1,
              n2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized,
              internals
            );
          } else ;
      }
      if (ref3 != null && parentComponent) {
        setRef(ref3, n1 && n1.ref, parentSuspense, n2 || n1, !n2);
      } else if (ref3 == null && n1 && n1.ref != null) {
        setRef(n1.ref, null, parentSuspense, n1, true);
      }
    };
    const processText = (n1, n2, container, anchor) => {
      if (n1 == null) {
        hostInsert(
          n2.el = hostCreateText(n2.children),
          container,
          anchor
        );
      } else {
        const el = n2.el = n1.el;
        if (n2.children !== n1.children) {
          hostSetText(el, n2.children);
        }
      }
    };
    const processCommentNode = (n1, n2, container, anchor) => {
      if (n1 == null) {
        hostInsert(
          n2.el = hostCreateComment(n2.children || ""),
          container,
          anchor
        );
      } else {
        n2.el = n1.el;
      }
    };
    const mountStaticNode = (n2, container, anchor, namespace) => {
      [n2.el, n2.anchor] = hostInsertStaticContent(
        n2.children,
        container,
        anchor,
        namespace,
        n2.el,
        n2.anchor
      );
    };
    const moveStaticNode = ({ el, anchor }, container, nextSibling) => {
      let next;
      while (el && el !== anchor) {
        next = hostNextSibling(el);
        hostInsert(el, container, nextSibling);
        el = next;
      }
      hostInsert(anchor, container, nextSibling);
    };
    const removeStaticNode = ({ el, anchor }) => {
      let next;
      while (el && el !== anchor) {
        next = hostNextSibling(el);
        hostRemove(el);
        el = next;
      }
      hostRemove(anchor);
    };
    const processElement = (n1, n2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      if (n2.type === "svg") {
        namespace = "svg";
      } else if (n2.type === "math") {
        namespace = "mathml";
      }
      if (n1 == null) {
        mountElement(
          n2,
          container,
          anchor,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          optimized
        );
      } else {
        const customElement = n1.el && n1.el._isVueCE ? n1.el : null;
        try {
          if (customElement) {
            customElement._beginPatch();
          }
          patchElement(
            n1,
            n2,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
        } finally {
          if (customElement) {
            customElement._endPatch();
          }
        }
      }
    };
    const mountElement = (vnode, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      let el;
      let vnodeHook;
      const { props, shapeFlag, transition, dirs } = vnode;
      el = vnode.el = hostCreateElement(
        vnode.type,
        namespace,
        props && props.is,
        props
      );
      if (shapeFlag & 8) {
        hostSetElementText(el, vnode.children);
      } else if (shapeFlag & 16) {
        mountChildren(
          vnode.children,
          el,
          null,
          parentComponent,
          parentSuspense,
          resolveChildrenNamespace(vnode, namespace),
          slotScopeIds,
          optimized
        );
      }
      if (dirs) {
        invokeDirectiveHook(vnode, null, parentComponent, "created");
      }
      setScopeId(el, vnode, vnode.scopeId, slotScopeIds, parentComponent);
      if (props) {
        for (const key in props) {
          if (key !== "value" && !isReservedProp(key)) {
            hostPatchProp(el, key, null, props[key], namespace, parentComponent);
          }
        }
        if ("value" in props) {
          hostPatchProp(el, "value", null, props.value, namespace);
        }
        if (vnodeHook = props.onVnodeBeforeMount) {
          invokeVNodeHook(vnodeHook, parentComponent, vnode);
        }
      }
      if (dirs) {
        invokeDirectiveHook(vnode, null, parentComponent, "beforeMount");
      }
      const needCallTransitionHooks = needTransition(parentSuspense, transition);
      if (needCallTransitionHooks) {
        transition.beforeEnter(el);
      } else if (transition && !transition.persisted) {
        el[deferredEnterKey] = true;
      }
      hostInsert(el, container, anchor);
      if ((vnodeHook = props && props.onVnodeMounted) || needCallTransitionHooks || dirs) {
        queuePostRenderEffect(() => {
          try {
            vnodeHook && invokeVNodeHook(vnodeHook, parentComponent, vnode);
            needCallTransitionHooks && transition.enter(el);
            dirs && invokeDirectiveHook(vnode, null, parentComponent, "mounted");
          } finally {
          }
        }, parentSuspense);
      }
    };
    const setScopeId = (el, vnode, scopeId, slotScopeIds, parentComponent) => {
      if (scopeId) {
        hostSetScopeId(el, scopeId);
      }
      if (slotScopeIds) {
        for (let i = 0; i < slotScopeIds.length; i++) {
          hostSetScopeId(el, slotScopeIds[i]);
        }
      }
      if (parentComponent) {
        let subTree = parentComponent.subTree;
        if (vnode === subTree || isSuspense(subTree.type) && (subTree.ssContent === vnode || subTree.ssFallback === vnode)) {
          const parentVNode = parentComponent.vnode;
          setScopeId(
            el,
            parentVNode,
            parentVNode.scopeId,
            parentVNode.slotScopeIds,
            parentComponent.parent
          );
        }
      }
    };
    const mountChildren = (children, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized, start = 0) => {
      for (let i = start; i < children.length; i++) {
        const child = children[i] = optimized ? cloneIfMounted(children[i]) : normalizeVNode(children[i]);
        patch(
          null,
          child,
          container,
          anchor,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          optimized
        );
      }
    };
    const patchElement = (n1, n2, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      const el = n2.el = n1.el;
      let { patchFlag, dynamicChildren, dirs } = n2;
      patchFlag |= n1.patchFlag & 16;
      const oldProps = n1.props || EMPTY_OBJ;
      const newProps = n2.props || EMPTY_OBJ;
      let vnodeHook;
      parentComponent && toggleRecurse(parentComponent, false);
      if (vnodeHook = newProps.onVnodeBeforeUpdate) {
        invokeVNodeHook(vnodeHook, parentComponent, n2, n1);
      }
      if (dirs) {
        invokeDirectiveHook(n2, n1, parentComponent, "beforeUpdate");
      }
      parentComponent && toggleRecurse(parentComponent, true);
      if (
        // #6385 the old vnode may be a user-wrapped non-isomorphic block
        // Force full diff when block metadata is unstable.
        dynamicChildren && (!n1.dynamicChildren || n1.dynamicChildren.length !== dynamicChildren.length)
      ) {
        patchFlag = 0;
        optimized = false;
        dynamicChildren = null;
      }
      if (oldProps.innerHTML && newProps.innerHTML == null || oldProps.textContent && newProps.textContent == null) {
        hostSetElementText(el, "");
      }
      if (dynamicChildren) {
        patchBlockChildren(
          n1.dynamicChildren,
          dynamicChildren,
          el,
          parentComponent,
          parentSuspense,
          resolveChildrenNamespace(n2, namespace),
          slotScopeIds
        );
      } else if (!optimized) {
        patchChildren(
          n1,
          n2,
          el,
          null,
          parentComponent,
          parentSuspense,
          resolveChildrenNamespace(n2, namespace),
          slotScopeIds,
          false
        );
      }
      if (patchFlag > 0) {
        if (patchFlag & 16) {
          patchProps(el, oldProps, newProps, parentComponent, namespace);
        } else {
          if (patchFlag & 2) {
            if (oldProps.class !== newProps.class) {
              hostPatchProp(el, "class", null, newProps.class, namespace);
            }
          }
          if (patchFlag & 4) {
            hostPatchProp(el, "style", oldProps.style, newProps.style, namespace);
          }
          if (patchFlag & 8) {
            const propsToUpdate = n2.dynamicProps;
            for (let i = 0; i < propsToUpdate.length; i++) {
              const key = propsToUpdate[i];
              const prev = oldProps[key];
              const next = newProps[key];
              if (next !== prev || key === "value") {
                hostPatchProp(el, key, prev, next, namespace, parentComponent);
              }
            }
          }
        }
        if (patchFlag & 1) {
          if (n1.children !== n2.children) {
            hostSetElementText(el, n2.children);
          }
        }
      } else if (!optimized && dynamicChildren == null) {
        patchProps(el, oldProps, newProps, parentComponent, namespace);
      }
      if ((vnodeHook = newProps.onVnodeUpdated) || dirs) {
        queuePostRenderEffect(() => {
          vnodeHook && invokeVNodeHook(vnodeHook, parentComponent, n2, n1);
          dirs && invokeDirectiveHook(n2, n1, parentComponent, "updated");
        }, parentSuspense);
      }
    };
    const patchBlockChildren = (oldChildren, newChildren, fallbackContainer, parentComponent, parentSuspense, namespace, slotScopeIds) => {
      for (let i = 0; i < newChildren.length; i++) {
        const oldVNode = oldChildren[i];
        const newVNode = newChildren[i];
        const oldEl = oldVNode.el || resolveAsyncComponentPlaceholder(oldVNode);
        const container = (
          // oldVNode may be an errored async setup() component inside Suspense
          // which will not have a mounted element
          oldEl && // - In the case of a Fragment, we need to provide the actual parent
          // of the Fragment itself so it can move its children.
          (oldVNode.type === Fragment || // - In the case of different nodes, there is going to be a replacement
          // which also requires the correct parent container
          !isSameVNodeType(oldVNode, newVNode) || // - In the case of a component, it could contain anything.
          oldVNode.shapeFlag & (6 | 64 | 128)) ? hostParentNode(oldEl) : (
            // In other cases, the parent container is not actually used so we
            // just pass the block element here to avoid a DOM parentNode call.
            fallbackContainer
          )
        );
        patch(
          oldVNode,
          newVNode,
          container,
          null,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          true
        );
      }
    };
    const patchProps = (el, oldProps, newProps, parentComponent, namespace) => {
      if (oldProps !== newProps) {
        if (oldProps !== EMPTY_OBJ) {
          for (const key in oldProps) {
            if (!isReservedProp(key) && !(key in newProps)) {
              hostPatchProp(
                el,
                key,
                oldProps[key],
                null,
                namespace,
                parentComponent
              );
            }
          }
        }
        for (const key in newProps) {
          if (isReservedProp(key)) continue;
          const next = newProps[key];
          const prev = oldProps[key];
          if (next !== prev && key !== "value") {
            hostPatchProp(el, key, prev, next, namespace, parentComponent);
          }
        }
        if ("value" in newProps) {
          hostPatchProp(el, "value", oldProps.value, newProps.value, namespace);
        }
      }
    };
    const processFragment = (n1, n2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      const fragmentStartAnchor = n2.el = n1 ? n1.el : hostCreateText("");
      const fragmentEndAnchor = n2.anchor = n1 ? n1.anchor : hostCreateText("");
      let { patchFlag, dynamicChildren, slotScopeIds: fragmentSlotScopeIds } = n2;
      if (fragmentSlotScopeIds) {
        slotScopeIds = slotScopeIds ? slotScopeIds.concat(fragmentSlotScopeIds) : fragmentSlotScopeIds;
      }
      if (n1 == null) {
        hostInsert(fragmentStartAnchor, container, anchor);
        hostInsert(fragmentEndAnchor, container, anchor);
        mountChildren(
          // #10007
          // such fragment like `<></>` will be compiled into
          // a fragment which doesn't have a children.
          // In this case fallback to an empty array
          n2.children || [],
          container,
          fragmentEndAnchor,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          optimized
        );
      } else {
        if (patchFlag > 0 && patchFlag & 64 && dynamicChildren && // #2715 the previous fragment could've been a BAILed one as a result
        // of renderSlot() with no valid children
        n1.dynamicChildren && n1.dynamicChildren.length === dynamicChildren.length) {
          patchBlockChildren(
            n1.dynamicChildren,
            dynamicChildren,
            container,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds
          );
          if (
            // #2080 if the stable fragment has a key, it's a <template v-for> that may
            //  get moved around. Make sure all root level vnodes inherit el.
            // #2134 or if it's a component root, it may also get moved around
            // as the component is being moved.
            n2.key != null || parentComponent && n2 === parentComponent.subTree
          ) {
            traverseStaticChildren(
              n1,
              n2,
              true
              /* shallow */
            );
          }
        } else {
          patchChildren(
            n1,
            n2,
            container,
            fragmentEndAnchor,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
        }
      }
    };
    const processComponent = (n1, n2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      n2.slotScopeIds = slotScopeIds;
      if (n1 == null) {
        if (n2.shapeFlag & 512) {
          parentComponent.ctx.activate(
            n2,
            container,
            anchor,
            namespace,
            optimized
          );
        } else {
          mountComponent(
            n2,
            container,
            anchor,
            parentComponent,
            parentSuspense,
            namespace,
            optimized
          );
        }
      } else {
        updateComponent(n1, n2, optimized);
      }
    };
    const mountComponent = (initialVNode, container, anchor, parentComponent, parentSuspense, namespace, optimized) => {
      const instance = initialVNode.component = createComponentInstance(
        initialVNode,
        parentComponent,
        parentSuspense
      );
      if (isKeepAlive(initialVNode)) {
        instance.ctx.renderer = internals;
      }
      {
        setupComponent(instance, false, optimized);
      }
      if (instance.asyncDep) {
        parentSuspense && parentSuspense.registerDep(
          instance,
          setupRenderEffect,
          optimized,
          namespace
        );
        if (!initialVNode.el) {
          const placeholder = instance.subTree = createVNode(Comment);
          processCommentNode(null, placeholder, container, anchor);
          initialVNode.placeholder = placeholder.el;
        }
      } else {
        setupRenderEffect(
          instance,
          initialVNode,
          container,
          anchor,
          parentSuspense,
          namespace,
          optimized
        );
      }
    };
    const updateComponent = (n1, n2, optimized) => {
      const instance = n2.component = n1.component;
      if (shouldUpdateComponent(n1, n2, optimized)) {
        if (instance.asyncDep && !instance.asyncResolved) {
          n2.el = n1.el;
          n2.placeholder = n1.placeholder;
          updateComponentPreRender(instance, n2, optimized);
          return;
        } else {
          instance.next = n2;
          instance.update();
        }
      } else {
        n2.el = n1.el;
        n2.placeholder = n1.placeholder;
        instance.vnode = n2;
      }
    };
    const setupRenderEffect = (instance, initialVNode, container, anchor, parentSuspense, namespace, optimized) => {
      const componentUpdateFn = () => {
        if (!instance.isMounted) {
          let vnodeHook;
          const { el, props } = initialVNode;
          const { bm, m, parent, root, type } = instance;
          const isAsyncWrapperVNode = isAsyncWrapper(initialVNode);
          toggleRecurse(instance, false);
          if (bm) {
            invokeArrayFns(bm);
          }
          if (!isAsyncWrapperVNode && (vnodeHook = props && props.onVnodeBeforeMount)) {
            invokeVNodeHook(vnodeHook, parent, initialVNode);
          }
          toggleRecurse(instance, true);
          {
            if (root.ce && root.ce._hasShadowRoot()) {
              root.ce._injectChildStyle(
                type,
                instance.parent ? instance.parent.type : void 0
              );
            }
            const subTree = instance.subTree = renderComponentRoot(instance);
            patch(
              null,
              subTree,
              container,
              anchor,
              instance,
              parentSuspense,
              namespace
            );
            initialVNode.el = subTree.el;
          }
          if (m) {
            queuePostRenderEffect(m, parentSuspense);
          }
          if (!isAsyncWrapperVNode && (vnodeHook = props && props.onVnodeMounted)) {
            const scopedInitialVNode = initialVNode;
            queuePostRenderEffect(
              () => invokeVNodeHook(vnodeHook, parent, scopedInitialVNode),
              parentSuspense
            );
          }
          if (initialVNode.shapeFlag & 256 || parent && isAsyncWrapper(parent.vnode) && parent.vnode.shapeFlag & 256) {
            instance.a && queuePostRenderEffect(instance.a, parentSuspense);
          }
          instance.isMounted = true;
          initialVNode = container = anchor = null;
        } else {
          let { next, bu, u, parent, vnode } = instance;
          {
            const unresolvedAsyncRoot = locateUnresolvedAsyncRoot(instance);
            if (unresolvedAsyncRoot) {
              if (next) {
                next.el = vnode.el;
                updateComponentPreRender(instance, next, optimized);
              }
              unresolvedAsyncRoot.asyncDep.then(() => {
                const retry = () => {
                  if (instance.job.flags & 8) return;
                  if (parentSuspense && parentSuspense.pendingBranch) {
                    queuePostRenderEffect(retry, parentSuspense);
                  } else {
                    update();
                  }
                };
                retry.flags = 16 | 32;
                queuePostRenderEffect(retry, parentSuspense);
              });
              return;
            }
          }
          let originNext = next;
          let vnodeHook;
          toggleRecurse(instance, false);
          if (next) {
            next.el = vnode.el;
            updateComponentPreRender(instance, next, optimized);
          } else {
            next = vnode;
          }
          if (bu) {
            invokeArrayFns(bu);
          }
          if (vnodeHook = next.props && next.props.onVnodeBeforeUpdate) {
            invokeVNodeHook(vnodeHook, parent, next, vnode);
          }
          toggleRecurse(instance, true);
          const nextTree = renderComponentRoot(instance);
          const prevTree = instance.subTree;
          instance.subTree = nextTree;
          patch(
            prevTree,
            nextTree,
            // parent may have changed if it's in a teleport. a root that is a
            // pending async component only has its placeholder comment
            hostParentNode(
              prevTree.el || resolveAsyncComponentPlaceholder(prevTree)
            ),
            // anchor may have changed if it's in a fragment
            getNextHostNode(prevTree),
            instance,
            parentSuspense,
            namespace
          );
          next.el = nextTree.el;
          if (originNext === null) {
            updateHOCHostEl(instance, nextTree.el);
          }
          if (u) {
            queuePostRenderEffect(u, parentSuspense);
          }
          if (vnodeHook = next.props && next.props.onVnodeUpdated) {
            queuePostRenderEffect(
              () => invokeVNodeHook(vnodeHook, parent, next, vnode),
              parentSuspense
            );
          }
        }
      };
      instance.scope.on();
      const effect2 = instance.effect = new ReactiveEffect(componentUpdateFn);
      instance.scope.off();
      const update = instance.update = effect2.run.bind(effect2);
      const job = instance.job = effect2.runIfDirty.bind(effect2);
      job.i = instance;
      job.id = instance.uid;
      effect2.scheduler = () => queueJob(job);
      toggleRecurse(instance, true);
      update();
    };
    const updateComponentPreRender = (instance, nextVNode, optimized) => {
      nextVNode.component = instance;
      const prevProps = instance.vnode.props;
      instance.vnode = nextVNode;
      instance.next = null;
      updateProps(instance, nextVNode.props, prevProps, optimized);
      updateSlots(instance, nextVNode.children, optimized);
      pauseTracking();
      flushPreFlushCbs(instance);
      resetTracking();
    };
    const patchChildren = (n1, n2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized = false) => {
      const c1 = n1 && n1.children;
      const prevShapeFlag = n1 ? n1.shapeFlag : 0;
      const c2 = n2.children;
      const { patchFlag, shapeFlag } = n2;
      if (patchFlag > 0) {
        if (patchFlag & 128) {
          patchKeyedChildren(
            c1,
            c2,
            container,
            anchor,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
          return;
        } else if (patchFlag & 256) {
          patchUnkeyedChildren(
            c1,
            c2,
            container,
            anchor,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
          return;
        }
      }
      if (shapeFlag & 8) {
        if (prevShapeFlag & 16) {
          unmountChildren(c1, parentComponent, parentSuspense);
        }
        if (c2 !== c1) {
          hostSetElementText(container, c2);
        }
      } else {
        if (prevShapeFlag & 16) {
          if (shapeFlag & 16) {
            patchKeyedChildren(
              c1,
              c2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
          } else {
            unmountChildren(c1, parentComponent, parentSuspense, true);
          }
        } else {
          if (prevShapeFlag & 8) {
            hostSetElementText(container, "");
          }
          if (shapeFlag & 16) {
            mountChildren(
              c2,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
          }
        }
      }
    };
    const patchUnkeyedChildren = (c1, c2, container, anchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      c1 = c1 || EMPTY_ARR;
      c2 = c2 || EMPTY_ARR;
      const oldLength = c1.length;
      const newLength = c2.length;
      const commonLength = Math.min(oldLength, newLength);
      let i;
      for (i = 0; i < commonLength; i++) {
        const nextChild = c2[i] = optimized ? cloneIfMounted(c2[i]) : normalizeVNode(c2[i]);
        patch(
          c1[i],
          nextChild,
          container,
          null,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          optimized
        );
      }
      if (oldLength > newLength) {
        unmountChildren(
          c1,
          parentComponent,
          parentSuspense,
          true,
          false,
          commonLength
        );
      } else {
        mountChildren(
          c2,
          container,
          anchor,
          parentComponent,
          parentSuspense,
          namespace,
          slotScopeIds,
          optimized,
          commonLength
        );
      }
    };
    const patchKeyedChildren = (c1, c2, container, parentAnchor, parentComponent, parentSuspense, namespace, slotScopeIds, optimized) => {
      let i = 0;
      const l2 = c2.length;
      let e1 = c1.length - 1;
      let e2 = l2 - 1;
      while (i <= e1 && i <= e2) {
        const n1 = c1[i];
        const n2 = c2[i] = optimized ? cloneIfMounted(c2[i]) : normalizeVNode(c2[i]);
        if (isSameVNodeType(n1, n2)) {
          patch(
            n1,
            n2,
            container,
            null,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
        } else {
          break;
        }
        i++;
      }
      while (i <= e1 && i <= e2) {
        const n1 = c1[e1];
        const n2 = c2[e2] = optimized ? cloneIfMounted(c2[e2]) : normalizeVNode(c2[e2]);
        if (isSameVNodeType(n1, n2)) {
          patch(
            n1,
            n2,
            container,
            null,
            parentComponent,
            parentSuspense,
            namespace,
            slotScopeIds,
            optimized
          );
        } else {
          break;
        }
        e1--;
        e2--;
      }
      if (i > e1) {
        if (i <= e2) {
          const nextPos = e2 + 1;
          const anchor = nextPos < l2 ? c2[nextPos].el : parentAnchor;
          while (i <= e2) {
            patch(
              null,
              c2[i] = optimized ? cloneIfMounted(c2[i]) : normalizeVNode(c2[i]),
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
            i++;
          }
        }
      } else if (i > e2) {
        while (i <= e1) {
          unmount(c1[i], parentComponent, parentSuspense, true);
          i++;
        }
      } else {
        const s1 = i;
        const s2 = i;
        const keyToNewIndexMap = /* @__PURE__ */ new Map();
        for (i = s2; i <= e2; i++) {
          const nextChild = c2[i] = optimized ? cloneIfMounted(c2[i]) : normalizeVNode(c2[i]);
          if (nextChild.key != null) {
            keyToNewIndexMap.set(nextChild.key, i);
          }
        }
        let j;
        let patched = 0;
        const toBePatched = e2 - s2 + 1;
        let moved = false;
        let maxNewIndexSoFar = 0;
        const newIndexToOldIndexMap = new Array(toBePatched);
        for (i = 0; i < toBePatched; i++) newIndexToOldIndexMap[i] = 0;
        for (i = s1; i <= e1; i++) {
          const prevChild = c1[i];
          if (patched >= toBePatched) {
            unmount(prevChild, parentComponent, parentSuspense, true);
            continue;
          }
          let newIndex;
          if (prevChild.key != null) {
            newIndex = keyToNewIndexMap.get(prevChild.key);
          } else {
            for (j = s2; j <= e2; j++) {
              if (newIndexToOldIndexMap[j - s2] === 0 && isSameVNodeType(prevChild, c2[j])) {
                newIndex = j;
                break;
              }
            }
          }
          if (newIndex === void 0) {
            unmount(prevChild, parentComponent, parentSuspense, true);
          } else {
            newIndexToOldIndexMap[newIndex - s2] = i + 1;
            if (newIndex >= maxNewIndexSoFar) {
              maxNewIndexSoFar = newIndex;
            } else {
              moved = true;
            }
            patch(
              prevChild,
              c2[newIndex],
              container,
              null,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
            patched++;
          }
        }
        const increasingNewIndexSequence = moved ? getSequence(newIndexToOldIndexMap) : EMPTY_ARR;
        j = increasingNewIndexSequence.length - 1;
        for (i = toBePatched - 1; i >= 0; i--) {
          const nextIndex = s2 + i;
          const nextChild = c2[nextIndex];
          const anchorVNode = c2[nextIndex + 1];
          const anchor = nextIndex + 1 < l2 ? (
            // #13559, #14173 fallback to el placeholder for unresolved async component
            anchorVNode.el || resolveAsyncComponentPlaceholder(anchorVNode)
          ) : parentAnchor;
          if (newIndexToOldIndexMap[i] === 0) {
            patch(
              null,
              nextChild,
              container,
              anchor,
              parentComponent,
              parentSuspense,
              namespace,
              slotScopeIds,
              optimized
            );
          } else if (moved) {
            if (j < 0 || i !== increasingNewIndexSequence[j]) {
              move(nextChild, container, anchor, 2);
            } else {
              j--;
            }
          }
        }
      }
    };
    const move = (vnode, container, anchor, moveType, parentSuspense = null) => {
      const { el, type, transition, children, shapeFlag } = vnode;
      if (shapeFlag & 6) {
        move(vnode.component.subTree, container, anchor, moveType);
        return;
      }
      if (shapeFlag & 128) {
        vnode.suspense.move(container, anchor, moveType);
        return;
      }
      if (shapeFlag & 64) {
        type.move(vnode, container, anchor, internals);
        return;
      }
      if (type === Fragment) {
        hostInsert(el, container, anchor);
        for (let i = 0; i < children.length; i++) {
          move(children[i], container, anchor, moveType);
        }
        hostInsert(vnode.anchor, container, anchor);
        return;
      }
      if (type === Static) {
        moveStaticNode(vnode, container, anchor);
        return;
      }
      const needTransition2 = moveType !== 2 && shapeFlag & 1 && transition;
      if (needTransition2) {
        if (moveType === 0) {
          if (transition.persisted && !el[leaveCbKey]) {
            hostInsert(el, container, anchor);
          } else {
            transition.beforeEnter(el);
            hostInsert(el, container, anchor);
            queuePostRenderEffect(() => transition.enter(el), parentSuspense);
          }
        } else {
          const { leave, delayLeave, afterLeave } = transition;
          const remove22 = () => {
            if (vnode.ctx.isUnmounted) {
              hostRemove(el);
            } else {
              hostInsert(el, container, anchor);
            }
          };
          const performLeave = () => {
            const wasLeaving = el._isLeaving || !!el[leaveCbKey];
            if (el._isLeaving) {
              el[leaveCbKey](
                true
                /* cancelled */
              );
            }
            if (transition.persisted && !wasLeaving) {
              remove22();
            } else {
              leave(el, () => {
                remove22();
                afterLeave && afterLeave();
              });
            }
          };
          if (delayLeave) {
            delayLeave(el, remove22, performLeave);
          } else {
            performLeave();
          }
        }
      } else {
        hostInsert(el, container, anchor);
      }
    };
    const unmount = (vnode, parentComponent, parentSuspense, doRemove = false, optimized = false) => {
      const {
        type,
        props,
        ref: ref3,
        children,
        dynamicChildren,
        shapeFlag,
        patchFlag,
        dirs,
        cacheIndex,
        memo
      } = vnode;
      if (patchFlag === -2 || dynamicChildren && dynamicChildren.hasOnce) {
        optimized = false;
      }
      if (ref3 != null) {
        pauseTracking();
        setRef(ref3, null, parentSuspense, vnode, true);
        resetTracking();
      }
      if (cacheIndex != null && (!vnode.ctx || vnode.ctx === parentComponent)) {
        parentComponent.renderCache[cacheIndex] = void 0;
      }
      if (shapeFlag & 256 && parentComponent.ctx.deactivate(vnode)) {
        return;
      }
      const shouldInvokeDirs = shapeFlag & 1 && dirs;
      const shouldInvokeVnodeHook = !isAsyncWrapper(vnode);
      let vnodeHook;
      if (shouldInvokeVnodeHook && (vnodeHook = props && props.onVnodeBeforeUnmount)) {
        invokeVNodeHook(vnodeHook, parentComponent, vnode);
      }
      if (shapeFlag & 6) {
        unmountComponent(vnode.component, parentSuspense, doRemove);
      } else {
        if (shapeFlag & 128) {
          vnode.suspense.unmount(parentSuspense, doRemove);
          return;
        }
        if (shouldInvokeDirs) {
          invokeDirectiveHook(vnode, null, parentComponent, "beforeUnmount");
        }
        if (shapeFlag & 64) {
          vnode.type.remove(
            vnode,
            parentComponent,
            parentSuspense,
            internals,
            doRemove
          );
        } else if (dynamicChildren && // #5154
        // when v-once is used inside a block, setBlockTracking(-1) marks the
        // parent block with hasOnce: true
        // so that it doesn't take the fast path during unmount - otherwise
        // components nested in v-once are never unmounted.
        !dynamicChildren.hasOnce && // #1153: fast path should not be taken for non-stable (v-for) fragments
        (type !== Fragment || patchFlag > 0 && patchFlag & 64)) {
          unmountChildren(
            dynamicChildren,
            parentComponent,
            parentSuspense,
            false,
            true
          );
        } else if (type === Fragment && patchFlag & (128 | 256) || !optimized && shapeFlag & 16) {
          unmountChildren(children, parentComponent, parentSuspense);
        }
        if (doRemove) {
          remove2(vnode);
        }
      }
      const shouldInvalidateMemo = memo != null && cacheIndex == null;
      if (shouldInvokeVnodeHook && (vnodeHook = props && props.onVnodeUnmounted) || shouldInvokeDirs || shouldInvalidateMemo) {
        queuePostRenderEffect(() => {
          vnodeHook && invokeVNodeHook(vnodeHook, parentComponent, vnode);
          shouldInvokeDirs && invokeDirectiveHook(vnode, null, parentComponent, "unmounted");
          if (shouldInvalidateMemo) {
            vnode.el = null;
          }
        }, parentSuspense);
      }
    };
    const remove2 = (vnode) => {
      const { type, el, anchor, transition } = vnode;
      const isFragment = type === Fragment;
      if (isFragment && !transition) {
        removeFragment(el, anchor);
        return;
      }
      if (type === Static) {
        removeStaticNode(vnode);
        if (transition && !transition.persisted && transition.afterLeave) {
          transition.afterLeave();
        }
        return;
      }
      const leavingNode = isFragment ? getTransitionRoot(vnode) : vnode;
      const performRemove = () => {
        if (isFragment) {
          if (hostParentNode(el)) {
            removeFragment(el, anchor);
          }
        } else {
          hostRemove(el);
        }
        if (transition && !transition.persisted && transition.afterLeave) {
          transition.afterLeave();
        }
      };
      if (leavingNode && leavingNode.shapeFlag & 1 && transition && !transition.persisted) {
        const { leave, delayLeave } = transition;
        const leavingEl = leavingNode.el;
        const performLeave = () => leave(leavingEl, performRemove);
        if (delayLeave) {
          delayLeave(leavingEl, performRemove, performLeave);
        } else {
          performLeave();
        }
      } else {
        performRemove();
      }
    };
    const removeFragment = (cur, end) => {
      let next;
      while (cur !== end) {
        next = hostNextSibling(cur);
        hostRemove(cur);
        cur = next;
      }
      hostRemove(end);
    };
    const unmountComponent = (instance, parentSuspense, doRemove) => {
      const { bum, scope, job, subTree, um, m, a } = instance;
      invalidateMount(m);
      invalidateMount(a);
      if (bum) {
        invokeArrayFns(bum);
      }
      scope.stop();
      if (job) {
        job.flags |= 8;
        unmount(subTree, instance, parentSuspense, doRemove);
      } else if (subTree) {
        subTree.transition = instance.vnode.transition;
        unmount(subTree, instance, parentSuspense, doRemove);
      }
      if (um) {
        queuePostRenderEffect(um, parentSuspense);
      }
      const markUnmounted = () => {
        instance.isUnmounted = true;
      };
      markUnmounted.flags = 16;
      queuePostRenderEffect(markUnmounted, parentSuspense);
    };
    const unmountChildren = (children, parentComponent, parentSuspense, doRemove = false, optimized = false, start = 0) => {
      for (let i = start; i < children.length; i++) {
        unmount(children[i], parentComponent, parentSuspense, doRemove, optimized);
      }
    };
    const getNextHostNode = (vnode) => {
      if (vnode.shapeFlag & 6) {
        return getNextHostNode(vnode.component.subTree);
      }
      if (vnode.shapeFlag & 128) {
        return vnode.suspense.next();
      }
      const el = hostNextSibling(vnode.anchor || vnode.el);
      const teleportEnd = el && el[TeleportEndKey];
      return teleportEnd ? hostNextSibling(teleportEnd) : el;
    };
    const render = (vnode, container, namespace) => {
      const minUid = vnode && container._vnode ? void 0 : vnode && vnode.component ? vnode.component.uid : getNextUid();
      flushOnAppMount(() => {
        if (vnode == null) {
          if (container._vnode) {
            unmount(container._vnode, null, null, true);
          }
        } else {
          patch(
            container._vnode || null,
            vnode,
            container,
            null,
            null,
            null,
            namespace
          );
        }
        container._vnode = vnode;
      }, minUid);
    };
    const internals = {
      p: patch,
      um: unmount,
      m: move,
      r: remove2,
      mt: mountComponent,
      mc: mountChildren,
      pc: patchChildren,
      pbc: patchBlockChildren,
      n: getNextHostNode,
      o: options
    };
    let hydrate;
    return {
      render,
      hydrate,
      createApp: createAppAPI(render)
    };
  }
  function resolveChildrenNamespace({ type, props }, currentNamespace) {
    return currentNamespace === "svg" && type === "foreignObject" || currentNamespace === "mathml" && type === "annotation-xml" && props && props.encoding && props.encoding.includes("html") ? void 0 : currentNamespace;
  }
  function toggleRecurse({ effect: effect2, job }, allowed) {
    if (allowed) {
      effect2.flags |= 32;
      job.flags |= 4;
    } else {
      effect2.flags &= -33;
      job.flags &= -5;
    }
  }
  function needTransition(parentSuspense, transition) {
    return (!parentSuspense || parentSuspense && !parentSuspense.pendingBranch) && transition && !transition.persisted;
  }
  function traverseStaticChildren(n1, n2, shallow = false) {
    const ch1 = n1.children;
    const ch2 = n2.children;
    if (isArray(ch1) && isArray(ch2)) {
      for (let i = 0; i < ch1.length; i++) {
        const c1 = ch1[i];
        let c2 = ch2[i];
        if (c2.shapeFlag & 1 && !c2.dynamicChildren) {
          if (c2.patchFlag <= 0 || c2.patchFlag === 32) {
            c2 = ch2[i] = cloneIfMounted(ch2[i]);
            c2.el = c1.el;
          }
          if (!shallow && c2.patchFlag !== -2)
            traverseStaticChildren(c1, c2);
        }
        if (c2.type === Text) {
          if (c2.patchFlag === -1) {
            c2 = ch2[i] = cloneIfMounted(c2);
          }
          c2.el = c1.el;
        }
        if (c2.type === Static) {
          c2 = ch2[i] = cloneIfMounted(c2);
          c2.el = c1.el;
          c2.anchor = c1.anchor;
        }
        if (c2.type === Comment && !c2.el) {
          c2.el = c1.el;
        }
      }
    }
  }
  function getSequence(arr) {
    const p2 = arr.slice();
    const result = [0];
    let i, j, u, v, c;
    const len = arr.length;
    for (i = 0; i < len; i++) {
      const arrI = arr[i];
      if (arrI !== 0) {
        j = result[result.length - 1];
        if (arr[j] < arrI) {
          p2[i] = j;
          result.push(i);
          continue;
        }
        u = 0;
        v = result.length - 1;
        while (u < v) {
          c = u + v >> 1;
          if (arr[result[c]] < arrI) {
            u = c + 1;
          } else {
            v = c;
          }
        }
        if (arrI < arr[result[u]]) {
          if (u > 0) {
            p2[i] = result[u - 1];
          }
          result[u] = i;
        }
      }
    }
    u = result.length;
    v = result[u - 1];
    while (u-- > 0) {
      result[u] = v;
      v = p2[v];
    }
    return result;
  }
  function locateUnresolvedAsyncRoot(instance) {
    const subComponent = instance.subTree.component;
    if (subComponent) {
      if (subComponent.asyncDep && !subComponent.asyncResolved) {
        return subComponent;
      } else {
        return locateUnresolvedAsyncRoot(subComponent);
      }
    }
  }
  function invalidateMount(hooks) {
    if (hooks) {
      for (let i = 0; i < hooks.length; i++)
        hooks[i].flags |= 8;
    }
  }
  function resolveAsyncComponentPlaceholder(anchorVnode) {
    if (anchorVnode.placeholder) {
      return anchorVnode.placeholder;
    }
    const instance = anchorVnode.component;
    if (instance) {
      return resolveAsyncComponentPlaceholder(instance.subTree);
    }
    const suspense = anchorVnode.suspense;
    if (suspense && suspense.activeBranch) {
      return resolveAsyncComponentPlaceholder(suspense.activeBranch);
    }
    return null;
  }
  const isSuspense = (type) => type.__isSuspense;
  const deferredEnterKey = /* @__PURE__ */ Symbol("_deferredEnter");
  function queueEffectWithSuspense(fn, suspense) {
    if (suspense && suspense.pendingBranch) {
      if (isArray(fn)) {
        suspense.effects.push(...fn);
      } else {
        suspense.effects.push(fn);
      }
    } else {
      queuePostFlushCb(fn);
    }
  }
  const Fragment = /* @__PURE__ */ Symbol.for("v-fgt");
  const Text = /* @__PURE__ */ Symbol.for("v-txt");
  const Comment = /* @__PURE__ */ Symbol.for("v-cmt");
  const Static = /* @__PURE__ */ Symbol.for("v-stc");
  const blockStack = [];
  let currentBlock = null;
  function openBlock(disableTracking = false) {
    blockStack.push(currentBlock = disableTracking ? null : []);
  }
  function closeBlock() {
    blockStack.pop();
    currentBlock = blockStack[blockStack.length - 1] || null;
  }
  let isBlockTreeEnabled = 1;
  function setBlockTracking(value, inVOnce = false) {
    isBlockTreeEnabled += value;
    if (value < 0 && currentBlock && inVOnce) {
      currentBlock.hasOnce = true;
    }
  }
  function setupBlock(vnode) {
    vnode.dynamicChildren = isBlockTreeEnabled > 0 ? currentBlock || EMPTY_ARR : null;
    closeBlock();
    if (isBlockTreeEnabled > 0 && currentBlock) {
      currentBlock.push(vnode);
    }
    return vnode;
  }
  function createElementBlock(type, props, children, patchFlag, dynamicProps, shapeFlag) {
    return setupBlock(
      createBaseVNode(
        type,
        props,
        children,
        patchFlag,
        dynamicProps,
        shapeFlag,
        true
      )
    );
  }
  function createBlock(type, props, children, patchFlag, dynamicProps) {
    return setupBlock(
      createVNode(
        type,
        props,
        children,
        patchFlag,
        dynamicProps,
        true
      )
    );
  }
  function isVNode(value) {
    return value ? value.__v_isVNode === true : false;
  }
  function isSameVNodeType(n1, n2) {
    return n1.type === n2.type && n1.key === n2.key;
  }
  const normalizeKey = ({ key }) => key != null ? key : null;
  const normalizeRef = ({
    ref: ref3,
    ref_key,
    ref_for
  }) => {
    if (typeof ref3 === "number") {
      ref3 = "" + ref3;
    }
    return ref3 != null ? isString(ref3) || /* @__PURE__ */ isRef(ref3) || isFunction(ref3) ? { i: currentRenderingInstance, r: ref3, k: ref_key, f: !!ref_for } : ref3 : null;
  };
  function createBaseVNode(type, props = null, children = null, patchFlag = 0, dynamicProps = null, shapeFlag = type === Fragment ? 0 : 1, isBlockNode = false, needFullChildrenNormalization = false) {
    const vnode = {
      __v_isVNode: true,
      __v_skip: true,
      type,
      props,
      key: props && normalizeKey(props),
      ref: props && normalizeRef(props),
      scopeId: currentScopeId,
      slotScopeIds: null,
      children,
      component: null,
      suspense: null,
      ssContent: null,
      ssFallback: null,
      dirs: null,
      transition: null,
      el: null,
      anchor: null,
      target: null,
      targetStart: null,
      targetAnchor: null,
      staticCount: 0,
      shapeFlag,
      patchFlag,
      dynamicProps,
      dynamicChildren: null,
      appContext: null,
      ctx: currentRenderingInstance
    };
    if (needFullChildrenNormalization) {
      normalizeChildren(vnode, children);
      if (shapeFlag & 128) {
        type.normalize(vnode);
      }
    } else if (children) {
      vnode.shapeFlag |= isString(children) ? 8 : 16;
    }
    if (isBlockTreeEnabled > 0 && // avoid a block node from tracking itself
    !isBlockNode && // has current parent block
    currentBlock && // presence of a patch flag indicates this node needs patching on updates.
    // component nodes also should always be patched, because even if the
    // component doesn't need to update, it needs to persist the instance on to
    // the next vnode so that it can be properly unmounted later.
    (vnode.patchFlag > 0 || shapeFlag & 6) && // the EVENTS flag is only for hydration and if it is the only flag, the
    // vnode should not be considered dynamic due to handler caching.
    vnode.patchFlag !== 32) {
      currentBlock.push(vnode);
    }
    return vnode;
  }
  const createVNode = _createVNode;
  function _createVNode(type, props = null, children = null, patchFlag = 0, dynamicProps = null, isBlockNode = false) {
    if (!type || type === NULL_DYNAMIC_COMPONENT) {
      type = Comment;
    }
    if (isVNode(type)) {
      const cloned = cloneVNode(
        type,
        props,
        true
        /* mergeRef: true */
      );
      if (children) {
        normalizeChildren(cloned, children);
      }
      if (isBlockTreeEnabled > 0 && !isBlockNode && currentBlock) {
        const index = cloned.shapeFlag & 6 ? currentBlock.indexOf(type) : -1;
        if (index > -1) {
          currentBlock[index] = cloned;
        } else {
          currentBlock.push(cloned);
        }
      }
      cloned.patchFlag = -2;
      return cloned;
    }
    if (isClassComponent(type)) {
      type = type.__vccOpts;
    }
    if (props) {
      props = guardReactiveProps(props);
      let { class: klass, style } = props;
      if (klass && !isString(klass)) {
        props.class = normalizeClass(klass);
      }
      if (isObject(style)) {
        if (/* @__PURE__ */ isProxy(style) && !isArray(style)) {
          style = extend({}, style);
        }
        props.style = normalizeStyle(style);
      }
    }
    const shapeFlag = isString(type) ? 1 : isSuspense(type) ? 128 : isTeleport(type) ? 64 : isObject(type) ? 4 : isFunction(type) ? 2 : 0;
    return createBaseVNode(
      type,
      props,
      children,
      patchFlag,
      dynamicProps,
      shapeFlag,
      isBlockNode,
      true
    );
  }
  function guardReactiveProps(props) {
    if (!props) return null;
    if (/* @__PURE__ */ isProxy(props)) return extend({}, props);
    return isInternalObject(props) ? extend({}, props[rawAttrsKey] || props) : props;
  }
  function cloneVNode(vnode, extraProps, mergeRef = false, cloneTransition = false) {
    const { props, ref: ref3, patchFlag, children, transition } = vnode;
    const mergedProps = extraProps ? mergeProps(props || {}, extraProps) : props;
    const cloned = {
      __v_isVNode: true,
      __v_skip: true,
      type: vnode.type,
      props: mergedProps,
      key: mergedProps && normalizeKey(mergedProps),
      ref: extraProps && extraProps.ref ? (
        // #2078 in the case of <component :is="vnode" ref="extra"/>
        // if the vnode itself already has a ref, cloneVNode will need to merge
        // the refs so the single vnode can be set on multiple refs
        mergeRef && ref3 ? isArray(ref3) ? ref3.concat(normalizeRef(extraProps)) : [ref3, normalizeRef(extraProps)] : normalizeRef(extraProps)
      ) : ref3,
      scopeId: vnode.scopeId,
      slotScopeIds: vnode.slotScopeIds,
      children,
      target: vnode.target,
      targetStart: vnode.targetStart,
      targetAnchor: vnode.targetAnchor,
      staticCount: vnode.staticCount,
      shapeFlag: vnode.shapeFlag,
      // if the vnode is cloned with extra props, we can no longer assume its
      // existing patch flag to be reliable and need to add the FULL_PROPS flag.
      // note: preserve flag for fragments since they use the flag for children
      // fast paths only.
      patchFlag: extraProps && vnode.type !== Fragment ? patchFlag === -1 ? 16 : patchFlag | 16 : patchFlag,
      dynamicProps: vnode.dynamicProps,
      dynamicChildren: vnode.dynamicChildren,
      appContext: vnode.appContext,
      dirs: vnode.dirs,
      transition,
      // These should technically only be non-null on mounted VNodes. However,
      // they *should* be copied for kept-alive vnodes. So we just always copy
      // them since them being non-null during a mount doesn't affect the logic as
      // they will simply be overwritten.
      component: vnode.component,
      suspense: vnode.suspense,
      ssContent: vnode.ssContent && cloneVNode(vnode.ssContent),
      ssFallback: vnode.ssFallback && cloneVNode(vnode.ssFallback),
      placeholder: vnode.placeholder,
      el: vnode.el,
      anchor: vnode.anchor,
      ctx: vnode.ctx,
      ce: vnode.ce,
      cacheIndex: vnode.cacheIndex
    };
    if (transition && cloneTransition) {
      setTransitionHooks(
        cloned,
        transition.clone(cloned)
      );
    }
    return cloned;
  }
  function createTextVNode(text = " ", flag = 0) {
    return createVNode(Text, null, text, flag);
  }
  function createCommentVNode(text = "", asBlock = false) {
    return asBlock ? (openBlock(), createBlock(Comment, null, text)) : createVNode(Comment, null, text);
  }
  function normalizeVNode(child) {
    if (child == null || typeof child === "boolean") {
      return createVNode(Comment);
    } else if (isArray(child)) {
      return createVNode(
        Fragment,
        null,
        // #3666, avoid reference pollution when reusing vnode
        child.slice()
      );
    } else if (isVNode(child)) {
      return cloneIfMounted(child);
    } else {
      return createVNode(Text, null, String(child));
    }
  }
  function cloneIfMounted(child) {
    return child.el === null && child.patchFlag !== -1 || child.memo ? child : cloneVNode(child);
  }
  function normalizeChildren(vnode, children) {
    let type = 0;
    const { shapeFlag } = vnode;
    if (children == null) {
      children = null;
    } else if (isArray(children)) {
      type = 16;
    } else if (typeof children === "object") {
      if (shapeFlag & (1 | 64)) {
        const slot = children.default;
        if (slot) {
          slot._c && (slot._d = false);
          normalizeChildren(vnode, slot());
          slot._c && (slot._d = true);
        }
        return;
      } else {
        type = 32;
        const slotFlag = children._;
        if (!slotFlag && !isInternalObject(children)) {
          children._ctx = currentRenderingInstance;
        } else if (slotFlag === 3 && currentRenderingInstance) {
          if (currentRenderingInstance.slots._ === 1) {
            children._ = 1;
          } else {
            children._ = 2;
            vnode.patchFlag |= 1024;
          }
        }
      }
    } else if (isFunction(children)) {
      if (shapeFlag & (1 | 64)) {
        normalizeChildren(vnode, { default: children });
        return;
      }
      children = { default: children, _ctx: currentRenderingInstance };
      type = 32;
    } else {
      children = String(children);
      if (shapeFlag & 64) {
        type = 16;
        children = [createTextVNode(children)];
      } else {
        type = 8;
      }
    }
    vnode.children = children;
    vnode.shapeFlag |= type;
  }
  function mergeProps(...args) {
    const ret = {};
    for (let i = 0; i < args.length; i++) {
      const toMerge = args[i];
      for (const key in toMerge) {
        if (key === "class") {
          if (ret.class !== toMerge.class) {
            ret.class = normalizeClass([ret.class, toMerge.class]);
          }
        } else if (key === "style") {
          ret.style = normalizeStyle([ret.style, toMerge.style]);
        } else if (isOn(key)) {
          const existing = ret[key];
          const incoming = toMerge[key];
          if (incoming && existing !== incoming && !(isArray(existing) && existing.includes(incoming))) {
            ret[key] = existing ? [].concat(existing, incoming) : incoming;
          } else if (incoming == null && existing == null && // mergeProps({ 'onUpdate:modelValue': undefined }) should not retain
          // the model listener.
          !isModelListener(key)) {
            ret[key] = incoming;
          }
        } else if (key !== "") {
          ret[key] = toMerge[key];
        }
      }
    }
    return ret;
  }
  function invokeVNodeHook(hook, instance, vnode, prevVNode = null) {
    callWithAsyncErrorHandling(hook, instance, 7, [
      vnode,
      prevVNode
    ]);
  }
  const emptyAppContext = /* @__PURE__ */ createAppContext();
  let uid = 0;
  function getNextUid() {
    return uid;
  }
  function createComponentInstance(vnode, parent, suspense) {
    const type = vnode.type;
    const appContext = (parent ? parent.appContext : vnode.appContext) || emptyAppContext;
    const instance = {
      uid: uid++,
      vnode,
      type,
      parent,
      appContext,
      root: null,
      // to be immediately set
      next: null,
      subTree: null,
      // will be set synchronously right after creation
      effect: null,
      update: null,
      // will be set synchronously right after creation
      job: null,
      scope: new EffectScope(
        true
        /* detached */
      ),
      render: null,
      proxy: null,
      exposed: null,
      exposeProxy: null,
      withProxy: null,
      provides: parent ? parent.provides : Object.create(appContext.provides),
      ids: parent ? parent.ids : ["", 0, 0],
      accessCache: null,
      renderCache: [],
      // local resolved assets
      components: null,
      directives: null,
      // resolved props and emits options
      propsOptions: normalizePropsOptions(type, appContext),
      emitsOptions: normalizeEmitsOptions(type, appContext),
      // emit
      emit: null,
      // to be set immediately
      emitted: null,
      // props default value
      propsDefaults: EMPTY_OBJ,
      // inheritAttrs
      inheritAttrs: type.inheritAttrs,
      // state
      ctx: EMPTY_OBJ,
      data: EMPTY_OBJ,
      props: EMPTY_OBJ,
      attrs: EMPTY_OBJ,
      slots: EMPTY_OBJ,
      refs: EMPTY_OBJ,
      setupState: EMPTY_OBJ,
      setupContext: null,
      // suspense related
      suspense,
      suspenseId: suspense ? suspense.pendingId : 0,
      asyncDep: null,
      asyncResolved: false,
      // lifecycle hooks
      // not using enums here because it results in computed properties
      isMounted: false,
      isUnmounted: false,
      isDeactivated: false,
      bc: null,
      c: null,
      bm: null,
      m: null,
      bu: null,
      u: null,
      um: null,
      bum: null,
      da: null,
      a: null,
      rtg: null,
      rtc: null,
      ec: null,
      sp: null
    };
    {
      instance.ctx = { _: instance };
    }
    instance.root = parent ? parent.root : instance;
    instance.emit = emit.bind(null, instance);
    if (vnode.ce) {
      vnode.ce(instance);
    }
    return instance;
  }
  let currentInstance = null;
  const getCurrentInstance = () => currentInstance || currentRenderingInstance;
  let internalSetCurrentInstance;
  let setInSSRSetupState;
  {
    const g = getGlobalThis();
    const registerGlobalSetter = (key, setter) => {
      let setters;
      if (!(setters = g[key])) setters = g[key] = [];
      setters.push(setter);
      return (v) => {
        if (setters.length > 1) setters.forEach((set) => set(v));
        else setters[0](v);
      };
    };
    internalSetCurrentInstance = registerGlobalSetter(
      `__VUE_INSTANCE_SETTERS__`,
      (v) => currentInstance = v
    );
    setInSSRSetupState = registerGlobalSetter(
      `__VUE_SSR_SETTERS__`,
      (v) => isInSSRComponentSetup = v
    );
  }
  const setCurrentInstance = (instance) => {
    const prev = currentInstance;
    internalSetCurrentInstance(instance);
    instance.scope.on();
    return () => {
      instance.scope.off();
      internalSetCurrentInstance(prev);
    };
  };
  const unsetCurrentInstance = () => {
    currentInstance && currentInstance.scope.off();
    internalSetCurrentInstance(null);
  };
  function isStatefulComponent(instance) {
    return instance.vnode.shapeFlag & 4;
  }
  let isInSSRComponentSetup = false;
  function setupComponent(instance, isSSR = false, optimized = false) {
    isSSR && setInSSRSetupState(isSSR);
    const { props, children } = instance.vnode;
    const isStateful = isStatefulComponent(instance);
    initProps(instance, props, isStateful, isSSR);
    initSlots(instance, children, optimized || isSSR);
    const setupResult = isStateful ? setupStatefulComponent(instance, isSSR) : void 0;
    isSSR && setInSSRSetupState(false);
    return setupResult;
  }
  function setupStatefulComponent(instance, isSSR) {
    const Component = instance.type;
    instance.accessCache = /* @__PURE__ */ Object.create(null);
    instance.proxy = new Proxy(instance.ctx, PublicInstanceProxyHandlers);
    const { setup } = Component;
    if (setup) {
      pauseTracking();
      const setupContext = instance.setupContext = setup.length > 1 ? createSetupContext(instance) : null;
      const reset = setCurrentInstance(instance);
      const setupResult = callWithErrorHandling(
        setup,
        instance,
        0,
        [
          instance.props,
          setupContext
        ]
      );
      const isAsyncSetup = isPromise(setupResult);
      resetTracking();
      reset();
      if ((isAsyncSetup || instance.sp) && !isAsyncWrapper(instance)) {
        markAsyncBoundary(instance);
      }
      if (isAsyncSetup) {
        setupResult.then(unsetCurrentInstance, unsetCurrentInstance);
        if (isSSR) {
          return setupResult.then((resolvedResult) => {
            setInSSRSetupState(true);
            try {
              handleSetupResult(instance, resolvedResult, isSSR);
            } finally {
              setInSSRSetupState(false);
            }
          }).catch((e) => {
            handleError(e, instance, 0, void 0, true);
            instance.ssrRender = (_, push) => push("<!---->");
          });
        } else {
          instance.asyncDep = setupResult;
        }
      } else {
        handleSetupResult(instance, setupResult);
      }
    } else {
      finishComponentSetup(instance);
    }
  }
  function handleSetupResult(instance, setupResult, isSSR) {
    if (isFunction(setupResult)) {
      if (instance.type.__ssrInlineRender) {
        instance.ssrRender = setupResult;
      } else {
        instance.render = setupResult;
      }
    } else if (isObject(setupResult)) {
      instance.setupState = proxyRefs(setupResult);
    } else ;
    finishComponentSetup(instance);
  }
  function finishComponentSetup(instance, isSSR, skipOptions) {
    const Component = instance.type;
    if (!instance.render) {
      instance.render = Component.render || NOOP;
    }
    {
      const reset = setCurrentInstance(instance);
      pauseTracking();
      try {
        applyOptions(instance);
      } finally {
        resetTracking();
        reset();
      }
    }
  }
  const rawAttrsKey = /* @__PURE__ */ Symbol();
  const attrsProxyHandlers = {
    get(target, key) {
      track(target, "get", "");
      return key === rawAttrsKey ? target : target[key];
    }
  };
  function createSetupContext(instance) {
    const expose = (exposed) => {
      instance.exposed = exposed || {};
    };
    {
      return {
        attrs: new Proxy(instance.attrs, attrsProxyHandlers),
        slots: instance.slots,
        emit: instance.emit,
        expose
      };
    }
  }
  function getComponentPublicInstance(instance) {
    if (instance.exposed) {
      return instance.exposeProxy || (instance.exposeProxy = new Proxy(proxyRefs(markRaw(instance.exposed)), {
        get(target, key) {
          if (key in target) {
            return target[key];
          } else if (key in publicPropertiesMap) {
            return publicPropertiesMap[key](instance);
          }
        },
        has(target, key) {
          return key in target || key in publicPropertiesMap;
        }
      }));
    } else {
      return instance.proxy;
    }
  }
  const classifyRE = /(?:^|[-_])\w/g;
  const classify = (str) => str.replace(classifyRE, (c) => c.toUpperCase()).replace(/[-_]/g, "");
  function getComponentName(Component, includeInferred = true) {
    return isFunction(Component) ? Component.displayName || Component.name : Component.name || includeInferred && Component.__name;
  }
  function formatComponentName(instance, Component, isRoot = false) {
    let name = getComponentName(Component);
    if (!name && Component.__file) {
      const match = Component.__file.match(/([^/\\]+)\.\w+$/);
      if (match) {
        name = match[1];
      }
    }
    if (!name && instance) {
      const inferFromRegistry = (registry) => {
        for (const key in registry) {
          if (registry[key] === Component) {
            return key;
          }
        }
      };
      name = inferFromRegistry(instance.components) || instance.parent && inferFromRegistry(
        instance.parent.type.components
      ) || inferFromRegistry(instance.appContext.components);
    }
    return name ? classify(name) : isRoot ? `App` : `Anonymous`;
  }
  function isClassComponent(value) {
    return isFunction(value) && "__vccOpts" in value;
  }
  const computed = (getterOrOptions, debugOptions) => {
    const c = /* @__PURE__ */ computed$1(getterOrOptions, debugOptions, isInSSRComponentSetup);
    return c;
  };
  function h(type, propsOrChildren, children) {
    try {
      setBlockTracking(-1);
      const l = arguments.length;
      if (l === 2) {
        if (isObject(propsOrChildren) && !isArray(propsOrChildren)) {
          if (isVNode(propsOrChildren)) {
            return createVNode(type, null, [propsOrChildren]);
          }
          return createVNode(type, propsOrChildren);
        } else {
          return createVNode(type, null, propsOrChildren);
        }
      } else {
        if (l > 3) {
          children = Array.prototype.slice.call(arguments, 2);
        } else if (l === 3 && isVNode(children)) {
          children = [children];
        }
        return createVNode(type, propsOrChildren, children);
      }
    } finally {
      setBlockTracking(1);
    }
  }
  const version$1 = "3.5.48";
  let policy = void 0;
  const tt = typeof window !== "undefined" && window.trustedTypes;
  if (tt) {
    try {
      policy = /* @__PURE__ */ tt.createPolicy("vue", {
        createHTML: (val) => val
      });
    } catch (e) {
    }
  }
  const unsafeToTrustedHTML = policy ? (val) => policy.createHTML(val) : (val) => val;
  const svgNS = "http://www.w3.org/2000/svg";
  const mathmlNS = "http://www.w3.org/1998/Math/MathML";
  const doc = typeof document !== "undefined" ? document : null;
  const templateContainer = doc && /* @__PURE__ */ doc.createElement("template");
  const nodeOps = {
    insert: (child, parent, anchor) => {
      parent.insertBefore(child, anchor || null);
    },
    remove: (child) => {
      const parent = child.parentNode;
      if (parent) {
        parent.removeChild(child);
      }
    },
    createElement: (tag, namespace, is, props) => {
      const el = namespace === "svg" ? doc.createElementNS(svgNS, tag) : namespace === "mathml" ? doc.createElementNS(mathmlNS, tag) : is ? doc.createElement(tag, { is }) : doc.createElement(tag);
      if (tag === "select" && props && props.multiple != null) {
        el.setAttribute("multiple", props.multiple);
      }
      return el;
    },
    createText: (text) => doc.createTextNode(text),
    createComment: (text) => doc.createComment(text),
    setText: (node, text) => {
      node.nodeValue = text;
    },
    setElementText: (el, text) => {
      el.textContent = text;
    },
    parentNode: (node) => node.parentNode,
    nextSibling: (node) => node.nextSibling,
    querySelector: (selector) => doc.querySelector(selector),
    setScopeId(el, id) {
      el.setAttribute(id, "");
    },
    // __UNSAFE__
    // Reason: innerHTML.
    // Static content here can only come from compiled templates.
    // As long as the user only uses trusted templates, this is safe.
    insertStaticContent(content, parent, anchor, namespace, start, end) {
      const before = anchor ? anchor.previousSibling : parent.lastChild;
      if (start && (start === end || start.nextSibling)) {
        while (true) {
          parent.insertBefore(start.cloneNode(true), anchor);
          if (start === end || !(start = start.nextSibling)) break;
        }
      } else {
        templateContainer.innerHTML = unsafeToTrustedHTML(
          namespace === "svg" ? `<svg>${content}</svg>` : namespace === "mathml" ? `<math>${content}</math>` : content
        );
        const template = templateContainer.content;
        if (namespace === "svg" || namespace === "mathml") {
          const wrapper = template.firstChild;
          while (wrapper.firstChild) {
            template.appendChild(wrapper.firstChild);
          }
          template.removeChild(wrapper);
        }
        parent.insertBefore(template, anchor);
      }
      return [
        // first
        before ? before.nextSibling : parent.firstChild,
        // last
        anchor ? anchor.previousSibling : parent.lastChild
      ];
    }
  };
  const TRANSITION = "transition";
  const ANIMATION = "animation";
  const vtcKey = /* @__PURE__ */ Symbol("_vtc");
  const DOMTransitionPropsValidators = {
    name: String,
    type: String,
    css: {
      type: Boolean,
      default: true
    },
    duration: [String, Number, Object],
    enterFromClass: String,
    enterActiveClass: String,
    enterToClass: String,
    appearFromClass: String,
    appearActiveClass: String,
    appearToClass: String,
    leaveFromClass: String,
    leaveActiveClass: String,
    leaveToClass: String
  };
  const TransitionPropsValidators = /* @__PURE__ */ extend(
    {},
    BaseTransitionPropsValidators,
    DOMTransitionPropsValidators
  );
  const decorate$1 = (t) => {
    t.displayName = "Transition";
    t.props = TransitionPropsValidators;
    return t;
  };
  const Transition = /* @__PURE__ */ decorate$1(
    (props, { slots }) => h(BaseTransition, resolveTransitionProps(props), slots)
  );
  const callHook = (hook, args = []) => {
    if (isArray(hook)) {
      hook.forEach((h2) => h2(...args));
    } else if (hook) {
      hook(...args);
    }
  };
  const hasExplicitCallback = (hook) => {
    return hook ? isArray(hook) ? hook.some((h2) => h2.length > 1) : hook.length > 1 : false;
  };
  function resolveTransitionProps(rawProps) {
    const baseProps = {};
    for (const key in rawProps) {
      if (!(key in DOMTransitionPropsValidators)) {
        baseProps[key] = rawProps[key];
      }
    }
    if (rawProps.css === false) {
      return baseProps;
    }
    const {
      name = "v",
      type,
      duration,
      enterFromClass = `${name}-enter-from`,
      enterActiveClass = `${name}-enter-active`,
      enterToClass = `${name}-enter-to`,
      appearFromClass = enterFromClass,
      appearActiveClass = enterActiveClass,
      appearToClass = enterToClass,
      leaveFromClass = `${name}-leave-from`,
      leaveActiveClass = `${name}-leave-active`,
      leaveToClass = `${name}-leave-to`
    } = rawProps;
    const durations = normalizeDuration(duration);
    const enterDuration = durations && durations[0];
    const leaveDuration = durations && durations[1];
    const {
      onBeforeEnter,
      onEnter,
      onEnterCancelled,
      onLeave,
      onLeaveCancelled,
      onBeforeAppear = onBeforeEnter,
      onAppear = onEnter,
      onAppearCancelled = onEnterCancelled
    } = baseProps;
    const finishEnter = (el, isAppear, done, isCancelled) => {
      el._enterResolve = void 0;
      el._enterCancelled = isCancelled;
      removeTransitionClass(el, isAppear ? appearToClass : enterToClass);
      removeTransitionClass(el, isAppear ? appearActiveClass : enterActiveClass);
      done && done();
    };
    const finishLeave = (el, done) => {
      el._leaveResolve = void 0;
      el._isLeaving = false;
      removeTransitionClass(el, leaveFromClass);
      removeTransitionClass(el, leaveToClass);
      removeTransitionClass(el, leaveActiveClass);
      done && done();
    };
    const makeEnterHook = (isAppear) => {
      return (el, done) => {
        const hook = isAppear ? onAppear : onEnter;
        const resolve = () => {
          if (el._enterResolve === resolve) {
            finishEnter(el, isAppear, done);
          }
        };
        el._enterResolve = resolve;
        callHook(hook, [el, resolve]);
        nextFrame(() => {
          removeTransitionClass(el, isAppear ? appearFromClass : enterFromClass);
          if (el._enterResolve !== resolve) {
            return;
          }
          addTransitionClass(el, isAppear ? appearToClass : enterToClass);
          if (!hasExplicitCallback(hook)) {
            whenTransitionEnds(el, type, enterDuration, resolve);
          }
        });
      };
    };
    return extend(baseProps, {
      onBeforeEnter(el) {
        callHook(onBeforeEnter, [el]);
        addTransitionClass(el, enterFromClass);
        addTransitionClass(el, enterActiveClass);
      },
      onBeforeAppear(el) {
        callHook(onBeforeAppear, [el]);
        addTransitionClass(el, appearFromClass);
        addTransitionClass(el, appearActiveClass);
      },
      onEnter: makeEnterHook(false),
      onAppear: makeEnterHook(true),
      onLeave(el, done) {
        el._isLeaving = true;
        const resolve = () => {
          if (el._leaveResolve === resolve) {
            finishLeave(el, done);
          }
        };
        el._leaveResolve = resolve;
        addTransitionClass(el, leaveFromClass);
        if (!el._enterCancelled) {
          forceReflow(el);
          addTransitionClass(el, leaveActiveClass);
        } else {
          addTransitionClass(el, leaveActiveClass);
          forceReflow(el);
        }
        nextFrame(() => {
          if (el._leaveResolve !== resolve) {
            return;
          }
          removeTransitionClass(el, leaveFromClass);
          addTransitionClass(el, leaveToClass);
          if (!hasExplicitCallback(onLeave)) {
            whenTransitionEnds(el, type, leaveDuration, resolve);
          }
        });
        callHook(onLeave, [el, resolve]);
      },
      onEnterCancelled(el) {
        finishEnter(el, false, void 0, true);
        callHook(onEnterCancelled, [el]);
      },
      onAppearCancelled(el) {
        finishEnter(el, true, void 0, true);
        callHook(onAppearCancelled, [el]);
      },
      onLeaveCancelled(el) {
        finishLeave(el);
        callHook(onLeaveCancelled, [el]);
      }
    });
  }
  function normalizeDuration(duration) {
    if (duration == null) {
      return null;
    } else if (isObject(duration)) {
      return [NumberOf(duration.enter), NumberOf(duration.leave)];
    } else {
      const n = NumberOf(duration);
      return [n, n];
    }
  }
  function NumberOf(val) {
    const res = toNumber(val);
    return res;
  }
  function addTransitionClass(el, cls) {
    cls.split(/\s+/).forEach((c) => c && el.classList.add(c));
    (el[vtcKey] || (el[vtcKey] = /* @__PURE__ */ new Set())).add(cls);
  }
  function removeTransitionClass(el, cls) {
    cls.split(/\s+/).forEach((c) => c && el.classList.remove(c));
    const _vtc = el[vtcKey];
    if (_vtc) {
      _vtc.delete(cls);
      if (!_vtc.size) {
        el[vtcKey] = void 0;
      }
    }
  }
  function nextFrame(cb) {
    requestAnimationFrame(() => {
      requestAnimationFrame(cb);
    });
  }
  let endId = 0;
  function whenTransitionEnds(el, expectedType, explicitTimeout, resolve) {
    const id = el._endId = ++endId;
    const resolveIfNotStale = () => {
      if (id === el._endId) {
        resolve();
      }
    };
    if (explicitTimeout != null) {
      return setTimeout(resolveIfNotStale, explicitTimeout);
    }
    const { type, timeout, propCount } = getTransitionInfo(el, expectedType);
    if (!type) {
      return resolve();
    }
    const endEvent = type + "end";
    let ended = 0;
    const end = () => {
      el.removeEventListener(endEvent, onEnd);
      resolveIfNotStale();
    };
    const onEnd = (e) => {
      if (e.target === el && ++ended >= propCount) {
        end();
      }
    };
    setTimeout(() => {
      if (ended < propCount) {
        end();
      }
    }, timeout + 1);
    el.addEventListener(endEvent, onEnd);
  }
  function getTransitionInfo(el, expectedType) {
    const styles = window.getComputedStyle(el);
    const getStyleProperties = (key) => (styles[key] || "").split(", ");
    const transitionDelays = getStyleProperties(`${TRANSITION}Delay`);
    const transitionDurations = getStyleProperties(`${TRANSITION}Duration`);
    const transitionTimeout = getTimeout(transitionDelays, transitionDurations);
    const animationDelays = getStyleProperties(`${ANIMATION}Delay`);
    const animationDurations = getStyleProperties(`${ANIMATION}Duration`);
    const animationTimeout = getTimeout(animationDelays, animationDurations);
    let type = null;
    let timeout = 0;
    let propCount = 0;
    if (expectedType === TRANSITION) {
      if (transitionTimeout > 0) {
        type = TRANSITION;
        timeout = transitionTimeout;
        propCount = transitionDurations.length;
      }
    } else if (expectedType === ANIMATION) {
      if (animationTimeout > 0) {
        type = ANIMATION;
        timeout = animationTimeout;
        propCount = animationDurations.length;
      }
    } else {
      timeout = Math.max(transitionTimeout, animationTimeout);
      type = timeout > 0 ? transitionTimeout > animationTimeout ? TRANSITION : ANIMATION : null;
      propCount = type ? type === TRANSITION ? transitionDurations.length : animationDurations.length : 0;
    }
    const hasTransform = type === TRANSITION && /\b(?:transform|all)(?:,|$)/.test(
      getStyleProperties(`${TRANSITION}Property`).toString()
    );
    return {
      type,
      timeout,
      propCount,
      hasTransform
    };
  }
  function getTimeout(delays, durations) {
    while (delays.length < durations.length) {
      delays = delays.concat(delays);
    }
    return Math.max(...durations.map((d, i) => toMs(d) + toMs(delays[i])));
  }
  function toMs(s) {
    if (s === "auto") return 0;
    return Number(s.slice(0, -1).replace(",", ".")) * 1e3;
  }
  function forceReflow(el) {
    const targetDocument = el ? el.ownerDocument : document;
    return targetDocument.body.offsetHeight;
  }
  function patchClass(el, value, isSVG) {
    const transitionClasses = el[vtcKey];
    if (transitionClasses) {
      value = (value ? [value, ...transitionClasses] : [...transitionClasses]).join(" ");
    }
    if (value == null) {
      el.removeAttribute("class");
    } else if (isSVG) {
      el.setAttribute("class", value);
    } else {
      el.className = value;
    }
  }
  const vShowOriginalDisplay = /* @__PURE__ */ Symbol("_vod");
  const vShowHidden = /* @__PURE__ */ Symbol("_vsh");
  const CSS_VAR_TEXT = /* @__PURE__ */ Symbol("");
  const displayRE = /(?:^|;)\s*display\s*:/;
  function patchStyle(el, prev, next) {
    const style = el.style;
    const isCssString = isString(next);
    let hasControlledDisplay = false;
    if (next && !isCssString) {
      if (prev) {
        if (!isString(prev)) {
          for (const key in prev) {
            if (next[key] == null) {
              setStyle(style, key, "");
            }
          }
        } else {
          for (const prevStyle of prev.split(";")) {
            const key = prevStyle.slice(0, prevStyle.indexOf(":")).trim();
            if (next[key] == null) {
              setStyle(style, key, "");
            }
          }
        }
      }
      for (const key in next) {
        if (key === "display") {
          hasControlledDisplay = true;
        }
        const value = next[key];
        if (value != null) {
          if (!shouldPreserveTextareaResizeStyle(
            el,
            key,
            !isString(prev) && prev ? prev[key] : void 0,
            value
          )) {
            setStyle(style, key, value);
          }
        } else {
          setStyle(style, key, "");
        }
      }
    } else {
      if (isCssString) {
        if (prev !== next) {
          const cssVarText = style[CSS_VAR_TEXT];
          if (cssVarText) {
            next += ";" + cssVarText;
          }
          style.cssText = next;
          hasControlledDisplay = displayRE.test(next);
        }
      } else if (prev) {
        el.removeAttribute("style");
      }
    }
    if (vShowOriginalDisplay in el) {
      if (!isCssString || prev !== next) {
        el[vShowOriginalDisplay] = hasControlledDisplay ? style.display : "";
      }
      if (el[vShowHidden]) {
        style.display = "none";
      }
    }
  }
  const importantRE = /\s*!important$/;
  function setStyle(style, name, val) {
    if (isArray(val)) {
      val.forEach((v) => setStyle(style, name, v));
    } else {
      if (val == null) val = "";
      if (name.startsWith("--")) {
        if (importantRE.test(val)) {
          style.setProperty(name, val.replace(importantRE, ""), "important");
        } else {
          style.setProperty(name, val);
        }
      } else {
        const prefixed = autoPrefix(style, name);
        if (importantRE.test(val)) {
          style.setProperty(
            hyphenate(prefixed),
            val.replace(importantRE, ""),
            "important"
          );
        } else {
          style[prefixed] = val;
        }
      }
    }
  }
  const prefixes = ["Webkit", "Moz", "ms"];
  const prefixCache = {};
  function autoPrefix(style, rawName) {
    const cached = prefixCache[rawName];
    if (cached) {
      return cached;
    }
    let name = camelize(rawName);
    if (name !== "filter" && name in style) {
      return prefixCache[rawName] = name;
    }
    name = capitalize(name);
    for (let i = 0; i < prefixes.length; i++) {
      const prefixed = prefixes[i] + name;
      if (prefixed in style) {
        return prefixCache[rawName] = prefixed;
      }
    }
    return rawName;
  }
  function shouldPreserveTextareaResizeStyle(el, key, prev, next) {
    return el.tagName === "TEXTAREA" && (key === "width" || key === "height") && isString(next) && prev === next;
  }
  const xlinkNS = "http://www.w3.org/1999/xlink";
  function patchAttr(el, key, value, isSVG, instance, isBoolean = isSpecialBooleanAttr(key)) {
    if (isSVG && key.startsWith("xlink:")) {
      if (value == null) {
        el.removeAttributeNS(xlinkNS, key.slice(6, key.length));
      } else {
        el.setAttributeNS(xlinkNS, key, value);
      }
    } else {
      if (value == null || isBoolean && !includeBooleanAttr(value)) {
        el.removeAttribute(key);
      } else {
        el.setAttribute(
          key,
          isBoolean ? "" : isSymbol(value) ? String(value) : value
        );
      }
    }
  }
  function patchDOMProp(el, key, value, parentComponent, attrName) {
    if (key === "innerHTML" || key === "textContent") {
      if (value != null) {
        el[key] = key === "innerHTML" ? unsafeToTrustedHTML(value) : value;
      }
      return;
    }
    const tag = el.tagName;
    if (key === "value" && tag !== "PROGRESS" && // custom elements may use _value internally
    !tag.includes("-")) {
      const oldValue = tag === "OPTION" ? el.getAttribute("value") || "" : el.value;
      const newValue = value == null ? (
        // #11647: value should be set as empty string for null and undefined,
        // but <input type="checkbox"> should be set as 'on'.
        el.type === "checkbox" ? "on" : ""
      ) : String(value);
      if (oldValue !== newValue || !("_value" in el)) {
        el.value = newValue;
      }
      if (value == null) {
        el.removeAttribute(key);
      }
      el._value = value;
      return;
    }
    let needRemove = false;
    if (value === "" || value == null) {
      const type = typeof el[key];
      if (type === "boolean") {
        value = includeBooleanAttr(value);
      } else if (value == null && type === "string") {
        value = "";
        needRemove = true;
      } else if (type === "number") {
        value = 0;
        needRemove = true;
      }
    }
    try {
      el[key] = value;
    } catch (e) {
    }
    needRemove && el.removeAttribute(attrName || key);
  }
  function addEventListener(el, event, handler, options) {
    el.addEventListener(event, handler, options);
  }
  function removeEventListener(el, event, handler, options) {
    el.removeEventListener(event, handler, options);
  }
  const veiKey = /* @__PURE__ */ Symbol("_vei");
  function patchEvent(el, rawName, prevValue, nextValue, instance = null) {
    const invokers = el[veiKey] || (el[veiKey] = {});
    const existingInvoker = invokers[rawName];
    if (nextValue && existingInvoker) {
      existingInvoker.value = nextValue;
    } else {
      const [name, options] = parseName(rawName);
      if (nextValue) {
        const invoker = invokers[rawName] = createInvoker(
          nextValue,
          instance
        );
        addEventListener(el, name, invoker, options);
      } else if (existingInvoker) {
        removeEventListener(el, name, existingInvoker, options);
        invokers[rawName] = void 0;
      }
    }
  }
  const optionsModifierRE = /(Once|Passive|Capture)$/;
  const optionsModifierEventRE = /^on:?(?:Once|Passive|Capture)$/;
  function parseName(name) {
    let options;
    let m;
    while ((m = name.match(optionsModifierRE)) && !optionsModifierEventRE.test(name)) {
      if (!options) options = {};
      name = name.slice(0, name.length - m[1].length);
      options[m[1].toLowerCase()] = true;
    }
    const event = name[2] === ":" ? name.slice(3) : hyphenate(name.slice(2));
    return [event, options];
  }
  let cachedNow = 0;
  const p = /* @__PURE__ */ Promise.resolve();
  const getNow = () => cachedNow || (p.then(() => cachedNow = 0), cachedNow = Date.now());
  function createInvoker(initialValue, instance) {
    const invoker = (e) => {
      if (!e._vts) {
        e._vts = Date.now();
      } else if (e._vts <= invoker.attached) {
        return;
      }
      const value = invoker.value;
      if (isArray(value)) {
        const originalStop = e.stopImmediatePropagation;
        e.stopImmediatePropagation = () => {
          originalStop.call(e);
          e._stopped = true;
        };
        const handlers = value.slice();
        const args = [e];
        for (let i = 0; i < handlers.length; i++) {
          if (e._stopped) {
            break;
          }
          const handler = handlers[i];
          if (handler) {
            callWithAsyncErrorHandling(
              handler,
              instance,
              5,
              args
            );
          }
        }
      } else {
        callWithAsyncErrorHandling(
          value,
          instance,
          5,
          [e]
        );
      }
    };
    invoker.value = initialValue;
    invoker.attached = getNow();
    return invoker;
  }
  const isNativeOn = (key) => key.charCodeAt(0) === 111 && key.charCodeAt(1) === 110 && // lowercase letter
  key.charCodeAt(2) > 96 && key.charCodeAt(2) < 123;
  const patchProp = (el, key, prevValue, nextValue, namespace, parentComponent) => {
    const isSVG = namespace === "svg";
    if (key === "class") {
      patchClass(el, nextValue, isSVG);
    } else if (key === "style") {
      patchStyle(el, prevValue, nextValue);
    } else if (isOn(key)) {
      if (!isModelListener(key)) {
        patchEvent(el, key, prevValue, nextValue, parentComponent);
      }
    } else if (key[0] === "." ? (key = key.slice(1), true) : key[0] === "^" ? (key = key.slice(1), false) : shouldSetAsProp(el, key, nextValue, isSVG)) {
      patchDOMProp(el, key, nextValue);
      if (!el.tagName.includes("-") && (key === "value" || key === "checked" || key === "selected")) {
        patchAttr(el, key, nextValue, isSVG, parentComponent, key !== "value");
      }
    } else if (
      // #11081 force set props for possible async custom element
      el._isVueCE && // #12408 check if it's declared prop or it's async custom element
      (shouldSetAsPropForVueCE(el, key) || // @ts-expect-error _def is private
      el._def.__asyncLoader && (/[A-Z]/.test(key) || !isString(nextValue)))
    ) {
      patchDOMProp(el, camelize(key), nextValue, parentComponent, key);
    } else {
      if (key === "true-value") {
        el._trueValue = nextValue;
      } else if (key === "false-value") {
        el._falseValue = nextValue;
      }
      patchAttr(el, key, nextValue, isSVG);
    }
  };
  function shouldSetAsProp(el, key, value, isSVG) {
    if (isSVG) {
      if (key === "innerHTML" || key === "textContent") {
        return true;
      }
      if (key in el && isNativeOn(key) && isFunction(value)) {
        return true;
      }
      return false;
    }
    if (key === "spellcheck" || key === "draggable" || key === "translate" || key === "autocorrect") {
      return false;
    }
    if (key === "sandbox" && el.tagName === "IFRAME") {
      return false;
    }
    if (key === "form") {
      return false;
    }
    if (key === "list" && el.tagName === "INPUT") {
      return false;
    }
    if (key === "type" && el.tagName === "TEXTAREA") {
      return false;
    }
    if (key === "width" || key === "height") {
      const tag = el.tagName;
      if (tag === "IMG" || tag === "VIDEO" || tag === "CANVAS" || tag === "SOURCE") {
        return false;
      }
    }
    if (isNativeOn(key) && isString(value)) {
      return false;
    }
    return key in el;
  }
  function shouldSetAsPropForVueCE(el, key) {
    const props = (
      // @ts-expect-error _def is private
      el._def.props
    );
    if (!props) {
      return false;
    }
    const camelKey = camelize(key);
    return Array.isArray(props) ? props.some((prop) => camelize(prop) === camelKey) : Object.keys(props).some((prop) => camelize(prop) === camelKey);
  }
  const getModelAssigner = (vnode) => {
    const fn = vnode.props["onUpdate:modelValue"] || false;
    return isArray(fn) ? (value) => invokeArrayFns(fn, value) : fn;
  };
  function onCompositionStart(e) {
    e.target.composing = true;
  }
  function onCompositionEnd(e) {
    const target = e.target;
    if (target.composing) {
      target.composing = false;
      target.dispatchEvent(new Event("input"));
    }
  }
  const assignKey = /* @__PURE__ */ Symbol("_assign");
  const initialValueKey = /* @__PURE__ */ Symbol("_initialValue");
  function castValue(value, trim, number) {
    if (trim) value = value.trim();
    if (number) value = looseToNumber(value);
    return value;
  }
  const vModelText = {
    created(el, { modifiers: { lazy, trim, number } }, vnode) {
      if (el.parentNode) {
        if (el.type === "text") {
          el[initialValueKey] = el.defaultValue.replace(/[\r\n]/g, "");
        } else if (el.type === "textarea") {
          el[initialValueKey] = el.defaultValue.replace(/\r\n?/g, "\n");
        }
      }
      el[assignKey] = getModelAssigner(vnode);
      const castToNumber = number || vnode.props && vnode.props.type === "number";
      addEventListener(el, lazy ? "change" : "input", (e) => {
        if (e.target.composing) return;
        el[assignKey](castValue(el.value, trim, castToNumber));
      });
      if (trim || castToNumber) {
        addEventListener(el, "change", () => {
          el.value = castValue(el.value, trim, castToNumber);
        });
      }
      if (!lazy) {
        addEventListener(el, "compositionstart", onCompositionStart);
        addEventListener(el, "compositionend", onCompositionEnd);
        addEventListener(el, "change", onCompositionEnd);
      }
    },
    // set value on mounted so it's after min/max for type="range"
    mounted(el, { value, modifiers: { trim, number } }) {
      const newValue = value == null ? "" : value;
      const initialValue = el[initialValueKey];
      delete el[initialValueKey];
      if (initialValue !== void 0 && (el.type === "text" || el.type === "textarea") && el.value !== initialValue) {
        el[assignKey](castValue(el.value, trim, number));
      } else {
        el.value = newValue;
      }
    },
    beforeUpdate(el, { value, oldValue, modifiers: { lazy, trim, number } }, vnode) {
      el[assignKey] = getModelAssigner(vnode);
      if (el.composing) return;
      const elValue = (number || el.type === "number") && !/^0\d/.test(el.value) ? looseToNumber(el.value) : el.value;
      const newValue = value == null ? "" : value;
      if (elValue === newValue) {
        return;
      }
      const rootNode = el.getRootNode();
      if ((rootNode instanceof Document || rootNode instanceof ShadowRoot) && rootNode.activeElement === el && el.type !== "range") {
        if (lazy && value === oldValue) {
          return;
        }
        if (trim && el.value.trim() === newValue) {
          return;
        }
      }
      el.value = newValue;
    }
  };
  const vModelSelect = {
    // <select multiple> value need to be deep traversed
    deep: true,
    created(el, { value, modifiers: { number } }, vnode) {
      el._modelValue = value;
      addEventListener(el, "change", () => {
        const selectedVal = Array.prototype.filter.call(el.options, (o) => o.selected).map(
          (o) => number ? looseToNumber(getValue(o)) : getValue(o)
        );
        const multiple = el.multiple;
        const assignedValue = multiple ? isSet(el._modelValue) ? new Set(selectedVal) : selectedVal : selectedVal[0];
        const pending = el._pendingValue = [
          multiple,
          multiple ? isArray(assignedValue) ? selectedVal.slice() : selectedVal : assignedValue
        ];
        try {
          el[assignKey](assignedValue);
        } finally {
          nextTick(() => {
            if (el._pendingValue === pending) {
              el._pendingValue = void 0;
            }
          });
        }
      });
      el[assignKey] = getModelAssigner(vnode);
    },
    // set value in mounted & updated because <select> relies on its children
    // <option>s.
    mounted(el, { value, modifiers: { number } }) {
      setSelected(el, value, number);
    },
    beforeUpdate(el, { value }, vnode) {
      el._modelValue = value;
      el[assignKey] = getModelAssigner(vnode);
    },
    updated(el, { value, modifiers: { number } }) {
      const pending = el._pendingValue;
      el._pendingValue = void 0;
      if (!pending || pending[0] !== el.multiple || !isSameSelectValue(value, pending[1], pending[0])) {
        setSelected(el, value, number);
      }
    }
  };
  function isSameSelectValue(value, assignedValue, multiple) {
    if (!multiple) return looseEqual(value, assignedValue);
    if (isArray(value)) return looseEqual(value, assignedValue);
    if (isSet(value)) {
      if (value.size !== assignedValue.length) return false;
      for (const item of assignedValue) {
        if (!value.has(item)) return false;
      }
      return true;
    }
    return false;
  }
  function setSelected(el, value, number = false) {
    const isMultiple = el.multiple;
    const isArrayValue = isArray(value);
    if (isMultiple && !isArrayValue && !isSet(value)) {
      return;
    }
    for (let i = 0, l = el.options.length; i < l; i++) {
      const option = el.options[i];
      const optionValue = getValue(option);
      if (isMultiple) {
        if (isArrayValue) {
          const optionType = typeof optionValue;
          if (optionType === "string" || optionType === "number") {
            option.selected = value.some((v) => String(v) === String(optionValue));
          } else {
            option.selected = looseIndexOf(value, optionValue) > -1;
          }
        } else {
          option.selected = value.has(optionValue) || number && typeof optionValue === "string" && value.has(looseToNumber(optionValue));
        }
      } else if (looseEqual(getValue(option), value)) {
        if (el.selectedIndex !== i) el.selectedIndex = i;
        return;
      }
    }
    if (!isMultiple && el.selectedIndex !== -1) {
      el.selectedIndex = -1;
    }
  }
  function getValue(el) {
    return "_value" in el ? el._value : el.value;
  }
  const systemModifiers = ["ctrl", "shift", "alt", "meta"];
  const modifierGuards = {
    stop: (e) => e.stopPropagation(),
    prevent: (e) => e.preventDefault(),
    self: (e) => e.target !== e.currentTarget,
    ctrl: (e) => !e.ctrlKey,
    shift: (e) => !e.shiftKey,
    alt: (e) => !e.altKey,
    meta: (e) => !e.metaKey,
    left: (e) => "button" in e && e.button !== 0,
    middle: (e) => "button" in e && e.button !== 1,
    right: (e) => "button" in e && e.button !== 2,
    exact: (e, modifiers) => systemModifiers.some((m) => e[`${m}Key`] && !modifiers.includes(m))
  };
  const withModifiers = (fn, modifiers) => {
    if (!fn) return fn;
    const cache = fn._withMods || (fn._withMods = {});
    const cacheKey = modifiers.join(".");
    return cache[cacheKey] || (cache[cacheKey] = ((event, ...args) => {
      for (let i = 0; i < modifiers.length; i++) {
        const guard = modifierGuards[modifiers[i]];
        if (guard && guard(event, modifiers)) return;
      }
      return fn(event, ...args);
    }));
  };
  const rendererOptions = /* @__PURE__ */ extend({ patchProp }, nodeOps);
  let renderer;
  function ensureRenderer() {
    return renderer || (renderer = createRenderer(rendererOptions));
  }
  const createApp = ((...args) => {
    const app = ensureRenderer().createApp(...args);
    const { mount } = app;
    app.mount = (containerOrSelector) => {
      const container = normalizeContainer(containerOrSelector);
      if (!container) return;
      const component = app._component;
      if (!isFunction(component) && !component.render && !component.template) {
        component.template = container.innerHTML;
      }
      if (container.nodeType === 1) {
        container.textContent = "";
      }
      const proxy = mount(container, false, resolveRootNamespace(container));
      if (container instanceof Element) {
        container.removeAttribute("v-cloak");
        container.setAttribute("data-v-app", "");
      }
      return proxy;
    };
    return app;
  });
  function resolveRootNamespace(container) {
    if (container instanceof SVGElement) {
      return "svg";
    }
    if (typeof MathMLElement === "function" && container instanceof MathMLElement) {
      return "mathml";
    }
  }
  function normalizeContainer(container) {
    if (isString(container)) {
      const res = document.querySelector(container);
      return res;
    }
    return container;
  }
  const _hoisted_1$3 = ["aria-label"];
  const _hoisted_2$2 = { class: "le-vue-business-bar__bar" };
  const _hoisted_3$2 = ["title", "aria-label", "aria-expanded", "onClick"];
  const _hoisted_4$2 = ["innerHTML"];
  const _hoisted_5$2 = { class: "le-vue-business-bar__label" };
  const _hoisted_6$2 = ["aria-label"];
  const _hoisted_7$1 = ["role", "aria-checked", "title", "aria-label", "onClick"];
  const _hoisted_8 = ["innerHTML"];
  const _hoisted_9 = { class: "le-vue-business-bar__item-label" };
  const _sfc_main$3 = {
    __name: "BusinessBar",
    props: {
      groups: {
        type: Array,
        default: () => []
      },
      commands: {
        type: Object,
        default: () => ({})
      },
      activeChecks: {
        type: Object,
        default: () => ({})
      },
      bus: {
        type: Object,
        default: null
      },
      ariaLabel: {
        type: String,
        default: "Actions de la carte"
      }
    },
    setup(__props) {
      const props = __props;
      const rootEl = /* @__PURE__ */ ref(null);
      const openGroup = /* @__PURE__ */ ref(null);
      const activeTick = /* @__PURE__ */ ref(0);
      function close() {
        openGroup.value = null;
      }
      function refreshActive() {
        activeTick.value += 1;
      }
      function isItemActive(item) {
        activeTick.value;
        const check = props.activeChecks && props.activeChecks[item.id];
        if (typeof check !== "function") {
          return false;
        }
        try {
          return !!check();
        } catch (err) {
          return false;
        }
      }
      function toggle(index) {
        openGroup.value = openGroup.value === index ? null : index;
        refreshActive();
      }
      function run(item) {
        const command = props.commands[item.id];
        if (typeof command === "function") {
          console.info("[leaflet_edit][vue] Action exécutée", {
            id: item.id,
            title: item.title
          });
          try {
            command();
          } catch (err) {
            console.error("[leaflet_edit] Vue business bar action:", err);
          }
        } else {
          console.warn("[leaflet_edit][vue] Action introuvable", item.id);
        }
        refreshActive();
        close();
      }
      function onOutsideDown(event) {
        if (rootEl.value && event.target && rootEl.value.contains(event.target)) {
          return;
        }
        close();
      }
      function onKeydown(event) {
        const key = event.key || event.keyCode;
        if (key === "Escape" || key === "Esc" || event.keyCode === 27) {
          close();
        }
      }
      onMounted(() => {
        if (typeof window !== "undefined" && typeof window.PointerEvent !== "undefined") {
          document.addEventListener("pointerdown", onOutsideDown, { passive: true });
        } else {
          document.addEventListener("touchstart", onOutsideDown, { passive: true });
          document.addEventListener("mousedown", onOutsideDown);
        }
        document.addEventListener("keydown", onKeydown);
        document.addEventListener("fullscreenchange", refreshActive);
        if (props.bus && typeof props.bus.on === "function") {
          props.bus.on("map:interaction", close);
        }
      });
      onBeforeUnmount(() => {
        if (typeof window !== "undefined" && typeof window.PointerEvent !== "undefined") {
          document.removeEventListener("pointerdown", onOutsideDown);
        } else {
          document.removeEventListener("touchstart", onOutsideDown);
          document.removeEventListener("mousedown", onOutsideDown);
        }
        document.removeEventListener("keydown", onKeydown);
        document.removeEventListener("fullscreenchange", refreshActive);
        if (props.bus && typeof props.bus.off === "function") {
          props.bus.off("map:interaction", close);
        }
      });
      return (_ctx, _cache) => {
        return openBlock(), createElementBlock("div", {
          ref_key: "rootEl",
          ref: rootEl,
          class: "le-vue-business-bar",
          role: "toolbar",
          "aria-label": __props.ariaLabel,
          "data-business-bar-engine": "vue"
        }, [
          createBaseVNode("div", _hoisted_2$2, [
            (openBlock(true), createElementBlock(Fragment, null, renderList(__props.groups, (group, groupIndex) => {
              return openBlock(), createElementBlock("div", {
                key: group.id,
                class: "le-vue-business-bar__group"
              }, [
                createBaseVNode("button", {
                  type: "button",
                  class: normalizeClass(["le-vue-business-bar__main", { "is-open": openGroup.value === groupIndex }]),
                  title: group.title,
                  "aria-label": group.title,
                  "aria-haspopup": "menu",
                  "aria-expanded": openGroup.value === groupIndex ? "true" : "false",
                  onClick: withModifiers(($event) => toggle(groupIndex), ["stop"])
                }, [
                  createBaseVNode("span", {
                    class: "le-vue-business-bar__icon",
                    "aria-hidden": "true",
                    innerHTML: group.icon
                  }, null, 8, _hoisted_4$2),
                  createBaseVNode("span", _hoisted_5$2, toDisplayString(group.shortTitle || group.title), 1),
                  _cache[0] || (_cache[0] = createBaseVNode("svg", {
                    class: "le-vue-business-bar__chevron",
                    "aria-hidden": "true",
                    viewBox: "0 0 24 24",
                    width: "14",
                    height: "14",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "2.4",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  }, [
                    createBaseVNode("polyline", { points: "6 9 12 15 18 9" })
                  ], -1))
                ], 10, _hoisted_3$2),
                openGroup.value === groupIndex ? (openBlock(), createElementBlock("div", {
                  key: 0,
                  class: "le-vue-business-bar__menu",
                  role: "menu",
                  "aria-label": group.title
                }, [
                  (openBlock(true), createElementBlock(Fragment, null, renderList(group.items, (item) => {
                    return openBlock(), createElementBlock("button", {
                      key: item.id,
                      type: "button",
                      class: normalizeClass(["le-vue-business-bar__item", { "is-active": isItemActive(item) }]),
                      role: item.toggle ? "menuitemcheckbox" : "menuitem",
                      "aria-checked": item.toggle ? isItemActive(item) ? "true" : "false" : null,
                      title: item.title,
                      "aria-label": item.title,
                      onClick: withModifiers(($event) => run(item), ["stop"])
                    }, [
                      createBaseVNode("span", {
                        class: "le-vue-business-bar__item-icon",
                        "aria-hidden": "true",
                        innerHTML: item.icon
                      }, null, 8, _hoisted_8),
                      createBaseVNode("span", _hoisted_9, toDisplayString(item.title), 1)
                    ], 10, _hoisted_7$1);
                  }), 128))
                ], 8, _hoisted_6$2)) : createCommentVNode("", true)
              ]);
            }), 128))
          ])
        ], 8, _hoisted_1$3);
      };
    }
  };
  const ICONS = {
    file: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>',
    tools: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    locate: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="8"/></svg>',
    import: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="12" x2="12" y2="15"/></svg>',
    save: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    saveAll: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/><path d="M2 2l20 20" stroke-width="1.5"/></svg>',
    export: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
    simplify: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 9 11 13 15 20 5"/><circle cx="4" cy="17" r="1.5" fill="currentColor"/><circle cx="20" cy="5" r="1.5" fill="currentColor"/></svg>',
    delete: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    fullscreen: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
    fit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/><circle cx="12" cy="12" r="3"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    km: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19 L9 12 L13 15 L20 5"/><circle cx="9" cy="12" r="1.5" fill="currentColor"/><circle cx="13" cy="15" r="1.5" fill="currentColor"/><circle cx="4" cy="19" r="1.5" fill="currentColor"/></svg>',
    arrows: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="18" y2="12"/><polyline points="12 6 18 12 12 18"/></svg>',
    newTrace: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    style: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>'
  };
  function buildBusinessBarModel({ context, toolService, actions }) {
    const can = context.can;
    const tool = context.toolEnabled;
    const fileItems = [];
    if (can("importGPX") && tool("leaflet.togeojson")) {
      fileItems.push({
        icon: ICONS.import,
        title: "Import GPX",
        command: () => actions.importGPX()
      });
      fileItems.push({
        icon: ICONS.import,
        title: "Import GeoJSON",
        command: () => actions.importGeoJSON()
      });
    }
    if (can("save")) {
      fileItems.push({
        icon: ICONS.save,
        title: "Save (trace courante)",
        command: () => actions.saveCurrentTrace()
      });
      fileItems.push({
        icon: ICONS.saveAll,
        title: "Save (tout)",
        command: () => actions.saveAllTraces()
      });
    }
    if (can("exportGPX") && tool("leaflet.togpx")) {
      fileItems.push({
        icon: ICONS.export,
        title: "Export GPX",
        command: () => actions.exportCurrentTrace()
      });
      fileItems.push({
        icon: ICONS.export,
        title: "Export GPX (All)",
        command: () => actions.exportAllTraces()
      });
      fileItems.push({
        icon: ICONS.export,
        title: "Export GPX (All Merge)",
        command: () => actions.exportAllMergeTraces()
      });
    }
    const editItems = [];
    if (can("edit") && tool("leaflet-geoman")) {
      editItems.push({
        icon: ICONS.newTrace,
        title: "Nouvelle trace",
        command: () => actions.openNewTraceDialog()
      });
      editItems.push({
        icon: ICONS.edit,
        title: "Editer la trace",
        command: () => actions.editCurrentTrace()
      });
    }
    if (can("edit")) {
      if (tool("leaflet.control-window")) {
        editItems.push({
          icon: ICONS.info,
          title: "Infos / Style",
          command: () => actions.showTraceInfo()
        });
      }
      editItems.push({
        icon: ICONS.style,
        title: "Style interactif",
        command: () => actions.editStyleInteractive()
      });
      if (tool("leaflet.control-window")) {
        editItems.push({
          icon: ICONS.file,
          title: "Détail fichier (nom + style)",
          command: () => actions.openCurrentFileDetail()
        });
      }
      if (tool("leaflet.turf")) {
        editItems.push({
          icon: ICONS.simplify,
          title: "Simplifier",
          command: () => actions.simplifyCurrentTrace()
        });
      }
      editItems.push({
        icon: ICONS.delete,
        title: "Supprimer",
        command: () => actions.deleteCurrentTrace()
      });
    }
    const toolsItems = [];
    if (tool("leaflet-fullscreen")) {
      toolsItems.push({
        icon: ICONS.fullscreen,
        title: "Plein ecran",
        command: () => toolService.toggleFullscreen(),
        toggle: true,
        isActive: () => toolService.isFullscreen()
      });
    }
    toolsItems.push({
      icon: ICONS.fit,
      title: "Cadrer les traces",
      command: () => toolService.zoomToTraces()
    });
    if (tool("leaflet-locatecontrol")) {
      toolsItems.push({
        icon: ICONS.locate,
        title: "Me localiser",
        command: () => toolService.locateMe()
      });
    }
    if (tool("leaflet-distance-markers")) {
      toolsItems.push({
        icon: ICONS.km,
        title: "Points km au survol",
        command: () => toolService.toggleKmPoints(),
        toggle: true,
        isActive: () => toolService.isKmPointsEnabled()
      });
    }
    if (tool("leaflet-arrowheads")) {
      toolsItems.push({
        icon: ICONS.arrows,
        title: "Flèches de sens",
        command: () => toolService.toggleArrows(),
        toggle: true,
        isActive: () => toolService.isArrowsEnabled()
      });
    }
    const groups = [];
    if (fileItems.length) {
      groups.push({
        icon: ICONS.file,
        title: "Fichier : import / save / export",
        shortTitle: "Fichier",
        items: fileItems
      });
    }
    if (editItems.length) {
      groups.push({
        icon: ICONS.edit,
        title: "Edition des traces",
        shortTitle: "Édition",
        items: editItems
      });
    }
    groups.push({
      icon: ICONS.tools,
      title: "Outils : plein ecran / cadrage / localisation",
      shortTitle: "Outils",
      items: toolsItems
    });
    const commands = {};
    const activeChecks = {};
    const vueGroups = groups.map((group, groupIndex) => ({
      id: "group-" + groupIndex,
      icon: group.icon,
      title: group.title,
      shortTitle: group.shortTitle || group.title,
      items: group.items.map((item, itemIndex) => {
        const id = "action-" + groupIndex + "-" + itemIndex;
        if (typeof item.command === "function") {
          commands[id] = item.command;
        }
        if (typeof item.isActive === "function") {
          activeChecks[id] = item.isActive;
        }
        return {
          id,
          icon: item.icon,
          title: item.title,
          toggle: !!item.toggle
        };
      })
    }));
    return { groups: vueGroups, commands, activeChecks };
  }
  function mountBusinessBar$1({ context, toolService, actions, adapters, events, version: version2 }) {
    const editState = context.editState();
    if (editState.businessBar) {
      try {
        adapters.leaflet.removeControl(editState.businessBar);
      } catch (err) {
      }
    }
    const model = buildBusinessBarModel({
      context,
      toolService,
      actions
    });
    let vueApp = null;
    const control = adapters.leaflet.createControlHost({
      position: "topcenter",
      className: "leaflet-control-businessBar-vue",
      onAdd(container) {
        container.setAttribute("data-business-bar-engine", "vue");
        console.info("[leaflet_edit] Barre métier : version Vue.js utilisée", {
          engine: "vue",
          groups: model.groups.length,
          actions: Object.keys(model.commands).length,
          bundleVersion: version2
        });
        vueApp = createApp(_sfc_main$3, {
          groups: model.groups,
          commands: model.commands,
          activeChecks: model.activeChecks,
          bus: events
        });
        try {
          vueApp.mount(container);
        } catch (err) {
          console.error("[leaflet_edit] Vue business bar:", err);
          vueApp = null;
        }
      },
      onRemove() {
        try {
          if (vueApp && typeof vueApp.unmount === "function") {
            vueApp.unmount();
          }
        } catch (err) {
        }
        vueApp = null;
      }
    });
    editState.businessBar = control;
    editState.businessBarEngine = "vue";
    return control;
  }
  const _export_sfc = (sfc, props) => {
    const target = sfc.__vccOpts || sfc;
    for (const [key, val] of props) {
      target[key] = val;
    }
    return target;
  };
  const _hoisted_1$2 = {
    key: 0,
    class: "leaflet-edit-modal"
  };
  const _hoisted_2$1 = { class: "modal-header" };
  const _hoisted_3$1 = { class: "modal-title" };
  const _hoisted_4$1 = ["aria-label"];
  const _hoisted_5$1 = ["innerHTML"];
  const _hoisted_6$1 = { class: "modal-footer" };
  const _sfc_main$2 = {
    __name: "Modal",
    props: {
      id: { type: String, default: "default" },
      title: { type: String, required: true },
      content: { type: String, default: "" },
      confirmTitle: { type: String, default: "Valider" },
      cancelTitle: { type: String, default: "Annuler" },
      closeTitle: { type: String, default: "Fermer" },
      hasConfirm: { type: Boolean, default: true },
      hasCancel: { type: Boolean, default: true },
      onConfirm: { type: Function, default: null },
      onCancel: { type: Function, default: null }
    },
    emits: ["close", "confirm", "cancel"],
    setup(__props, { emit: __emit }) {
      const props = __props;
      const emit2 = __emit;
      const visible = /* @__PURE__ */ ref(false);
      function open(id, title, content = "", onConfirm, onCancel) {
        if (id !== void 0) props.id = id;
        if (title !== void 0) props.title = title;
        if (content !== void 0) props.content = content;
        props.onConfirm = onConfirm || null;
        props.onCancel = onCancel || null;
        visible.value = true;
      }
      function close() {
        visible.value = false;
        emit2("close");
      }
      function doConfirm() {
        emit2("confirm");
        if (typeof props.onConfirm === "function") {
          try {
            props.onConfirm();
          } catch (err) {
            console.error("[leaflet_edit][modal] confirm callback:", err);
          }
        }
        close();
      }
      function doCancel() {
        emit2("cancel");
        if (typeof props.onCancel === "function") {
          try {
            props.onCancel();
          } catch (err) {
            console.error("[leaflet_edit][modal] cancel callback:", err);
          }
        }
        close();
      }
      onMounted(() => {
        document.addEventListener("leaflet-edit-modal-open", handleOpenEvent);
        document.addEventListener("leaflet-edit-modal-close", () => close());
      });
      onBeforeUnmount(() => {
        document.removeEventListener("leaflet-edit-modal-open", handleOpenEvent);
        document.removeEventListener("leaflet-edit-modal-close", () => close());
      });
      function handleOpenEvent(event) {
        const detail = event.detail || {};
        open(detail.id, detail.title, detail.content, detail.confirm, detail.cancel);
      }
      return (_ctx, _cache) => {
        return openBlock(), createBlock(Transition, { name: "fade" }, {
          default: withCtx(() => [
            visible.value ? (openBlock(), createElementBlock("div", _hoisted_1$2, [
              createBaseVNode("div", _hoisted_2$1, [
                createBaseVNode("h3", _hoisted_3$1, toDisplayString(__props.title), 1),
                createBaseVNode("button", {
                  type: "button",
                  class: "modal-closeBtn",
                  onClick: close,
                  "aria-label": __props.closeTitle
                }, " × ", 8, _hoisted_4$1)
              ]),
              createBaseVNode("div", {
                class: "modal-body",
                innerHTML: __props.content
              }, null, 8, _hoisted_5$1),
              createBaseVNode("div", _hoisted_6$1, [
                __props.hasCancel ? (openBlock(), createElementBlock("button", {
                  key: 0,
                  type: "button",
                  class: "btn btn-cancel",
                  onClick: doCancel
                }, toDisplayString(__props.cancelTitle), 1)) : createCommentVNode("", true),
                __props.hasConfirm ? (openBlock(), createElementBlock("button", {
                  key: 1,
                  type: "button",
                  class: "btn btn-confirm",
                  onClick: doConfirm
                }, toDisplayString(__props.confirmTitle), 1)) : createCommentVNode("", true)
              ])
            ])) : createCommentVNode("", true)
          ]),
          _: 1
        });
      };
    }
  };
  const Modal = /* @__PURE__ */ _export_sfc(_sfc_main$2, [["__scopeId", "data-v-f4dffaad"]]);
  const _hoisted_1$1 = {
    key: 0,
    class: "leaflet-edit-style-editor"
  };
  const _hoisted_2 = {
    key: 0,
    class: "se-body"
  };
  const _hoisted_3 = { class: "se-row" };
  const _hoisted_4 = { class: "se-row" };
  const _hoisted_5 = { class: "se-row" };
  const _hoisted_6 = {
    key: 1,
    class: "se-body"
  };
  const _hoisted_7 = { class: "se-footer" };
  const _sfc_main$1 = {
    __name: "StyleEditor",
    props: {
      layer: { type: Object, default: null },
      confirmTitle: { type: String, default: "Valider" },
      cancelTitle: { type: String, default: "Annuler" }
    },
    emits: ["save", "cancel", "close"],
    setup(__props, { emit: __emit }) {
      const props = __props;
      const emit2 = __emit;
      const visible = /* @__PURE__ */ ref(true);
      const form = /* @__PURE__ */ ref({ color: "#3388ff", weight: 3, dashArray: "" });
      watch(() => props.layer, (newLayer) => {
        if (!newLayer) return;
        const style = getTraceBaseStyle2(newLayer);
        form.value.color = style.color ? toHexColor2(style.color) : "#3388ff";
        form.value.weight = style.weight != null ? style.weight : 3;
        form.value.dashArray = style.dashArray || "";
      });
      function getTraceBaseStyle2(layer) {
        if (!layer || !layer.defaultOptions) return {};
        return layer.defaultOptions.style || {};
      }
      function toHexColor2(color) {
        if (!color) return "#3388ff";
        if (color.charAt(0) === "#") return color;
        const m = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (m) {
          const r = parseInt(m[1], 10).toString(16).padStart(2, "0");
          const g = parseInt(m[2], 10).toString(16).padStart(2, "0");
          const b = parseInt(m[3], 10).toString(16).padStart(2, "0");
          return "#" + r + g + b;
        }
        return "#3388ff";
      }
      function onColorInput() {
        if (!props.layer) return;
        applyLayerStyle({ color: form.value.color });
        emit2("change", { layer: props.layer, style: { ...form.value } });
      }
      function onWeightInput() {
        if (!props.layer) return;
        applyLayerStyle({ weight: form.value.weight });
        emit2("change", { layer: props.layer, style: { ...form.value } });
      }
      function onDashChange() {
        if (!props.layer) return;
        const dash = form.value.dashArray || null;
        applyLayerStyle({ dashArray: dash });
        emit2("change", { layer: props.layer, style: { ...form.value } });
      }
      function applyLayerStyle(style) {
        if (!props.layer) return;
        try {
          props.layer.setStyle(style);
          props.layer.defaultOptions = props.layer.defaultOptions || {};
          props.layer.defaultOptions.style = Object.assign({}, props.layer.defaultOptions.style || {}, style);
          props.layer.orig_style = void 0;
          try {
            delete props.layer.orig_style;
          } catch {
          }
        } catch (err) {
        }
      }
      function confirm() {
        if (!props.layer) {
          cancel();
          return;
        }
        emit2("save", { layer: props.layer, style: { ...form.value } });
        visible.value = false;
        emit2("close");
      }
      function cancel() {
        emit2("cancel");
        visible.value = false;
        emit2("close");
      }
      onMounted(() => {
        document.addEventListener("leaflet-edit-style-open", handleStyleOpen);
        document.addEventListener("leaflet-edit-style-close", () => {
          visible.value = false;
        });
      });
      onBeforeUnmount(() => {
        document.removeEventListener("leaflet-edit-style-open", handleStyleOpen);
        document.removeEventListener("leaflet-edit-style-close", () => {
          visible.value = false;
        });
      });
      function handleStyleOpen(event) {
        event.detail || {};
        visible.value = true;
      }
      return (_ctx, _cache) => {
        return openBlock(), createBlock(Transition, { name: "fade" }, {
          default: withCtx(() => [
            visible.value ? (openBlock(), createElementBlock("div", _hoisted_1$1, [
              createBaseVNode("div", { class: "se-header" }, [
                _cache[3] || (_cache[3] = createBaseVNode("h3", { class: "se-title" }, "Style interactif", -1)),
                createBaseVNode("button", {
                  type: "button",
                  class: "se-close",
                  onClick: cancel,
                  "aria-label": "Fermer"
                }, "×")
              ]),
              __props.layer ? (openBlock(), createElementBlock("div", _hoisted_2, [
                createBaseVNode("div", _hoisted_3, [
                  _cache[4] || (_cache[4] = createBaseVNode("label", { for: "se-color" }, [
                    createBaseVNode("b", null, "Couleur")
                  ], -1)),
                  withDirectives(createBaseVNode("input", {
                    id: "se-color",
                    type: "color",
                    "onUpdate:modelValue": _cache[0] || (_cache[0] = ($event) => form.value.color = $event),
                    onInput: onColorInput,
                    title: "Couleur de la trace"
                  }, null, 544), [
                    [vModelText, form.value.color]
                  ])
                ]),
                createBaseVNode("div", _hoisted_4, [
                  _cache[5] || (_cache[5] = createBaseVNode("label", { for: "se-weight" }, [
                    createBaseVNode("b", null, "Largeur (px)")
                  ], -1)),
                  withDirectives(createBaseVNode("input", {
                    id: "se-weight",
                    type: "number",
                    "onUpdate:modelValue": _cache[1] || (_cache[1] = ($event) => form.value.weight = $event),
                    min: "1",
                    max: "20",
                    step: "1",
                    onInput: onWeightInput,
                    title: "Largeur du trait"
                  }, null, 544), [
                    [
                      vModelText,
                      form.value.weight,
                      void 0,
                      { number: true }
                    ]
                  ])
                ]),
                createBaseVNode("div", _hoisted_5, [
                  _cache[7] || (_cache[7] = createBaseVNode("label", { for: "se-dash" }, [
                    createBaseVNode("b", null, "Pointillés")
                  ], -1)),
                  withDirectives(createBaseVNode("select", {
                    id: "se-dash",
                    "onUpdate:modelValue": _cache[2] || (_cache[2] = ($event) => form.value.dashArray = $event),
                    onChange: onDashChange,
                    title: "Style des pointillés"
                  }, [..._cache[6] || (_cache[6] = [
                    createBaseVNode("option", { value: "" }, "Continu", -1),
                    createBaseVNode("option", { value: "10 10" }, "Pointillés larges", -1),
                    createBaseVNode("option", { value: "4 6" }, "Pointillés", -1),
                    createBaseVNode("option", { value: "1 6" }, "Pointillés fins", -1),
                    createBaseVNode("option", { value: "15,10,1,10" }, "Mixte", -1)
                  ])], 544), [
                    [vModelSelect, form.value.dashArray]
                  ])
                ])
              ])) : createCommentVNode("", true),
              !__props.layer ? (openBlock(), createElementBlock("div", _hoisted_6, [..._cache[8] || (_cache[8] = [
                createBaseVNode("p", { style: { "color": "#666", "padding": "1rem" } }, "Aucune trace sélectionnée.", -1)
              ])])) : createCommentVNode("", true),
              createBaseVNode("div", _hoisted_7, [
                createBaseVNode("button", {
                  type: "button",
                  class: "btn btn-cancel",
                  onClick: cancel
                }, toDisplayString(__props.cancelTitle), 1),
                createBaseVNode("button", {
                  type: "button",
                  class: "btn btn-confirm",
                  onClick: confirm
                }, toDisplayString(__props.confirmTitle), 1)
              ])
            ])) : createCommentVNode("", true)
          ]),
          _: 1
        });
      };
    }
  };
  const StyleEditor = /* @__PURE__ */ _export_sfc(_sfc_main$1, [["__scopeId", "data-v-cf3d3fff"]]);
  const _hoisted_1 = { class: "leaflet-edit-map-modals" };
  const _sfc_main = {
    __name: "MapModals",
    setup(__props) {
      const modalVisible = /* @__PURE__ */ ref(false);
      const modalId = /* @__PURE__ */ ref("default");
      const modalTitle = /* @__PURE__ */ ref("");
      const modalContent = /* @__PURE__ */ ref("");
      const modalConfirmTitle = /* @__PURE__ */ ref("Valider");
      const modalCancelTitle = /* @__PURE__ */ ref("Annuler");
      let modalHasConfirm = true;
      let modalHasCancel = true;
      let modalOnConfirm = null;
      let modalOnCancel = null;
      const styleVisible = /* @__PURE__ */ ref(false);
      const styleLayer = /* @__PURE__ */ ref(null);
      const styleConfirmTitle = /* @__PURE__ */ ref("Valider");
      const styleCancelTitle = /* @__PURE__ */ ref("Annuler");
      function onModalOpen(event) {
        const detail = event.detail || {};
        modalId.value = detail.id !== void 0 ? detail.id : modalId.value;
        modalTitle.value = detail.title !== void 0 ? detail.title : modalTitle.value;
        modalContent.value = detail.content !== void 0 ? detail.content : modalContent.value;
        modalConfirmTitle.value = detail.confirmTitle !== void 0 ? detail.confirmTitle : modalConfirmTitle.value;
        modalCancelTitle.value = detail.cancelTitle !== void 0 ? detail.cancelTitle : modalCancelTitle.value;
        modalHasConfirm = detail.hasConfirm !== void 0 ? detail.hasConfirm : true;
        modalHasCancel = detail.hasCancel !== void 0 ? detail.hasCancel : true;
        modalOnConfirm = detail.onConfirm || null;
        modalOnCancel = detail.onCancel || null;
        modalVisible.value = true;
      }
      function onStyleOpen(event) {
        const detail = event.detail || {};
        styleLayer.value = detail.layer || null;
        styleVisible.value = true;
      }
      function handleModalConfirm() {
        if (typeof modalOnConfirm === "function") {
          try {
            modalOnConfirm();
          } catch (err) {
            console.error("[leaflet_edit][MapModals] confirm callback error:", err);
          }
        }
        modalVisible.value = false;
        modalOnConfirm = null;
      }
      function handleModalCancel() {
        if (typeof modalOnCancel === "function") {
          try {
            modalOnCancel();
          } catch (err) {
            console.error("[leaflet_edit][MapModals] cancel callback error:", err);
          }
        }
        modalVisible.value = false;
        modalOnCancel = null;
      }
      function handleModalClose() {
        modalVisible.value = false;
      }
      function handleStyleSave(detail) {
        if (!detail.layer) return;
        try {
          detail.layer.setStyle(detail.style);
          detail.layer.defaultOptions = detail.layer.defaultOptions || {};
          detail.layer.defaultOptions.style = Object.assign({}, detail.layer.defaultOptions.style || {}, detail.style);
          detail.layer.orig_style = void 0;
          try {
            delete detail.layer.orig_style;
          } catch {
          }
        } catch (err) {
          console.error("[leaflet_edit][MapModals] save style error:", err);
        }
        styleVisible.value = false;
      }
      function handleStyleCancel() {
        styleVisible.value = false;
      }
      onMounted(() => {
        document.addEventListener("leaflet-edit-modal-open", onModalOpen);
        document.addEventListener("leaflet-edit-modal-close", handleModalClose);
        document.addEventListener("leaflet-edit-style-open", onStyleOpen);
      });
      onBeforeUnmount(() => {
        document.removeEventListener("leaflet-edit-modal-open", onModalOpen);
        document.removeEventListener("leaflet-edit-modal-close", handleModalClose);
        document.removeEventListener("leaflet-edit-style-open", onStyleOpen);
      });
      return (_ctx, _cache) => {
        return openBlock(), createElementBlock("div", _hoisted_1, [
          modalVisible.value ? (openBlock(), createBlock(Modal, {
            key: 0,
            id: modalId.value,
            title: modalTitle.value,
            content: modalContent.value,
            confirmTitle: modalConfirmTitle.value,
            cancelTitle: modalCancelTitle.value,
            hasConfirm: unref(modalHasConfirm),
            hasCancel: unref(modalHasCancel),
            onConfirm: handleModalConfirm,
            onCancel: handleModalCancel,
            onClose: handleModalClose
          }, null, 8, ["id", "title", "content", "confirmTitle", "cancelTitle", "hasConfirm", "hasCancel"])) : createCommentVNode("", true),
          styleVisible.value ? (openBlock(), createBlock(StyleEditor, {
            key: 1,
            layer: styleLayer.value,
            confirmTitle: styleConfirmTitle.value,
            cancelTitle: styleCancelTitle.value,
            onSave: handleStyleSave,
            onCancel: handleStyleCancel
          }, null, 8, ["layer", "confirmTitle", "cancelTitle"])) : createCommentVNode("", true)
        ]);
      };
    }
  };
  const MapModals = /* @__PURE__ */ _export_sfc(_sfc_main, [["__scopeId", "data-v-6a13fdb2"]]);
  const version = "0.2.0";
  const apps = /* @__PURE__ */ new Map();
  let modalsApp = null;
  function mountMapModals() {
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
    } catch (err) {
      console.error("[leaflet_edit][core] mountMapModals:", err);
      return null;
    }
  }
  function initMap({ mapid, map, settings }) {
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
      version
    });
    return app;
  }
  function getApp(mapid) {
    return apps.get(mapid) || null;
  }
  function mountBusinessBar(mapid) {
    const app = getApp(mapid);
    if (!app) {
      console.warn("[leaflet_edit][core] mountBusinessBar: application absente", { mapid });
      return null;
    }
    try {
      mountMapModals();
    } catch (err) {
    }
    return mountBusinessBar$1({
      context: app.context,
      toolService: app.toolService,
      actions: app.actions,
      adapters: app.adapters,
      events: app.events,
      version
    });
  }
  exports.getApp = getApp;
  exports.initMap = initMap;
  exports.mountBusinessBar = mountBusinessBar;
  exports.mountMapModals = mountMapModals;
  exports.version = version;
  Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
  return exports;
})({});
