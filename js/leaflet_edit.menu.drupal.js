/// context menu (desktop uniquement : sur mobile, voir openTracePopup)
function evtMenuShow() {
  map.lMap.on("contextmenu.show", function refer_context_menu(e) {
    if (isTouchDevice()) {
      // Sur tactile, l'appui long ne doit pas ouvrir le contextmenu :
      // le tap ouvre déjà la popup tactile.
      if (e.contextmenu && typeof e.contextmenu.hide === "function") {
        e.contextmenu.hide();
      }
      return;
    }
    // Double appel, avec la 2eme fois relatedTarget vide !!
    if (e.contextmenu._showLocation.relatedTarget) {
      this.ref_context_menu = e.contextmenu._showLocation.relatedTarget;
    } else {
      e.contextmenu._showLocation.relatedTarget = this.ref_context_menu;
    }
  });
}

/// Détection tactile partagée (mobile / tablette).
function isTouchDevice() {
  if (typeof L !== "undefined" && L.Browser && L.Browser.mobile) {
    return true;
  }
  if (typeof window !== "undefined" && window.matchMedia) {
    try {
      return window.matchMedia("(pointer: coarse)").matches;
    } catch (err) {
      return false;
    }
  }
  return false;
}

/// Permissions d'édition exposées par le formatter (drupalSettings[mapid].leaflet_edit.permissions).
function leafletEditCan(action) {
  try {
    var perms = drupalSettings[mapid] &&
      drupalSettings[mapid].leaflet_edit &&
      drupalSettings[mapid].leaflet_edit.permissions;
    if (!perms) {
      return true;
    }
    if (typeof perms[action] === "undefined") {
      return true;
    }
    return !!perms[action];
  } catch (e) {
    return true;
  }
}

/// Construit la liste d'actions métier d'une trace, partagée entre le
/// contextmenu desktop et la popup tactile (tap). Chaque entrée :
/// { key, text, iconCls, enabled, callback }.
function buildTraceActions(evtLike) {
  var layer = evtLike && evtLike.relatedTarget ? evtLike.relatedTarget : null;
  var editing = !!(layer && layer.pm && typeof layer.pm.enabled === "function" && layer.pm.enabled());
  var updated = false;
  try {
    updated = layer ? isUpdated(layer) : false;
  } catch (e) {
    updated = false;
  }
  // Comme la barre métier : les actions des fonctionnalités désactivées
  // dans les réglages sont proposées désactivées (permissions d'abord).
  var toolOn = function (suffix) {
    try {
      return typeof leafletEditToolEnabled === "function" ? leafletEditToolEnabled(suffix) : true;
    } catch (e2) {
      return true;
    }
  };
  return [
    { key: "showcoord", text: "Show coordinates", iconCls: "fa-solid fa-location-dot", enabled: !!layer, callback: showCoordinates },
    { key: "editlayer", text: editing ? "Finish edit" : "Edit layer", iconCls: "fa-regular fa-pen-to-square", enabled: !!layer && leafletEditCan("edit") && toolOn("leaflet-geoman"), callback: editing ? finEditLayer : editLayer },
    { key: "filedetail", text: "Détail fichier (nom + style)", iconCls: "fa-regular fa-folder-open", enabled: !!layer && leafletEditCan("edit") && toolOn("leaflet.control-window"), callback: openLayerFileDetail },
    { key: "cutline", text: "Cut here", iconCls: "fa-regular fa-scissors", enabled: !!layer && leafletEditCan("edit") && toolOn("leaflet.turf"), callback: cutLine },
    { key: "joinline", text: "Join", iconCls: "fa-regular fa-link", enabled: !!layer && leafletEditCan("edit"), callback: joinLine },
    { key: "deletelay", text: "Delete", iconCls: "fa-regular fa-eraser", enabled: !!layer && leafletEditCan("edit"), callback: deleteLay },
    { key: "save", text: "Save", iconCls: "fa-regular fa-floppy-disk", enabled: !!layer && updated && leafletEditCan("save"), callback: saveEntity },
    { key: "exportgpx", text: "Export to GPX", iconCls: "fa-solid fa-file-export", enabled: !!layer && leafletEditCan("exportGPX") && toolOn("leaflet.togpx"), callback: exportGPX },
    { key: "exportgpxall", text: "Export to GPX (All)", iconCls: "fa-solid fa-file-export", enabled: !!layer && leafletEditCan("exportGPX") && toolOn("leaflet.togpx"), callback: exportGPXAll },
    { key: "exportgpxallmerge", text: "Export to GPX (All Merge)", iconCls: "fa-solid fa-file-export", enabled: !!layer && leafletEditCan("exportGPX") && toolOn("leaflet.togpx"), callback: exportGPXAllMerge },
    { key: "importfile", text: "Import GPX file", iconCls: "fa-solid fa-file-import", enabled: leafletEditCan("importGPX") && toolOn("leaflet.togeojson"), callback: readLocalFile },
    { key: "simplify", text: "Simplify", iconCls: "fa-solid fa-minimize", enabled: !!layer && leafletEditCan("edit") && toolOn("leaflet.turf"), callback: simplify },
    { key: "closemenu", text: "Fermer le menu", iconCls: "fa-regular fa-circle-xmark", enabled: true, callback: closeContextMenu },
    { key: "styleedit", text: "Style interactif", iconCls: "fa-solid fa-palette", enabled: !!layer && leafletEditCan("edit"), callback: editStyleInteractive },
  ];
}

/// Ferme le menu contextuel sans lancer de commande.
/// (Le plugin ferme déjà le menu quand on choisit une action ; cette
/// entrée permet de le refermer explicitement. Clic hors menu, zoom et
/// Échap le ferment aussi, voir wireMapContextMenuDismiss().)
function closeContextMenu(e) {
  try {
    if (map && map.lMap && map.lMap.contextmenu && typeof map.lMap.contextmenu.hide === "function") {
      map.lMap.contextmenu.hide();
    }
  } catch (err) {}
}

