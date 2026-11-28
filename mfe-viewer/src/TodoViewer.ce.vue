<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  apiUrl: {
    type: String,
    default: ''
  }
});

const cleanApiUrl = computed(() => (props.apiUrl || '').replace(/\/+$/, ''));

// Estado de lista (GET /todos)
const todos = ref([]);
const listLoading = ref(false);
const listError = ref('');

// Estado de detalle (GET /todos/{id}) e historial (GET /todos/{id}/history)
const selectedId = ref(null);
const selectedDetail = ref(null);
const detailLoading = ref(false);
const detailError = ref('');

const historyEvents = ref([]);
const historyLoading = ref(false);
const historyError = ref('');

const completedCount = computed(() => todos.value.filter((t) => t.completed).length);
const pendingCount = computed(() => todos.value.length - completedCount.value);

function normalizeTodoItem(raw) {
  const item = raw?.todo ?? raw ?? {};
  return {
    id: String(item.id ?? item.todoId ?? ''),
    title: typeof item.title === 'string' ? item.title : '(Sin título)',
    completed: Boolean(item.completed),
    createdAt: item.createdAt || item.timestamp || null,
    updatedAt: item.updatedAt || null
  };
}

function normalizeTodoList(data) {
  const arr = Array.isArray(data)
    ? data
    : Array.isArray(data?.todos)
      ? data.todos
      : Array.isArray(data?.items)
        ? data.items
        : [];
  return arr.map(normalizeTodoItem).filter((t) => t.id);
}

function normalizeHistoryList(data) {
  const arr = Array.isArray(data)
    ? data
    : Array.isArray(data?.history)
      ? data.history
      : Array.isArray(data?.events)
        ? data.events
        : Array.isArray(data?.items)
          ? data.items
          : [];

  return arr.map((ev, index) => ({
    key: String(ev.eventId ?? ev.id ?? `${index}-${ev.timestamp ?? ''}`),
    eventType: String(ev.eventType ?? ev.type ?? ev.action ?? ev.event ?? 'EVENTO'),
    timestamp: ev.timestamp ?? ev.createdAt ?? ev.date ?? ev.occurredAt ?? null,
    details: typeof ev.details === 'string' ? ev.details : ''
  }));
}

function formatDate(isoString) {
  if (!isoString) return 'Fecha no registrada';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return String(isoString);
  return d.toLocaleString('es-ES', {
    dateStyle: 'short',
    timeStyle: 'medium'
  });
}

