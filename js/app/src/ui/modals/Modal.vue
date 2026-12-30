<template>
  <Transition name="fade">
    <div v-if="visible" class="leaflet-edit-modal">
      <div class="modal-header">
        <h3 class="modal-title">{{ title }}</h3>
        <button
          type="button"
          class="modal-closeBtn"
          @click="close"
          :aria-label="closeTitle"
        >
          ×
        </button>
      </div>
      <div class="modal-body" v-html="content"></div>
      <div class="modal-footer">
        <button
          v-if="hasCancel"
          type="button"
          class="btn btn-cancel"
          @click="doCancel"
        >
          {{ cancelTitle }}
        </button>
        <button
          v-if="hasConfirm"
          type="button"
          class="btn btn-confirm"
          @click="doConfirm"
        >
          {{ confirmTitle }}
        </button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";

const props = defineProps({
  id: { type: String, default: "default" },
  title: { type: String, required: true },
  content: { type: String, default: "" },
  confirmTitle: { type: String, default: "Valider" },
  cancelTitle: { type: String, default: "Annuler" },
  closeTitle: { type: String, default: "Fermer" },
  hasConfirm: { type: Boolean, default: true },
  hasCancel: { type: Boolean, default: true },
  onConfirm: { type: Function, default: null },
  onCancel: { type: Function, default: null },
});

const emit = defineEmits(["close", "confirm", "cancel"]);

const visible = ref(false);

/* Open the modal from an external listener (MapModals). */
function open(id, title, content = "", onConfirm, onCancel) {
  if (id !== undefined) props.id = id;
  if (title !== undefined) props.title = title;
  if (content !== undefined) props.content = content;
  props.onConfirm = onConfirm || null;
  props.onCancel = onCancel || null;
  visible.value = true;
}

/* Close the modal without confirming or cancelling. */
function close() {
  visible.value = false;
  emit("close");
}

function doConfirm() {
  emit("confirm");
  if (typeof props.onConfirm === "function") {
    try { props.onConfirm(); } catch (err) { console.error("[leaflet_edit][modal] confirm callback:", err); }
  }
  close();
}

function doCancel() {
  emit("cancel");
  if (typeof props.onCancel === "function") {
    try { props.onCancel(); } catch (err) { console.error("[leaflet_edit][modal] cancel callback:", err); }
  }
  close();
}

/* Listen for document-level open/close events so core services can request
   a modal without importing Vue directly. */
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
</script>

<style scoped>
.leaflet-edit-modal {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  font-family: inherit;
}
.modal-body {
  background: #fff;
  padding: 0;
  border-radius: 6px;
  box-shadow: 0 2px 16px rgba(0,0,0,0.3);
  max-width: 90vw;
  max-height: 90vh;
  overflow: auto;
  min-width: 260px;
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid #ddd;
}
.modal-title { margin: 0; font-size: 1.1rem; }
.modal-closeBtn {
  background: none;
  border: none;
  font-size: 1.5rem;
  line-height: 1;
  padding: 0 0.4rem;
  cursor: pointer;
}
.modal-body { padding: 1rem; }
.modal-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.6rem 1rem;
  border-top: 1px solid #eee;
  gap: 0.5rem;
}
.btn {
  padding: 0.4rem 0.9rem;
  font-size: 0.9rem;
  cursor: pointer;
  border-radius: 4px;
  border: 1px solid #ccc;
  background: #fff;
}
.btn-confirm {
  background: #28a745;
  color: #fff;
  border-color: #28a745;
}
.btn-cancel {
  background: #f8f9fa;
  color: #212529;
}
</style>