/// Branche UNE fois par carte les hooks du contextmenu de la carte :
/// fermeture au clic hors menu (mousedown), à la sortie de la carte, au
/// zoom et à Échap — plus le rafraîchissement des états (evtContextShow).
/// Indispensable car le handler 'contextmenu' de la carte n'est jamais
/// activé par défaut (option map absente) : sans cela, le menu ne se
/// fermerait qu'en choisissant une action.
function wireMapContextMenuDismiss(drupalLeaflet) {
  try {
    var lMap = drupalLeaflet && drupalLeaflet.lMap;
    var cm = lMap && lMap.contextmenu;
    if (!cm || typeof cm.addHooks !== "function" || cm._leDismissWired) {
      return false;
    }
    cm._leDismissWired = true;
    cm.addHooks();
    lMap.on("contextmenu.show", function (e) {
      if (typeof evtContextShow === "function") {
        evtContextShow(e);
      }
    });
    return true;
  } catch (err) {
    return false;
  }
}

// Ouvre le détail du fichier geojson contenant la trace visée
// (panneau nom + style par trace). Utilisé par le contextmenu et la popup.
function openLayerFileDetail(e) {
  var fid = 0;
  try {
    var layer = e && e.relatedTarget ? e.relatedTarget : null;
    fid = (layer && layer.defaultOptions && layer.defaultOptions.leafletEdit.source_fid) || 0;
  } catch (err) {}
  if (typeof openFileDetail === "function") {
    openFileDetail(fid);
  }
}

/// Ouvre la popup tactile (tap) avec les actions métier de la trace.
/// Remplace le contextmenu sur mobile : 1 tap = ouvre, 1 tap = action.
function openTracePopup(e) {
  if (!e || !e.relatedTarget || !map || !map.lMap) {
    return;
  }
  var layer = e.relatedTarget;
  var latlng = e.latlng || (layer.getBounds ? layer.getBounds().getCenter() : map.lMap.getCenter());
  var evtLike = { relatedTarget: layer, latlng: latlng };
  var actions = buildTraceActions(evtLike);

  var title = "Trace";
  try {
    var opts = layer.defaultOptions && layer.defaultOptions.leafletEdit;
    if (opts && opts.description) {
      title = opts.description;
    } else if (opts && opts.filename) {
      title = opts.filename;
    }
  } catch (err) {}

  var html = '<div class="leaflet-edit-trace-popup" data-leaflet-id="' + layer._leaflet_id + '">';
  html += '<div class="leaflet-edit-trace-popup-title">' + jQuery("<div>").text(title).html() + "</div>";
  html += '<div class="leaflet-edit-trace-popup-actions">';
  actions.forEach(function (action) {
    var disabled = action.enabled ? "" : " disabled";
    var icon = action.iconCls ? '<i class="' + action.iconCls + '" aria-hidden="true"></i> ' : "";
    html += '<button type="button" class="leaflet-edit-trace-btn" data-action="' +
      action.key + '"' + disabled + ">" + icon + jQuery("<span>").text(action.text).html() + "</button>";
  });
  html += "</div></div>";

  var popup = L.popup({ closeButton: true, maxWidth: 280, className: "leaflet-edit-trace-popup-wrap" })
    .setLatLng(latlng)
    .setContent(html)
    .openOn(map.lMap);

  // Délégation : un seul listener, compatible tactile.
  jQuery(".leaflet-edit-trace-popup-actions .leaflet-edit-trace-btn").off("click.leafletEdit").on("click.leafletEdit", function (clickEvt) {
    clickEvt.preventDefault();
    clickEvt.stopPropagation();
    var key = jQuery(this).data("action");
    var target = actions.filter(function (a) { return a.key === key; })[0];
    if (!target || !target.enabled) {
      return;
    }
    map.lMap.closePopup(popup);
    try {
      target.callback(evtLike);
    } catch (err) {
      console.error("[leaflet_edit] popup action " + key + " failed:", err);
    }
  });
}

const MENU = {
  showcoord: 0,
  sep1: 1,
  editlayer: 2,
  filedetail: 3,
  cutline: 4,
  joinline: 5,
  deletelay: 6,
  sep2: 7,
  save: 8,
  exportgpx: 9,
  exportgpxall: 10,
  exportgpxallmerge: 11,
  sep3: 12,
  importfile: 13,
  sep4: 14,
  simplify: 15,
  closemenu: 16,
  styleedit: 17,
};

function evtContextShow(e) {
  console.log(e);
  if (isTouchDevice()) {
    return;
  }
  if (!e.relatedTarget) {
    return;
  }
  if (isUpdated(e.relatedTarget)) {
    e.contextmenu.setDisabled(MENU.save, false);
  } else {
    e.contextmenu.setDisabled(MENU.save, true);
  }
  if (e.relatedTarget.pm.enabled()) {
    e.contextmenu.setDisabled(MENU.editlayer, true);
    e.contextmenu.setDisabled(MENU.finedit, false);
  } else {
    e.contextmenu.setDisabled(MENU.editlayer, false);
    e.contextmenu.setDisabled(MENU.finedit, true);
  }
}

