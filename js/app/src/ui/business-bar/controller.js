import { createApp } from "vue";
import BusinessBar from "./BusinessBar.vue";
import { buildBusinessBarModel } from "./model.js";
import { createLegacyBridge } from "../../core/legacy-bridge.js";

/**
 * Mounts the Vue business bar through the Leaflet adapter. The Vue
 * component receives only a model, command maps and the core event bus.
 */
export function mountBusinessBar({ context, toolService, adapters, events, version }) {
  const editState = context.editState();
  if (editState.businessBar) {
    try {
      adapters.leaflet.removeControl(editState.businessBar);
    }
    catch (err) {}
  }

  const model = buildBusinessBarModel({
    context,
    toolService,
    legacy: createLegacyBridge(),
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
        bundleVersion: version || "inconnue",
      });
      vueApp = createApp(BusinessBar, {
        groups: model.groups,
        commands: model.commands,
        activeChecks: model.activeChecks,
        bus: events,
      });
      try {
        vueApp.mount(container);
      }
      catch (err) {
        console.error("[leaflet_edit] Vue business bar:", err);
        vueApp = null;
      }
    },
    onRemove() {
      try {
        if (vueApp && typeof vueApp.unmount === "function") {
          vueApp.unmount();
        }
      }
      catch (err) {}
      vueApp = null;
    },
  });

  editState.businessBar = control;
  editState.businessBarEngine = "vue";
  return control;
}