async function fetchTodos() {
  if (!cleanApiUrl.value) {
    listError.value = 'El atributo "api-url" no está definido en <todo-viewer>.';
    return;
  }

  listLoading.value = true;
  listError.value = '';

  try {
    const res = await fetch(cleanApiUrl.value);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} al consultar /todos`);
    }
    const data = await res.json();
    todos.value = normalizeTodoList(data);
  } catch (err) {
    listError.value =
      err instanceof Error ? err.message : 'Error de red al obtener la lista de tareas.';
  } finally {
    listLoading.value = false;
  }
}

async function fetchDetailAndHistory(id) {
  if (!cleanApiUrl.value || !id) return;

  detailLoading.value = true;
  historyLoading.value = true;
  detailError.value = '';
  historyError.value = '';

  const encodedId = encodeURIComponent(id);

  const [detailSettled, historySettled] = await Promise.allSettled([
    fetch(`${cleanApiUrl.value}/${encodedId}`),
    fetch(`${cleanApiUrl.value}/${encodedId}/history`)
  ]);

  // Procesa resultado de GET /todos/{id}
  if (detailSettled.status === 'fulfilled') {
    const res = detailSettled.value;
    if (res.ok) {
      const raw = await res.json();
      selectedDetail.value = normalizeTodoItem(raw);
    } else {
      detailError.value =
        res.status === 404
          ? `La tarea "${id}" ya no existe (404).`
          : `Error HTTP ${res.status} al cargar el detalle.`;
      selectedDetail.value = null;
    }
  } else {
    detailError.value = 'Error de conexión al consultar el detalle de la tarea.';
  }
  detailLoading.value = false;

  // Procesa resultado de GET /todos/{id}/history
  if (historySettled.status === 'fulfilled') {
    const res = historySettled.value;
    if (res.ok) {
      const raw = await res.json();
      historyEvents.value = normalizeHistoryList(raw);
    } else {
      historyError.value = `Error HTTP ${res.status} al consultar el historial.`;
      historyEvents.value = [];
    }
  } else {
    historyError.value = 'Error de conexión al consultar el historial de auditoría.';
  }
  historyLoading.value = false;
}

async function refreshHistoryOnly() {
  if (!cleanApiUrl.value || !selectedId.value) return;
  historyLoading.value = true;
  historyError.value = '';
  try {
    const res = await fetch(
      `${cleanApiUrl.value}/${encodeURIComponent(selectedId.value)}/history`
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = await res.json();
    historyEvents.value = normalizeHistoryList(raw);
  } catch (err) {
    historyError.value =
      err instanceof Error ? err.message : 'No se pudo refrescar el historial.';
  } finally {
    historyLoading.value = false;
  }
}

function handleSelectTodo(todo) {
  selectedId.value = todo.id;
  selectedDetail.value = todo;
  fetchDetailAndHistory(todo.id);

  // Emite el evento del contrato `todo:selected` en window
  window.dispatchEvent(
    new CustomEvent('todo:selected', {
      detail: {
        id: todo.id,
        title: todo.title,
        completed: todo.completed
      }
    })
  );
}

// Handlers para los 3 eventos del contrato emitidos por todo-editor
let asyncHistoryTimer = null;

function onTodoCreated() {
  fetchTodos();
}

function onTodoUpdated(event) {
  fetchTodos();
  const updatedId = event?.detail?.id ? String(event.detail.id) : null;
  if (selectedId.value && (!updatedId || updatedId === selectedId.value)) {
    fetchDetailAndHistory(selectedId.value);
    // En AWS real (SNS -> SQS -> Lambda), el historial es asíncrono (~600ms)
    clearTimeout(asyncHistoryTimer);
    asyncHistoryTimer = setTimeout(() => {
      if (selectedId.value) refreshHistoryOnly();
    }, 900);
  }
}

function onTodoDeleted(event) {
  const deletedId = event?.detail?.id ? String(event.detail.id) : null;
  if (deletedId && selectedId.value === deletedId) {
    selectedId.value = null;
    selectedDetail.value = null;
    historyEvents.value = [];
  }
  fetchTodos();
}

watch(cleanApiUrl, (nextUrl) => {
  if (nextUrl) {
    fetchTodos();
  }
});

onMounted(() => {
  window.addEventListener('todo:created', onTodoCreated);
  window.addEventListener('todo:updated', onTodoUpdated);
  window.addEventListener('todo:deleted', onTodoDeleted);

  if (cleanApiUrl.value) {
    fetchTodos();
  }
});

onUnmounted(() => {
  // Limpieza obligatoria en disconnectedCallback según sección 3.4
  window.removeEventListener('todo:created', onTodoCreated);
  window.removeEventListener('todo:updated', onTodoUpdated);
  window.removeEventListener('todo:deleted', onTodoDeleted);
  clearTimeout(asyncHistoryTimer);
});
</script>

<template>
  <div class="viewer-layout">
    <!-- Tarjeta principal: Lista de tareas (GET /todos) -->
    <section class="card" aria-label="Listado de tareas">
      <div class="card-head">
        <div>
          <h2 class="card-title">Tareas registradas</h2>
          <p class="counters" v-if="!listLoading && !listError">
            Total: <strong>{{ todos.length }}</strong> · Pendientes:
            <strong>{{ pendingCount }}</strong> · Completadas:
            <strong>{{ completedCount }}</strong>
          </p>
        </div>
        <div class="head-actions">
          <span class="tech-badge">Vue 3 · GET</span>
          <button
            type="button"
            class="btn-refresh"
            :disabled="listLoading"
            @click="fetchTodos"
          >
            {{ listLoading ? 'Cargando...' : '↻ Refrescar' }}
          </button>
        </div>
      </div>

      <!-- Estado: Cargando -->
      <div v-if="listLoading && todos.length === 0" class="state-box">
        Consultando tareas en la API REST...
      </div>

      <!-- Estado: Error -->
      <div v-else-if="listError" class="state-box state-error" role="alert">
        <p><strong>No se pudieron cargar las tareas:</strong> {{ listError }}</p>
        <button type="button" class="btn-retry" @click="fetchTodos">Reintentar</button>
      </div>

      <!-- Estado: Vacío -->
      <div v-else-if="todos.length === 0" class="state-box state-empty">
        No hay tareas registradas todavía. Crea la primera desde el panel izquierdo.
      </div>

      <!-- Listado de tareas -->
      <ul v-else class="todo-list">
        <li
          v-for="todo in todos"
          :key="todo.id"
          class="todo-item"
          :class="{
            selected: selectedId === todo.id,
            completed: todo.completed
          }"
          @click="handleSelectTodo(todo)"
        >
          <div class="todo-main">
            <span class="status-pill" :class="todo.completed ? 'done' : 'pending'">
              {{ todo.completed ? '✓ Completada' : '○ Pendiente' }}
            </span>
            <span class="todo-title">{{ todo.title }}</span>
          </div>
          <span class="todo-action-hint">Ver detalle / Editar →</span>
        </li>
      </ul>
    </section>

    <!-- Tarjeta inferior: Detalle (GET /todos/{id}) + Historial (GET /todos/{id}/history) -->
    <section v-if="selectedId" class="card detail-card" aria-label="Detalle e historial de tarea">
      <div class="card-head">
        <div>
          <h3 class="card-title">Detalle e Historial de Auditoría</h3>
          <span class="mono-id">ID: {{ selectedId }}</span>
        </div>
        <button
          type="button"
          class="btn-close"
          @click="selectedId = null"
        >
          Cerrar detalle ✕
        </button>
      </div>

      <!-- Bloque Detalle GET /todos/{id} -->
      <div v-if="detailLoading" class="state-box compact">Cargando detalle...</div>
      <div v-else-if="detailError" class="state-box state-error compact" role="alert">
        {{ detailError }}
      </div>
      <div v-else-if="selectedDetail" class="detail-grid">
        <div class="detail-item">
          <span class="detail-label">Título actual</span>
          <strong class="detail-value">{{ selectedDetail.title }}</strong>
        </div>
        <div class="detail-item">
          <span class="detail-label">Estado</span>
          <span class="status-pill" :class="selectedDetail.completed ? 'done' : 'pending'">
            {{ selectedDetail.completed ? 'Completada' : 'Pendiente' }}
          </span>
        </div>
        <div class="detail-item" v-if="selectedDetail.createdAt">
          <span class="detail-label">Creada</span>
          <span class="detail-value">{{ formatDate(selectedDetail.createdAt) }}</span>
        </div>
        <div class="detail-item" v-if="selectedDetail.updatedAt">
          <span class="detail-label">Última actualización</span>
          <span class="detail-value">{{ formatDate(selectedDetail.updatedAt) }}</span>
        </div>
      </div>

      <!-- Bloque Historial GET /todos/{id}/history -->
      <div class="history-section">
        <div class="history-head">
          <h4>Historial de eventos (SNS → SQS → Auditoría)</h4>
          <button
            type="button"
            class="btn-refresh small"
            :disabled="historyLoading"
            @click="refreshHistoryOnly"
          >
            {{ historyLoading ? 'Actualizando...' : '↻ Actualizar historial' }}
          </button>
        </div>

        <div v-if="historyLoading && historyEvents.length === 0" class="state-box compact">
          Consultando eventos en /history...
        </div>
        <div v-else-if="historyError" class="state-box state-error compact">
          {{ historyError }}
        </div>
        <div v-else-if="historyEvents.length === 0" class="state-box compact">
          Aún no hay eventos registrados para esta tarea (si acabas de editarla, el flujo asíncrono
          SQS puede tardar unos milisegundos).
        </div>
        <ul v-else class="timeline">
          <li v-for="ev in historyEvents" :key="ev.key" class="timeline-item">
            <div class="timeline-top">
              <span class="event-badge">{{ ev.eventType }}</span>
              <time class="event-time">{{ formatDate(ev.timestamp) }}</time>
            </div>
            <p v-if="ev.details" class="event-details">{{ ev.details }}</p>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style>
:host {
  display: block;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: #fdf4ff;
}

* {
  box-sizing: border-box;
}

.viewer-layout {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.card {
  background: linear-gradient(180deg, rgba(35, 17, 64, 0.94) 0%, rgba(24, 11, 46, 0.96) 100%);
  border: 1px solid rgba(255, 142, 60, 0.34);
  border-radius: 14px;
  padding: 1.35rem;
  box-shadow: 0 10px 28px rgba(10, 4, 22, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.detail-card {
  border-color: rgba(0, 229, 255, 0.48);
  background: linear-gradient(180deg, rgba(29, 18, 62, 0.96) 0%, rgba(19, 10, 42, 0.98) 100%);
  box-shadow: 0 10px 28px rgba(0, 229, 255, 0.12);
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.card-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #ffffff;
}

.counters {
  margin: 0.3rem 0 0;
  font-size: 0.81rem;
  color: #d8b4fe;
}

.counters strong {
  color: #ffd166;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.tech-badge {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  background: rgba(0, 229, 255, 0.15);
  border: 1px solid rgba(0, 229, 255, 0.45);
  color: #72efdd;
}

.btn-refresh,
.btn-retry,
.btn-close {
  border-radius: 8px;
  border: 1px solid rgba(255, 107, 157, 0.45);
  background: rgba(48, 20, 82, 0.85);
  color: #ffd6ec;
  padding: 0.38rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}

.btn-refresh:hover:not(:disabled),
.btn-retry:hover,
.btn-close:hover {
  background: rgba(255, 62, 157, 0.26);
  border-color: #ff6b9d;
}

.btn-refresh.small {
  padding: 0.28rem 0.6rem;
  font-size: 0.76rem;
}

.state-box {
  padding: 1.4rem;
  border-radius: 10px;
  background: rgba(15, 7, 30, 0.65);
  border: 1px dashed rgba(192, 132, 252, 0.38);
  color: #e9d5ff;
  font-size: 0.88rem;
  text-align: center;
}

.state-box.compact {
  padding: 0.85rem;
  font-size: 0.83rem;
}

.state-error {
  background: rgba(255, 59, 107, 0.15);
  border: 1px solid rgba(255, 92, 138, 0.5);
  color: #ffb3c6;
}

.state-empty {
  color: #d8b4fe;
}

.todo-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.todo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.82rem 0.95rem;
  border-radius: 10px;
  border: 1px solid rgba(192, 132, 252, 0.25);
  background: rgba(18, 9, 36, 0.78);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
}

.todo-item:hover {
  border-color: rgba(255, 107, 157, 0.65);
  background: rgba(43, 19, 76, 0.85);
}

.todo-item.selected {
  border-color: #00e5ff;
  background: linear-gradient(90deg, rgba(0, 229, 255, 0.16) 0%, rgba(255, 62, 157, 0.14) 100%);
  box-shadow: 0 0 0 2px rgba(0, 229, 255, 0.22);
}

.todo-main {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-width: 0;
}

.todo-title {
  font-size: 0.92rem;
  font-weight: 500;
  color: #ffffff;
  word-break: break-word;
}

.todo-item.completed .todo-title {
  text-decoration: line-through;
  color: #a78bfa;
}

.todo-action-hint {
  font-size: 0.75rem;
  color: #ff9ebb;
  white-space: nowrap;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 600;
  white-space: nowrap;
}

.status-pill.done {
  background: rgba(0, 245, 212, 0.16);
  border: 1px solid rgba(0, 245, 212, 0.42);
  color: #56f8e2;
}

.status-pill.pending {
  background: rgba(255, 179, 71, 0.18);
  border: 1px solid rgba(255, 179, 71, 0.45);
  color: #ffd166;
}

.mono-id {
  display: inline-block;
  margin-top: 0.2rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.75rem;
  background: rgba(0, 229, 255, 0.14);
  border: 1px solid rgba(0, 229, 255, 0.35);
  color: #80f3ff;
  padding: 0.16rem 0.45rem;
  border-radius: 6px;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.85rem;
  padding: 0.95rem;
  border-radius: 10px;
  background: rgba(15, 7, 30, 0.72);
  border: 1px solid rgba(192, 132, 252, 0.28);
  margin-bottom: 1.15rem;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.detail-label {
  font-size: 0.73rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #c4b5fd;
  font-weight: 600;
}

.detail-value {
  font-size: 0.88rem;
  color: #ffffff;
}

.history-section {
  border-top: 1px solid rgba(255, 62, 157, 0.28);
  padding-top: 1rem;
}

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.history-head h4 {
  margin: 0;
  font-size: 0.9rem;
  color: #ffd6ec;
}

.timeline {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.timeline-item {
  padding: 0.68rem 0.85rem;
  border-radius: 9px;
  background: rgba(16, 8, 34, 0.82);
  border: 1px solid rgba(192, 132, 252, 0.24);
  border-left: 3px solid #ff3e9d;
}

.timeline-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.event-badge {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.75rem;
  font-weight: 700;
  color: #ffb347;
  background: rgba(255, 142, 60, 0.16);
  border: 1px solid rgba(255, 179, 71, 0.35);
  padding: 0.14rem 0.45rem;
  border-radius: 5px;
}

.event-time {
  font-size: 0.76rem;
  color: #c4b5fd;
}

.event-details {
  margin: 0.35rem 0 0;
  font-size: 0.82rem;
  color: #f3e8ff;
}
</style>