function defineContextMenu() {
  // Construit depuis la source unique buildTraceActions() pour rester
  // synchronisé avec la popup tactile. Les séparateurs gardent les
  // index MENU.* existants utilisés par evtContextShow().
  var evtLike = { relatedTarget: null, latlng: null };
  var byKey = {};
  buildTraceActions(evtLike).forEach(function (a) {
    byKey[a.key] = a;
  });
  function item(key) {
    var a = byKey[key];
    return { text: a.text, iconCls: a.iconCls, callback: a.callback };
  }
  let menu = [];
  menu[MENU.showcoord] = item("showcoord");
  menu[MENU.sep1] = "-";
  menu[MENU.editlayer] = item("editlayer");
  menu[MENU.filedetail] = item("filedetail");
  menu[MENU.cutline] = item("cutline");
  menu[MENU.joinline] = item("joinline");
  menu[MENU.deletelay] = item("deletelay");
  menu[MENU.sep2] = "-";
  menu[MENU.save] = item("save");
  menu[MENU.exportgpx] = item("exportgpx");
  menu[MENU.exportgpxall] = item("exportgpxall");
  menu[MENU.exportgpxallmerge] = item("exportgpxallmerge");
  menu[MENU.sep3] = "-";
  menu[MENU.importfile] = item("importfile");
  menu[MENU.sep4] = "-";
  menu[MENU.simplify] = item("simplify");
  menu[MENU.closemenu] = item("closemenu");
  menu[MENU.styleedit] = item("styleedit");

  let context_menu = {
    contextmenu: true,
    contextmenuWidth: 140,
    contextmenuItems: menu,
  };

  return context_menu;
}

function evtMapDrawstart(e) {
  console.log(e);
}
function evtMapDrawend(e) {
  console.log(e);
  // Dessin annulé (Échap) avec un fichier en attente : oublie le choix
  // (après un pm:create réussi, pendingNewTrace est déjà consommé).
  try {
    if (map && map.lMap && map.lMap.leafletEdit && map.lMap.leafletEdit.pendingNewTrace) {
      map.lMap.leafletEdit.pendingNewTrace = null;
      leafletEditNotify("info", "Nouvelle trace", "Dessin annulé.");
    }
  } catch (err) {}
  // Session de dessin terminée (création ou annulation) : la barre
  // Geoman se referme (no-op si déjà masquée).
  try {
    if (typeof hideGeomanToolbar === "function") {
      hideGeomanToolbar();
    }
  } catch (errHide) {}
}

function evtMapCreate(e) {
  // Création guidée ("Nouvelle trace" de la barre métier) : le fichier
  // a déjà été choisi avant le dessin, on crée directement côté serveur.
  try {
    if (map && map.lMap && map.lMap.leafletEdit && map.lMap.leafletEdit.pendingNewTrace) {
      createTraceFromDraw(e);
      // Fin de création (tracé terminé) : la barre Geoman se referme.
      try {
        if (typeof hideGeomanToolbar === "function") {
          hideGeomanToolbar();
        }
      } catch (errHide) {}
      return;
    }
  } catch (err) {}
  // Fenêtre Leaflet native (L.control.window) : fonctionne en plein écran
  // et sur mobile, contrairement au dialog jQuery UI. Les <select> sont
  // natifs (pas de select2) pour éviter les problèmes de dropdown.
  var drawnLayer = e.layer;

  var contentHtml =
    '<div class="leaflet-edit-assign">' +
    '<div class="leaflet-edit-assign-group">' +
    "<label><b>Quel groupe de traces</b></label>" +
    '<select class="leaflet-edit-assign-layers" style="width:100%"></select>' +
    "</div>" +
    '<div class="leaflet-edit-assign-group">' +
    "<label><b>Quel type de trace</b></label>" +
    '<select class="leaflet-edit-assign-types" style="width:100%"></select>' +
    "</div>" +
    "</div>";

  var win = L.control.window(map.lMap, {
    title: "Affectation de la trace",
    content: contentHtml,
    modal: true,
    visible: false,
    position: "top",
    prompt: {
      buttonOK: "Ok",
      buttonCancel: "Cancel",
      callback: function () {
        var layersSel = win.getContainer().querySelector(".leaflet-edit-assign-layers");
        var typesSel = win.getContainer().querySelector(".leaflet-edit-assign-types");
        var layId = layersSel ? layersSel.value : "-1";
        var typeKey = typesSel ? typesSel.value : null;
        // Nouveau modèle : 1 trace = 1 layer (registre par tid).
        var origin = (map.leafletEditTraces && map.leafletEditTraces[layId]) || null;
        if (!origin || typeKey === null || typeKey === "") {
          drawnLayer.remove();
          return;
        }
        // Copie les propriétés du type choisi.
        var trace = drawnLayer.toGeoJSON();
        try {
          trace.properties = JSON.parse(JSON.stringify(origin.feature.properties || {}));
        } catch (error) {
          console.error(error);
        }
        addData(layId, trace, origin);
        // Autorise la sauvegarde de ce calque.
        setUpdated(origin);
        drawnLayer.remove();
      },
    },
  });
  // Annulation via la croix : retire le tracé dessiné.
  win.on("close hide", function () {
    try {
      if (map.lMap.hasLayer(drawnLayer)) {
        drawnLayer.remove();
      }
    } catch (err) {}
  });
  win.show();

  var box = win.getContainer();
  var layersSel = box.querySelector(".leaflet-edit-assign-layers");
  var typesSel = box.querySelector(".leaflet-edit-assign-types");

  function fillLayers() {
    layersSel.innerHTML = "";
    var empty = document.createElement("option");
    empty.value = "-1";
    empty.textContent = "";
    layersSel.appendChild(empty);
    // Nouveau modèle : 1 trace = 1 layer (registre par tid).
    Object.keys((map && map.leafletEditTraces) || {}).forEach(function (tid) {
      var value = map.leafletEditTraces[tid];
      var label = "Trace " + tid;
      try {
        label = (value.defaultOptions && value.defaultOptions.leafletEdit.description) || label;
      } catch (err) {}
      var opt = document.createElement("option");
      opt.value = tid;
      opt.textContent = label;
      layersSel.appendChild(opt);
    });
  }

  function fillTypes(origin) {
    typesSel.innerHTML = "";
    var listeTypes = {};
    // Le "type" proposé = le type géométrique / propriété type de la
    // trace d'origine choisie (1 seule trace, pas un groupe).
    var typeVal = "N/A";
    try {
      typeVal = (origin.feature && origin.feature.properties && origin.feature.properties.type) || "N/A";
    } catch (err) {}
    var opt = document.createElement("option");
    opt.value = "origin";
    opt.textContent = typeVal;
    typesSel.appendChild(opt);
    listeTypes[typeVal] = { key: "origin", layers: [origin] };
    return listeTypes;
  }

  var currentTypes = {};
  fillLayers();
  layersSel.addEventListener("change", function () {
    var origin = (map.leafletEditTraces && map.leafletEditTraces[layersSel.value]) || null;
    if (!origin) {
      typesSel.innerHTML = "";
      currentTypes = {};
      return;
    }
    currentTypes = fillTypes(origin);
  });
  typesSel.addEventListener("change", function () {
    var selected = typesSel.options[typesSel.selectedIndex];
    var label = selected ? selected.textContent : null;
    if (label && currentTypes[label]) {
      flash_features(currentTypes[label].layers, 2000);
    }
  });
}

