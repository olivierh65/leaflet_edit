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
    <ImportModal
      v-if="importVisible"
      :title="importTitle"
      :name="importName"
      :filename="importFilename"
      :date="importDate"
      :status="importStatus"
      :confirmTitle="importConfirmTitle"
      :cancelTitle="importCancelTitle"
      @confirm="handleImportConfirm"
      @cancel="handleImportCancel"
      @close="handleImportClose"
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import Modal from "./Modal.vue";
import StyleEditor from "../style/StyleEditor.vue";
import TracePopup from "./TracePopup.vue";
import ImportModal from "./ImportModal.vue";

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

/* ── Import / save name modal state (reuses ImportModal component) ── */
const importVisible = ref(false);
const importTitle = ref("Importer un fichier");
const importName = ref("");
const importFilename = ref("");
const importDate = ref("");
const importStatus = ref("");
const importConfirmTitle = ref("Importer");
const importCancelTitle = ref("Annuler");
let importConfirmHandler = null;
let importCancelHandler = null;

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

/* ── Gestionnaires Import / Save name modal ── */
function onImportOpen(event) {
  const detail = event.detail || {};
  importVisible.value = true;
  importTitle.value = detail.title || "Importer un fichier";
  importName.value = detail.name || detail.filename || "";
  importFilename.value = detail.filename || "";
  importDate.value = detail.date || "";
  importStatus.value = detail.status || "";
  importConfirmTitle.value = detail.confirmTitle || "Importer";
  importCancelTitle.value = detail.cancelTitle || "Annuler";
  importConfirmHandler = detail.onConfirm || null;
  importCancelHandler = detail.onCancel || null;
}

function handleImportConfirm({ name, description, date, status }) {
  if (typeof importConfirmHandler === "function") {
    try {
      importConfirmHandler(name, description, date, status);
    } catch (err) {
      console.error("[leaflet_edit][MapModals] import confirm handler error:", err);
    }
  }
  importVisible.value = false;
  importConfirmHandler = null;
}

function handleImportCancel() {
  if (typeof importCancelHandler === "function") {
    try {
      importCancelHandler();
    } catch (err) {
      console.error("[leaflet_edit][MapModals] import cancel handler error:", err);
    }
  }
  importVisible.value = false;
  importConfirmHandler = null;
  importCancelHandler = null;
}

function handleImportClose() {
  if (typeof importCancelHandler === "function") {
    try { importCancelHandler(); } catch (err) {
      console.error("[leaflet_edit][MapModals] import cancel handler error:", err);
    }
  }
  importVisible.value = false;
  importConfirmHandler = null;
  importCancelHandler = null;
}

/* ── Écouteurs DOM ── */
function onModalClose() {
  modalVisible.value = false;
  tracePopupVisible.value = false;
  importVisible.value = false;
}

onMounted(() => {
  document.addEventListener("leaflet-edit-modal-open", onModalOpen);
  document.addEventListener("leaflet-edit-modal-close", onModalClose);
  document.addEventListener("leaflet-edit-style-open", onStyleOpen);
  document.addEventListener("leaflet-edit-trace-popup-open", onTracePopupOpen);
  document.addEventListener("leaflet-edit-import-open", onImportOpen);
  document.addEventListener("leaflet-edit-save-modal-open", onImportOpen);
});

onBeforeUnmount(() => {
  document.removeEventListener("leaflet-edit-modal-open", onModalOpen);
  document.removeEventListener("leaflet-edit-modal-close", onModalClose);
  document.removeEventListener("leaflet-edit-style-open", onStyleOpen);
  document.removeEventListener("leaflet-edit-trace-popup-open", onTracePopupOpen);
  document.removeEventListener("leaflet-edit-import-open", onImportOpen);
  document.removeEventListener("leaflet-edit-save-modal-open", onImportOpen);
});
</script>

<style scoped>
.leaflet-edit-map-modals { position: fixed; inset: 0; z-index: 99999; pointer-events: none; }
.leaflet-edit-map-modals > * { pointer-events: auto; }
</style>