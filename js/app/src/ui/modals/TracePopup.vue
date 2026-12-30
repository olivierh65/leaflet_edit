<template>
  <div class="leaflet-edit-modal" @click.self="close">
    <div class="popup-box">
      <div class="popup-header">
        <span class="popup-title">{{ title }}</span>
        <button type="button" class="popup-close" @click="close" aria-label="Fermer">×</button>
      </div>
      <div class="popup-actions">
        <button
          v-for="action in actions"
          :key="action.key"
          type="button"
          class="popup-btn leaflet-edit-trace-btn"
          :class="{ disabled: !isEnabled(action) }"
          :disabled="!isEnabled(action)"
          @click="run(action)"
        >
          <i v-if="action.iconCls" :class="action.iconCls" aria-hidden="true"></i>
          <span class="popup-btn-label">{{ action.text }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Popup d'actions métier sur une trace (mobile, appui long).
 * Composant Vue : il reçoit les actions (calculées côté legacy JS via
 * buildTraceActions) et exécute leurs callbacks quand on clique sur un bouton.
 * Il ne dépend pas de L.popup ni de jQuery.
 */
const props = defineProps({
  layer: { type: Object, default: null },
  latlng: { type: Object, default: null },
  title: { type: String, default: "Trace" },
  actions: { type: Array, default: () => [] },
});

const emit = defineEmits(["close", "action"]);

function close() {
  emit("close");
}

/**
 * Évalue l'état actif d'une action. Les actions héritées du legacy
 * (buildTraceActions) portent soit un booléen, soit une FONCTION qui
 * reçoit l'événement ({ relatedTarget, latlng }) : une fonction est
 * toujours truthy, il faut donc l'APPELER (sinon les boutons concernés
 * ne sont jamais désactivés alors qu'ils ne s'appliquent pas).
 */
function isEnabled(action) {
  const check = action && action.enabled;
  if (typeof check === "function") {
    try {
      return !!check({ relatedTarget: props.layer, latlng: props.latlng });
    }
    catch (err) {
      return false;
    }
  }
  return !!check;
}

function run(action) {
  if (!action || !isEnabled(action)) {
    return;
  }
  emit("action", action);
}
</script>

<style scoped>
.leaflet-edit-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100000;
}
.popup-box {
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 28px rgb(15 23 42 / 22%);
  min-width: 260px;
  max-width: min(340px, calc(100vw - 24px));
  overflow: auto;
}
.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid rgb(15 23 42 / 10%);
}
.popup-title { font-weight: 600; font-size: 1rem; color: #1f2937; }
.popup-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  padding: 0 0.4rem;
  cursor: pointer;
}
.popup-actions { padding: 0.4rem; display: flex; flex-direction: column; gap: 0.2rem; }
.popup-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0.6rem 0.8rem;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: #1f2937;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.25;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
}
.popup-btn i { width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.popup-btn-label { overflow-wrap: anywhere; }
.popup-btn.disabled { color: #9ca3af; cursor: not-allowed; opacity: 0.6; }
.popup-btn:not(.disabled):hover { background: #f1f5f9; }
</style>