function requestFullscreen(id) {
  var elem = jQuery(id)[0],
    isFullscreenSupported = false;
  if (elem.requestFullscreen) {
    elem.requestFullscreen();
    isFullscreenSupported = true;
  } else if (elem.msRequestFullscreen) {
    elem.msRequestFullscreen();
    isFullscreenSupported = true;
  } else if (elem.mozRequestFullScreen) {
    elem.mozRequestFullScreen();
    isFullscreenSupported = true;
  } else if (elem.webkitRequestFullscreen) {
    elem.webkitRequestFullscreen();
    isFullscreenSupported = true;
  }
  return isFullscreenSupported;
}

function evtLayerEdit(e) {
  console.log(e);
  // update distanceMarkers on each change
  if (e.layer.updateDistanceMarkers) {
    e.layer.updateDistanceMarkers(map.lMap);
  }
}

function evtLayerUpdate(e) {
  console.log(e);
  setUpdated(e.layer);
}
// var map1 = L.map('map', context_menu);
/// Appui long tactile : le 'click' Leaflet ne distingue pas tap et appui
/// long. On mesure nous-mêmes (touchstart -> click) : durée minimale +
/// déplacement maximal. Branché une fois par carte, paresseusement.
/// Tap = sélection seule ; appui long = popup d'actions ; déplacement
/// (panoramique, pincement) = jamais de popup.
var LE_LONGPRESS_MS = 550;
var LE_LONGPRESS_PX = 12;
var leTouchBegin = null;
var leTouchMoved = false;
function wireLongPress() {
  try {
    if (!map || !map.lMap || typeof map.lMap.getContainer !== "function") {
      return;
    }
    var le = (map.lMap.leafletEdit = map.lMap.leafletEdit || {});
    if (le.longPressWired) {
      return;
    }
    var container = map.lMap.getContainer();
    container.addEventListener("touchstart", function (ev) {
      try {
        if (ev.touches && ev.touches.length === 1) {
          leTouchBegin = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, time: Date.now() };
          leTouchMoved = false;
        } else {
          leTouchBegin = null;
          leTouchMoved = true;
        }
      } catch (e1) {
        leTouchBegin = null;
      }
    }, { passive: true });
    container.addEventListener("touchmove", function (ev) {
      try {
        if (!leTouchBegin || !ev.touches || !ev.touches.length) {
          return;
        }
        var dx = ev.touches[0].clientX - leTouchBegin.x;
        var dy = ev.touches[0].clientY - leTouchBegin.y;
        if (dx * dx + dy * dy > LE_LONGPRESS_PX * LE_LONGPRESS_PX) {
          leTouchMoved = true;
        }
      } catch (e2) {}
    }, { passive: true });
    le.longPressWired = true;
  } catch (err) {}
}
function leWasLongPress() {
  var result = false;
  try {
    wireLongPress();
    if (leTouchBegin && !leTouchMoved) {
      result = Date.now() - leTouchBegin.time >= LE_LONGPRESS_MS;
    }
  } catch (err) {
    result = false;
  }
  try {
    leTouchBegin = null;
  } catch (e3) {}
  return result;
}

function evtFeatureClick(e) {
  console.log(e);
  // 1er clic sur la trace = sélection (surbrillance) + trace courante
  // pour la barre métier. 2e clic sur la MÊME trace = désélection
  // (toggle). Sur tactile, SEUL un appui long ouvre la popup d'actions
  // (un tap ne fait que sélectionner : plus ergonomique, évite les
  // popups intempestives). Le clic droit garde le contextmenu complet
  // sur desktop.
  if (!e || !e.sourceTarget) {
    return;
  }
  // Ne pas changer la sélection pendant une édition Geoman en cours,
  // ni pendant une édition de style (le panneau StyleEditor gère ses
  // propres clics ; chaque clic y basculerait sinon la sélection).
  var editing = false;
  try {
    editing = !!(e.sourceTarget.pm && typeof e.sourceTarget.pm.enabled === "function" && e.sourceTarget.pm.enabled());
  } catch (err) {}
  if (!editing && typeof isStyleEditorActive === "function" && isStyleEditorActive()) {
    return;
  }
  if (!editing) {
    if (isSelected(e.sourceTarget)) {
      // Toggle : re-cliquer la trace sélectionnée la désélectionne.
      unselect_feature(e.sourceTarget);
      try {
        if (map.lMap.leafletEdit && map.lMap.leafletEdit.currentTrace === e.sourceTarget) {
          map.lMap.leafletEdit.currentTrace = null;
        }
      } catch (err) {}
    } else {
      // Tap mobile : sélection + affichage du label (pas de survol).
      select_feature(e.sourceTarget, 0, e.latlng);
      try {
        if (typeof setCurrentTrace === "function") {
          setCurrentTrace(e.sourceTarget);
        }
      } catch (err) {}
    }
  } else {
    try {
      if (typeof setCurrentTrace === "function") {
        setCurrentTrace(e.sourceTarget);
      }
    } catch (err) {}
  }
  // Empêche le handler "click" de la carte de désélectionner aussitôt
  // (le clic remonte de la trace vers la carte : propagation Leaflet,
  // pas DOM, donc stopPropagation ne suffit pas). On pose un timestamp
  // que le handler carte respecte (voir init.drupal.js).
  try {
    if (map && map.lMap) {
      map.lMap.leafletEdit = map.lMap.leafletEdit || {};
      map.lMap.leafletEdit.suppressMapClickUntil = Date.now() + 400;
    }
    if (e.originalEvent && typeof e.originalEvent.stopPropagation === "function") {
      e.originalEvent.stopPropagation();
    }
    if (typeof L !== "undefined" && L.DomEvent && e.originalEvent) {
      L.DomEvent.stopPropagation(e.originalEvent);
    }
  } catch (err) {}
  if (!isTouchDevice()) {
    return;
  }
  if (editing) {
    return;
  }
  // Mobile : tap = sélection seule, appui long = popup d'actions.
  if (!leWasLongPress()) {
    return;
  }
  openTracePopup({
    relatedTarget: e.sourceTarget,
    latlng: e.latlng || null,
  });
}

