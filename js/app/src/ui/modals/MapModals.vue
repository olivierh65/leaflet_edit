<template>
  <div class="leaflet-edit-map-modals">
    <Modal
      v-if="modalVisible"
      :id="modalId"
      :title="modalTitle"
      :content="modalContent"
      :confirmTitle="modalConfirmTitle"
      :cancelTitle="modalCancelTitle"
      :hasConfirm="modalHasConfirm"
      :hasCancel="modalHasCancel"
      @confirm="handleModalConfirm"
      @cancel="handleModalCancel"
      @close="handleModalClose"
    />
    <StyleEditor
      v-if="styleVisible"
      :layer="styleLayer"
      :confirmTitle="styleConfirmTitle"
      :cancelTitle="styleCancelTitle"
      @save="handleStyleSave"
      @cancel="handleStyleCancel"
      @close="handleStyleClose"
    />
    <TracePopup
      v-if="tracePopupVisible"
      :layer="tracePopupLayer"
      :latlng="tracePopupLatlng"
      :title="tracePopupTitle"
      :actions="tracePopupActions"
      @action="handleTracePopupAction"
      @close="handleTracePopupClose"
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import Modal from "./Modal.vue";
import StyleEditor from "../style/StyleEditor.vue";
import TracePopup from "./TracePopup.vue";

/* ── Global modal state ── */
const modalVisible = ref(false);
const modalId = ref("default");
const modalTitle = ref("");
const modalContent = ref("");
const modalConfirmTitle = ref("Valider");
const modalCancelTitle = ref("Annuler");
const modalHasConfirm = ref(true);
const modalHasCancel = ref(true);
let modalOnConfirm = null;
let modalOnCancel = null;

/* ── Global style-editor state ── */
const styleVisible = ref(false);
const styleLayer = ref(null);
const styleConfirmTitle = ref("Valider");
const styleCancelTitle = ref("Annuler");

/* ── Global trace popup state ── */
const tracePopupVisible = ref(false);
const tracePopupLayer = ref(null);
const tracePopupLatlng = ref(null);
const tracePopupTitle = ref("Trace");
const tracePopupActions = ref([]);

/* ── Exécution d'une action métier du popup (callback legacy) ── */
function handleTracePopupAction(action) {
  if (action && action.callback) {
    try {
      action.callback({ relatedTarget: tracePopupLayer.value, latlng: tracePopupLatlng.value });
    }
    catch (err) {
      console.error("[leaflet_edit][MapModals] trace popup action failed:", err);
    }
  }
  handleTracePopupClose();
}

/* ── Fermeture du popup ── */
function handleTracePopupClose() {
  tracePopupVisible.value = false;
}

/* ── Gestionnaire trace popup ouvert via DOM event ── */
function onTracePopupOpen(event) {
  const detail = event.detail || {};
  if (!detail.layer) return;
  tracePopupVisible.value = true;
  tracePopupLayer.value = detail.layer;
  tracePopupLatlng.value = detail.latlng || null;
  tracePopupTitle.value = detail.title || "Trace";
  tracePopupActions.value = detail.actions || [];
}

/* ── Gestionnaires modale générique ── */
function onModalOpen(event) {
  const detail = event.detail || {};
  modalId.value = detail.id !== undefined ? detail.id : modalId.value;
  modalTitle.value = detail.title !== undefined ? detail.title : modalTitle.value;
  modalContent.value = detail.content !== undefined ? detail.content : modalContent.value;
  modalConfirmTitle.value = detail.confirmTitle !== undefined ? detail.confirmTitle : modalConfirmTitle.value;
  modalCancelTitle.value = detail.cancelTitle !== undefined ? detail.cancelTitle : modalCancelTitle.value;
  modalHasConfirm.value = detail.hasConfirm !== undefined ? detail.hasConfirm : true;
  modalHasCancel.value = detail.hasCancel !== undefined ? detail.hasCancel : true;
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
    try { modalOnConfirm(); } catch (err) {
      console.error("[leaflet_edit][MapModals] confirm callback error:", err);
    }
  }
  modalVisible.value = false;
  modalOnConfirm = null;
}

function handleModalCancel() {
  if (typeof modalOnCancel === "function") {
    try { modalOnCancel(); } catch (err) {
      console.error("[leaflet_edit][MapModals] cancel callback error:", err);
    }
  }
  modalVisible.value = false;
  modalOnCancel = null;
}

function handleModalClose() {
  modalVisible.value = false;
}

/* ── Gestionnaires StyleEditor ── */
function handleStyleSave(payload) {
  // payload = { layer, style } émis par StyleEditor.vue
  const layer = payload?.layer;
  const style = payload?.style;
  if (layer && style) {
    try {
      layer.setStyle(style);
      layer.defaultOptions = layer.defaultOptions || {};
      layer.defaultOptions.style = Object.assign({}, layer.defaultOptions.style || {}, style);
      layer.orig_style = undefined;
      try { delete layer.orig_style; } catch {}
      layer.leafletEditUpd = true;
    } catch (err) {
      console.error("[leaflet_edit][MapModals] style save error:", err);
    }
  }
  styleVisible.value = false;
}

function handleStyleCancel() {
  styleVisible.value = false;
}

function handleStyleClose() {
  styleVisible.value = false;
}

/* ── Écouteurs DOM ── */
function onModalClose() {
  modalVisible.value = false;
  tracePopupVisible.value = false;
}

onMounted(() => {
  document.addEventListener("leaflet-edit-modal-open", onModalOpen);
  document.addEventListener("leaflet-edit-modal-close", onModalClose);
  document.addEventListener("leaflet-edit-style-open", onStyleOpen);
  document.addEventListener("leaflet-edit-trace-popup-open", onTracePopupOpen);
});

onBeforeUnmount(() => {
  document.removeEventListener("leaflet-edit-modal-open", onModalOpen);
  document.removeEventListener("leaflet-edit-modal-close", onModalClose);
  document.removeEventListener("leaflet-edit-style-open", onStyleOpen);
  document.removeEventListener("leaflet-edit-trace-popup-open", onTracePopupOpen);
});
</script>

<style scoped>
.leaflet-edit-map-modals { position: fixed; inset: 0; z-index: 99999; pointer-events: none; }
.leaflet-edit-map-modals > * { pointer-events: auto; }
</style>