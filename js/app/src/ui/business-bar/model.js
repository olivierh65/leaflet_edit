import { ICONS } from "./icons.js";

/**
 * Builds the business bar model from permissions, enabled tools and core
 * services. Tools call the core ToolService directly and business actions
 * call the core ActionService; the UI never reaches legacy globals.
 */
export function buildBusinessBarModel({ context, toolService, actions }) {
  const can = context.can;
  const tool = context.toolEnabled;

  const fileItems = [];
  if (can("importGPX") && tool("leaflet.togeojson")) {
    fileItems.push({
      icon: ICONS.import,
      title: "Import GPX",
      command: () => actions.importGPX(),
    });
    fileItems.push({
      icon: ICONS.import,
      title: "Import GeoJSON",
      command: () => actions.importGeoJSON(),
    });
  }
  if (can("save")) {
    fileItems.push({
      icon: ICONS.save,
      title: "Save (trace courante)",
      command: () => actions.saveCurrentTrace(),
    });
    fileItems.push({
      icon: ICONS.saveAll,
      title: "Save (tout)",
      command: () => actions.saveAllTraces(),
    });
  }
  if (can("exportGPX") && tool("leaflet.togpx")) {
    fileItems.push({
      icon: ICONS.export,
      title: "Export GPX",
      command: () => actions.exportCurrentTrace(),
    });
    fileItems.push({
      icon: ICONS.export,
      title: "Export GPX (All)",
      command: () => actions.exportAllTraces(),
    });
    fileItems.push({
      icon: ICONS.export,
      title: "Export GPX (All Merge)",
      command: () => actions.exportAllMergeTraces(),
    });
  }

  const editItems = [];
  if (can("edit") && tool("leaflet-geoman")) {
    editItems.push({
      icon: ICONS.newTrace,
      title: "Nouvelle trace",
      command: () => actions.openNewTraceDialog(),
    });
    editItems.push({
      icon: ICONS.edit,
      title: "Editer la trace",
      command: () => actions.editCurrentTrace(),
    });
  }
  if (can("edit")) {
    // Infos et Détail fichier ouvrent des fenêtres L.control.window.
    if (tool("leaflet.control-window")) {
      editItems.push({
        icon: ICONS.info,
        title: "Infos / Style",
        command: () => actions.showTraceInfo(),
      });
    }
    editItems.push({
      icon: ICONS.style,
      title: "Style interactif",
      command: () => actions.editStyleInteractive(),
    });
    // Détail par fichier : nom + style modifiables pour chaque trace
    // du fichier geojson contenant la trace courante.
    if (tool("leaflet.control-window")) {
      editItems.push({
        icon: ICONS.file,
        title: "Détail fichier (nom + style)",
        command: () => actions.openCurrentFileDetail(),
      });
    }
    if (tool("leaflet.turf")) {
      editItems.push({
        icon: ICONS.simplify,
        title: "Simplifier",
        command: () => actions.simplifyCurrentTrace(),
      });
    }
    editItems.push({
      icon: ICONS.delete,
      title: "Supprimer",
      command: () => actions.deleteCurrentTrace(),
    });
  }

  const toolsItems = [];
  if (tool("leaflet-fullscreen")) {
    toolsItems.push({
      icon: ICONS.fullscreen,
      title: "Plein ecran",
      command: () => toolService.toggleFullscreen(),
      toggle: true,
      isActive: () => toolService.isFullscreen(),
    });
  }
  toolsItems.push({
    icon: ICONS.fit,
    title: "Cadrer les traces",
    command: () => toolService.zoomToTraces(),
  });
  if (tool("leaflet-locatecontrol")) {
    toolsItems.push({
      icon: ICONS.locate,
      title: "Me localiser",
      command: () => toolService.locateMe(),
    });
  }
  if (tool("leaflet-distance-markers")) {
    toolsItems.push({
      icon: ICONS.km,
      title: "Points km au survol",
      command: () => toolService.toggleKmPoints(),
      toggle: true,
      isActive: () => toolService.isKmPointsEnabled(),
    });
  }
  if (tool("leaflet-arrowheads")) {
    toolsItems.push({
      icon: ICONS.arrows,
      title: "Flèches de sens",
      command: () => toolService.toggleArrows(),
      toggle: true,
      isActive: () => toolService.isArrowsEnabled(),
    });
  }

  const groups = [];
  if (fileItems.length) {
    groups.push({
      icon: ICONS.file,
      title: "Fichier : import / save / export",
      shortTitle: "Fichier",
      items: fileItems,
    });
  }
  if (editItems.length) {
    groups.push({
      icon: ICONS.edit,
      title: "Edition des traces",
      shortTitle: "Édition",
      items: editItems,
    });
  }
  groups.push({
    icon: ICONS.tools,
    title: "Outils : plein ecran / cadrage / localisation",
    shortTitle: "Outils",
    items: toolsItems,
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
        toggle: !!item.toggle,
      };
    }),
  }));

  return { groups: vueGroups, commands, activeChecks };
}