function evtFeatureContextmenu(e) {
  console.log(e);
}

function evtFeatureDblClick(e) {
  console.log(e);
  // Double-clic = bascule la sélection (surbrillance on/off).
  if (!e || !e.sourceTarget) {
    return;
  }
  if (isSelected(e.sourceTarget)) {
    unselect_feature(e.sourceTarget);
  } else {
    select_feature(e.sourceTarget, 0, e.latlng);
  }
}

function evtLayerMouseover(e) {
  // Logs désactivés : se déclenchent à chaque survol de trace (bruit console).
  // console.log("Mouseover: " + e);
  // e.sourceTarget.addDistanceMarkers();
}

function evtLayerMouseout(e) {
  // Logs désactivés : voir evtLayerMouseover.
  // console.log("Mouseout: " + e);
  // e.sourceTarget.removeDistanceMarkers();
}

function evtFeatureTooltipopen(e) {
  // Points kilométriques au survol : seulement si l'option "Points km"
  // est activée dans la barre Outils (désactivée par défaut).
  // console.log(e);
  try {
    if (typeof isKmPointsEnabled === "function" && !isKmPointsEnabled()) {
      return;
    }
  } catch (err) {}
  if (e.sourceTarget && typeof e.sourceTarget.addDistanceMarkers === "function") {
    e.sourceTarget.addDistanceMarkers();
  }
}

function evtFeatureTooltipclose(e) {
  // console.log(e);
  if (e.sourceTarget && typeof e.sourceTarget.removeDistanceMarkers === "function") {
    e.sourceTarget.removeDistanceMarkers();
  }
}

// Active / coupe les points km au survol (barre Outils) via core.
function setKmPointsEnabled(enabled) {
  var app = leafletEditCoreApp();
  if (app) {
    app.toolService.setKmPointsEnabled(enabled);
  }
}

function isKmPointsEnabled() {
  var app = leafletEditCoreApp();
  if (app) {
    return app.toolService.isKmPointsEnabled();
  }
  return false;
}

// -- Édition interactive du style (plugin leaflet-styleeditor) -------------
// Le panneau StyleEditor applique chaque réglage DIRECTEMENT sur la
// couche (layer.setStyle) et émet 'styleeditor:changed' sur la carte à
// chaque fois. Notre handler récupère le style de la couche, le mémorise
// (defaultOptions.style + recapture orig_style) et marque la trace comme
// modifiée : la sauvegarde (Save) persiste alors le style via
// getTraceBaseStyle(), exactement comme après une édition validée.
// Lancement : barre métier "Style interactif" ou menu contextuel (la
// trace courante ou visée). La librairie est chargée en dur par
// LeafletEditService (plus d'option 'styleeditor' dans la config).
// Monte (une fois) le contrôle StyleEditor et branche le signal.
// Usage programmatique doc : L.control.styleEditor() + enable(layer),
// SANS addControl : aucun bouton carte n'est créé. On rejoue uniquement
// ce que onAdd() fait d'utile pour notre version vendored : options.map
// + createUi() (panneau + styleForm ; le controlDiv bouton reste détaché
// du DOM, donc invisible par construction, sans CSS spécifique).
// Point d'entrée unique = barre métier / menu contextuel.
function ensureStyleEditor() {
  var app = leafletEditCoreApp();
  return (app && app.services.styleSession)
    ? app.services.styleSession.ensureEditor()
    : null;
}

// Le panneau StyleEditor est-il ouvert (mode édition) ?
function isStyleEditorActive() {
  var app = leafletEditCoreApp();
  return !!(app && app.services.styleSession && app.services.styleSession.isActive());
}

// Une édition géométrique Geoman est-elle en cours (édition ou dessin) ?
function isGeomanBusy() {
  var app = leafletEditCoreApp();
  return !!(app && app.adapters.geoman && app.adapters.geoman.isBusy(app.traceStore.list()));
}

// Ouvre le StyleEditor sur une trace explicite (menu contextuel / popup)
// ou délègue l'action courante (toggle / trace courante) au core.
function editStyleInteractive(e) {
  var app = leafletEditCoreApp();
  if (!app) {
    return;
  }
  var layer = (e && e.relatedTarget) || null;
  if (layer) {
    return app.services.styleSession.open(layer);
  }
  return app.actions.editStyleInteractive();
}

// Termine la session de style (valide ou restaure le snapshot).
function finishStyleSession(commit) {
  var app = leafletEditCoreApp();
  if (!app) {
    return false;
  }
  return app.services.styleSession.finish(commit);
}

// Flèches de sens des traces (barre Outils), via core/adapters.
var LE_TURF_SIMPLIFY_FALLBACK = {
  tolerance: 0.0001,
  highQuality: true,
};

