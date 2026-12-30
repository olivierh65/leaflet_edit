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
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import Modal from "./Modal.vue";
import StyleEditor from "../style/StyleEditor.vue";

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

function onModalOpen(event) {
  const detail = event.detail || {};
  // Replace current modal values with new payload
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

function handleStyleSave(detail) {
  if (!detail.layer) return;
  // Apply the style to the layer (la persistance passe par Save).
  try {
    detail.layer.setStyle(detail.style);
    detail.layer.defaultOptions = detail.layer.defaultOptions || {};
    detail.layer.defaultOptions.style = Object.assign({}, detail.layer.defaultOptions.style || {}, detail.style);
    detail.layer.orig_style = undefined;
    try { delete detail.layer.orig_style; } catch {}
    detail.layer.leafletEditUpd = true;
  } catch (err) { console.error("[leaflet_edit][MapModals] save style error:", err); }
  // Close the editor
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
</script>

<style scoped>
.leaflet-edit-map-modals { position: fixed; inset: 0; z-index: 99999; pointer-events: none; }
.leaflet-edit-map-modals > * { pointer-events: auto; }
</style>
