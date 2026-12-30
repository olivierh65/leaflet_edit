<template>
  <div class="leaflet-edit-modal" @click.self="onBackdropClick">
    <div class="modal-box">
      <div class="modal-header">
        <h3 class="modal-title">{{ title }}</h3>
        <button
          type="button"
          class="modal-closeBtn"
          @click="emit('close')"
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
          @click="emit('cancel')"
        >
          {{ cancelTitle }}
        </button>
        <button
          v-if="hasConfirm"
          type="button"
          class="btn btn-confirm"
          @click="emit('confirm')"
        >
          {{ confirmTitle }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Composant modal "dumb" : il s'affiche dès qu'il est monté.
 * C'est le conteneur (MapModals.vue) qui contrôle le montage via v-if
 * et qui porte les callbacks de confirmation/annulation.
 */
const props = defineProps({
  id: { type: String, default: "default" },
  title: { type: String, required: true },
  content: { type: String, default: "" },
  confirmTitle: { type: String, default: "Valider" },
  cancelTitle: { type: String, default: "Annuler" },
  closeTitle: { type: String, default: "Fermer" },
  hasConfirm: { type: Boolean, default: true },
  hasCancel: { type: Boolean, default: true },
});

const emit = defineEmits(["close", "confirm", "cancel"]);

function onBackdropClick() {
  emit("close");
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
.modal-box {
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.3);
  max-width: 90vw;
  max-height: 90vh;
  overflow: auto;
  min-width: 320px;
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