// Reads the Arrowheads settings configured on the content type via core.
function getArrowsDefaults() {
  var app = leafletEditCoreApp();
  if (app) {
    return app.adapters.arrowheads.defaults();
  }
  return {
    yawn: 50,
    size: "30px",
    frequency: "endonly",
    fill: true,
    contrast: true,
  };
}

// Reads the Turf simplify settings configured on the content type
// (formatter 'Turf Settings'), with safe fallbacks.
function getTurfSimplifyOptions() {
  var out = {
    tolerance: LE_TURF_SIMPLIFY_FALLBACK.tolerance,
    highQuality: LE_TURF_SIMPLIFY_FALLBACK.highQuality,
  };
  try {
    var turf = drupalSettings[mapid] &&
      drupalSettings[mapid].leaflet_edit &&
      drupalSettings[mapid].leaflet_edit.turf;
    var cfg = turf && turf.simplify;
    if (!cfg) {
      return out;
    }
    var tolerance = parseFloat(cfg.tolerance);
    if (!isNaN(tolerance) && tolerance >= 0) {
      out.tolerance = tolerance;
    }
    out.highQuality = !!cfg.high_quality;
  } catch (err) {}
  return out;
}

// Is the Turf 'simplify' operation enabled on the content type ?
// (Absent settings = legacy displays : enabled.)
function isTurfSimplifyEnabled() {
  try {
    var turf = drupalSettings[mapid] &&
      drupalSettings[mapid].leaflet_edit &&
      drupalSettings[mapid].leaflet_edit.turf;
    if (!turf || !turf.operations) {
      return true;
    }
    return !!turf.operations.simplify;
  } catch (err) {
    return true;
  }
}

// Le plugin leaflet-arrowheads est-il chargé ?
function arrowsPluginLoaded() {
  var app = leafletEditCoreApp();
  return app ? app.adapters.arrowheads.pluginLoaded() : false;
}

function isArrowsEnabled() {
  var app = leafletEditCoreApp();
  return app ? app.toolService.isArrowsEnabled() : false;
}

// Retire les flèches d'une trace (sans toucher à l'état global).
function clearArrows(layer) {
  var app = leafletEditCoreApp();
  if (app) {
    app.toolService.clearArrows(layer);
  }
}

// (Dé)applique les flèches à UNE trace selon l'état global.
function refreshArrows(layer) {
  var app = leafletEditCoreApp();
  if (app) {
    app.toolService.refreshArrows(layer);
  }
}

// Active / coupe les flèches de sens (barre Outils).
function setArrowsEnabled(enabled) {
  var app = leafletEditCoreApp();
  if (app) {
    app.toolService.setArrowsEnabled(enabled);
  }
}

function evtFeatureVertexadded(e) {
  console.log("Vertexadded: " + e);
}

function evtFeatureVertexremoved(e) {
  console.log("Vertexremoved: " + e);
}

function evtFeatureVertexclick(e) {
  console.log("Vertexclick: " + e);
}

function evtFeatureSnapdrag(e) {
  console.log("Snapdrag: " + e);
}

function evtFeatureMarkerdragStart(e) {
  console.log("MarkerdragStart: " + e);
  // map.lMap.notification.info("Info", "DragStart");
  // disable map dragging when moving vertex
  map.lMap.dragging._enabled = false;
}

function evtFeatureMarkerdragEnd(e) {
  console.log("MarkerdragEnd: " + e);
  // map.lMap.notification.info("Info", "DragEnd");
  map.lMap.dragging._enabled = true;
}

function evtPanelAdd(e) {
  console.log("PanelAdd: " + e);
}

function showCoordinates(e) {
  var le = (e.relatedTarget.defaultOptions && e.relatedTarget.defaultOptions.leafletEdit) ||
    (e.relatedTarget.options && e.relatedTarget.options.leafletEdit) || {};
  alert(
    e.latlng +
      "\nColor: " +
      e.relatedTarget.options.color +
      "\nTrace ID: " +
      (le.tid || "?") +
      "\nFichier: " +
      (le.filename || "—") +
      "\nisUpdated: " +
      isUpdated(e.relatedTarget) +
      "(any updated: " +
      anyUpdated().length +
      ")" +
      "\nisSelected: " +
      isSelected(e.relatedTarget) +
      "(any selected: " +
      anySelected().length +
      ")"
  );
}

function editLayer(e) {
  var app = leafletEditCoreApp();
  if (!app) {
    return false;
  }
  return app.services.traceEdit.editTrace(e && e.relatedTarget);
}

function finEditLayer(e, save) {
  var app = leafletEditCoreApp();
  if (!app) {
    return false;
  }
  return app.services.traceEdit.finishEdit(e && e.relatedTarget, save);
}

function moveValidation(layer, marker, event) {
  return true;
}

function removeValidation(obj) {
  evt = obj.event;
  return true;
}

function leafletEditEndpoint(key, fallback) {
  var url = fallback;
  try {
    var settings = drupalSettings[mapid] && drupalSettings[mapid].leaflet_edit;
    if (settings && settings.endpoints && settings.endpoints[key]) {
      url = settings.endpoints[key];
    }
  } catch (e) {}
  // Les routes POST exigent un token CSRF en query (?token=...), lié au
  // chemin EXACT de la route (ex: 'leaflet-edit/trace/848'). Le JS le
  // récupère via l'endpoint csrf-token (endpoints.csrfTokenUrl + path).
  if ((key === "saveTrace") && url.indexOf("token=") === -1) {
    try {
      var settings2 = drupalSettings[mapid] && drupalSettings[mapid].leaflet_edit;
      var tokenUrl = (settings2 && settings2.endpoints && settings2.endpoints.csrfTokenUrl) || null;
      var path = url.replace(/^\//, "").split("?")[0];
      if (tokenUrl) {
        jQuery.ajax({ url: tokenUrl + encodeURIComponent(path), async: false }).done(function (data) {
          if (data && data.token) {
            url += (url.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(data.token);
          }
        });
      }
    } catch (e2) {}
  }
  return url;
}

function leafletEditNotify(type, title, message) {
  var app = leafletEditCoreApp();
  if (app) {
    app.notify(type, title, message);
    return;
  }
  try {
    if (type === "error") {
      console.error("[leaflet_edit] " + title + ": " + message);
    } else {
      console.log("[leaflet_edit] " + title + ": " + message);
    }
  } catch (e) {}
}

// -- Fenêtre modale "opération en cours" (bloque les interactions) ---------
// Utilisée pendant le Save : empêche l'utilisateur de lancer d'autres
// opérations tant que la requête AJAX n'a pas répondu.
function showBusyModal(title, message) {
  hideBusyModal();
  if (!map || !map.lMap || typeof L.control.window !== "function") {
    return null;
  }
  var win = L.control.window(map.lMap, {
    title: title || "Opération en cours",
    content: '<div class="leaflet-edit-busy"><div class="leaflet-edit-spinner"></div><p>' +
      jQuery("<div>").text(message || "Veuillez patienter…").html() + "</p></div>",
    modal: true,
    visible: false,
    position: "top",
    closeButton: false,
  });
  win.show();
  map.lMap.leafletEdit = map.lMap.leafletEdit || {};
  map.lMap.leafletEdit.busyModal = win;
  return win;
}

function hideBusyModal() {
  try {
    if (map && map.lMap && map.lMap.leafletEdit && map.lMap.leafletEdit.busyModal) {
      var win = map.lMap.leafletEdit.busyModal;
      map.lMap.leafletEdit.busyModal = null;
      win.close();
    }
  } catch (err) {}
}

// Construit les champs POST pour la création d'une trace (testable).
// pending: {mode: 'existing'|'new', fid, filename, label}.
function buildCreateTraceFields(pending, geojson, nid, label) {
  var fields = {
    nid: nid,
    geojson: JSON.stringify(geojson),
    label: label,
  };
  if (pending && pending.mode === "existing" && parseInt(pending.fid, 10) > 0) {
    fields.fid = String(parseInt(pending.fid, 10));
  } else if (pending && pending.mode !== "existing" && pending.filename) {
    fields.filename = pending.filename;
  }
  return fields;
}

// Crée côté serveur la trace dessinée (flux "Nouvelle trace").
// Le fichier a été choisi AVANT le dessin : existant (fid) ou nouveau
// (filename, créé par le serveur). Enregistre ensuite la couche avec
// son vrai tid (plus de "drawn-*" unsauvegardable).
function createTraceFromDraw(e) {
  var pending = null;
  try {
    pending = map.lMap.leafletEdit.pendingNewTrace || null;
    map.lMap.leafletEdit.pendingNewTrace = null;
  } catch (err) {}
  var drawnLayer = e && e.layer;
  var geojson = null;
  try {
    geojson = drawnLayer ? drawnLayer.toGeoJSON() : null;
  } catch (err2) {}
  if (!pending || !drawnLayer || !geojson || !geojson.geometry) {
    try {
      if (drawnLayer && drawnLayer.remove) {
        drawnLayer.remove();
      }
    } catch (err3) {}
    leafletEditNotify("error", "Nouvelle trace", "Dessin inexploitable.");
    return;
  }
  var label = pending.label || "Trace";
  var nid = null;
  try {
    nid = drupalSettings[mapid] && drupalSettings[mapid].leaflet_edit && drupalSettings[mapid].leaflet_edit.nid;
  } catch (err4) {}
  var fields = buildCreateTraceFields(pending, geojson, nid, label);
  var fd = new FormData();
  Object.keys(fields).forEach(function (k) {
    fd.append(k, fields[k]);
  });

  showBusyModal("Création", "Création de la trace en cours…");

  // Token CSRF lié au chemin EXACT 'leaflet-edit/trace' (voir saveEntity).
  var createBase = leafletEditEndpoint("createTrace", "/leaflet-edit/trace");
  createBase = createBase.split("?")[0];
  var createUrl = createBase;
  try {
    var settings = drupalSettings[mapid] && drupalSettings[mapid].leaflet_edit;
    var tokenUrl = (settings && settings.endpoints && settings.endpoints.csrfTokenUrl) || null;
    var createPath = createUrl.replace(/^\//, "").split("?")[0];
    if (tokenUrl) {
      jQuery.ajax({ url: tokenUrl + encodeURIComponent(createPath), async: false }).done(function (data) {
        if (data && data.token) {
          createUrl += (createUrl.indexOf("?") === -1 ? "?" : "&") + "token=" + encodeURIComponent(data.token);
        }
      });
    }
  } catch (err5) {}

  jQuery.ajax({
    url: createUrl,
    type: "post",
    data: fd,
    contentType: false,
    processData: false,
    success: function (response) {
      hideBusyModal();
      if (!response || !response.success || !response.trace_id) {
        try {
          drawnLayer.remove();
        } catch (err6) {}
        leafletEditNotify("error", "Nouvelle trace", "Création refusée : " + ((response && response.message) || "?"));
        return;
      }
      var tid = parseInt(response.trace_id, 10);
      var sourceFid = parseInt(response.source_fid || 0, 10) || 0;
      var filename = response.filename || "";
      var groupName = filename !== "" ? filename : "Traces";
      try {
        drawnLayer.remove();
      } catch (err7) {}
      // Reconstruit une couche propre (même modèle que le chargement
      // bbox) avec le contexte serveur (vrai tid, révision, fichier).
      var feature = {
        type: "Feature",
        geometry: geojson.geometry,
        properties: {
          _trace_id: tid,
          _revision_id: response.revision_id || null,
          _label: label,
          _source: filename,
          _source_fid: sourceFid,
        },
        style: response.style || { color: "#3388ff", weight: 3 },
      };
      var sub = L.geoJSON(feature, {
        pointToLayer: function (f, latlng) {
          return L.circleMarker(latlng, f.style || { color: "red", weight: 5 });
        },
      });
      sub.eachLayer(function (value) {
        value.defaultOptions = value.defaultOptions || {};
        value.defaultOptions.leafletEdit = {
          nid: nid,
          tid: tid,
          revision_id: response.revision_id || null,
          description: label,
          filename: filename,
          source_fid: sourceFid,
          _selected: false,
          _updated: false,
        };
        value.defaultOptions.style = feature.style;
        value.feature = value.feature || feature;
        if (label) {
          try {
            value.bindTooltip(label, { sticky: true });
          } catch (err8) {}
        }
        processLoadedData(value);
        if (map && typeof map.registerTraceLayer === "function") {
          map.registerTraceLayer(value, tid, label, groupName, false);
        } else {
          try {
            value.addTo(map.lMap);
          } catch (err9) {}
          map.leafletEditTraces[tid] = value;
        }
        if (map && typeof map.indexTraceFile === "function") {
          map.indexTraceFile(tid, sourceFid, groupName);
        }
        // Sélection visuelle (non bloquant : ne doit jamais empêcher
        // la notification de succès ci-dessous).
        try {
          if (typeof select_feature === "function") {
            select_feature(value);
          }
          if (typeof setCurrentTrace === "function") {
            setCurrentTrace(value);
          }
        }
        catch (err12) {}
      });
      leafletEditNotify("success", "Nouvelle trace", "Trace " + tid + " créée dans " + (filename !== "" ? filename : "Sans fichier") + ".");
    },
    error: function (xhr) {
      hideBusyModal();
      try {
        drawnLayer.remove();
      } catch (err10) {}
      var detail = "";
      try {
        var resp = xhr && xhr.responseJSON ? xhr.responseJSON : null;
        if (resp && (resp.message || resp.error)) {
          detail = " - " + (resp.message || resp.error);
        }
      } catch (err11) {}
      leafletEditNotify("error", "Nouvelle trace", "Création impossible (" + xhr.status + ")" + detail);
    },
  });
}

function saveEntity(e) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.save) {
    return app.services.save.saveTrace(e && e.relatedTarget);
  }
  console.warn("[leaflet_edit] Service save core indisponible.");
  return false;
}

async function exportGPX(e) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.export) {
    return app.services.export.exportCurrent(e && e.relatedTarget);
  }
  console.warn("[leaflet_edit] Service export core indisponible.");
  return false;
}

async function exportGPXAll(e) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.export) {
    return app.services.export.exportAll(e && e.relatedTarget);
  }
  console.warn("[leaflet_edit] Service export core indisponible.");
  return false;
}

async function exportGPXAllMerge(e) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.export) {
    return app.services.export.exportMerge(e && e.relatedTarget);
  }
  console.warn("[leaflet_edit] Service export core indisponible.");
  return false;
}

async function exportGPX__(e) {
  console.log("exportGPX");
  let fileHandle;
  try {
    fileHandle = await getNewFileHandle();
  } catch (ex) {
    if (ex.name === "AbortError") {
      return;
    }
    const msg = "An error occured trying to open the file.";
    console.error(msg, ex);
    alert(msg);
    return;
  }
  try {
    await writeFile(fileHandle, togpx(e.relatedTarget.toGeoJSON()));
  } catch (ex) {
    const msg = "Unable to save file.";
    console.error(msg, ex);
    alert(msg);
    return;
  }
}

async function getNewFileHandle() {
  const options = {
    types: [
      {
        description: "GPX documents",
        accept: {
          "text/plain": [".gpx"],
        },
      },
    ],
  };
  const handle = await window.showSaveFilePicker(options);
  return handle;
}

async function writeFile(fileHandle, contents) {
  // Support for Chrome 82 and earlier.
  if (fileHandle.createWriter) {
    // Create a writer (request permission if necessary).
    const writer = await fileHandle.createWriter();
    // Write the full length of the contents
    await writer.write(0, contents);
    // Close the file and write the contents to disk
    await writer.close();
    return;
  }
  // For Chrome 83 and later.
  // Create a FileSystemWritableFileStream to write to.
  const writable = await fileHandle.createWritable();
  // Write the contents of the file to the stream.
  await writable.write(contents);
  // Close the file and write the contents to disk.
  await writable.close();
}

function simplify(e) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.traceEdit) {
    return app.services.traceEdit.simplifyTrace(e && e.relatedTarget);
  }
  console.warn("[leaflet_edit] Service traceEdit core indisponible.");
  return false;
}

function readLocalFile(e, file_type) {
  // Appels possibles : readLocalFile(evtLike) depuis la popup/panel,
  // ou readLocalFile(null, "GPX") depuis la barre metier.
  if (typeof e === "string" && !file_type) {
    file_type = e;
  } else if (typeof file_type === "undefined" || file_type === null) {
    file_type = "GPX";
  }
  var app = leafletEditCoreApp();
  if (app && app.actions) {
    return file_type === "GeoJSON" ? app.actions.importGeoJSON() : app.actions.importGPX();
  }
  console.warn("[leaflet_edit] Actions core indisponibles pour l'import.");
  return false;
}

function readSingleFile(e) {
  var file = e.target.files[0];
  if (!file) {
    return;
  }
  var file_infos = e.target.files;
  var reader = new FileReader();
  reader.onload = (function (file_infos) {
    var fileInfos = file_infos;
    return function (e) {
      var contents = e.target.result;
      // Display file content
      importTrack(contents, fileInfos);
    };
  })(file);
  reader.readAsText(file);
}

function importTrack(track, file) {
  var app = leafletEditCoreApp();
  if (app && app.services && app.services.import) {
    return app.services.import.importTrack(track, file);
  }
  console.warn("[leaflet_edit] Service import core indisponible.");
  return 0;
}
