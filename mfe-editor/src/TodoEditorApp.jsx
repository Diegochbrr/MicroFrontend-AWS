import React, { useState, useEffect, useRef } from 'react';

function normalizeTodo(raw) {
  const item = raw?.todo ?? raw ?? {};
  return {
    id: String(item.id ?? item.todoId ?? ''),
    title: typeof item.title === 'string' ? item.title : '',
    completed: Boolean(item.completed),
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null
  };
}

async function extractApiError(res, fallbackMessage) {
  try {
    const data = await res.json();
    const detail = data?.message || data?.error || fallbackMessage;
    return `Error ${res.status}: ${detail}`;
  } catch {
    return `Error HTTP ${res.status}: ${fallbackMessage}`;
  }
}

export function TodoEditorApp({ apiUrl }) {
  const cleanApiUrl = (apiUrl || '').replace(/\/+$/, '');

  // Estado para Crear Tarea (POST /todos)
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  // Estado para Editar/Eliminar Tarea Seleccionada (PUT / DELETE /todos/{id})
  const [selectedId, setSelectedId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCompleted, setEditCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  // Caché local ligera de tareas creadas/editadas por esta instancia
  const knownTodosRef = useRef(new Map());

  // Suscripción al evento `todo:selected` en window con limpieza garantizada
  useEffect(() => {
    function handleTodoSelected(event) {
      const detail = event?.detail;
      if (!detail || !detail.id) {
        return;
      }
      const id = String(detail.id);
      const cached = knownTodosRef.current.get(id);

      setSelectedId(id);
      setEditTitle(
        typeof detail.title === 'string'
          ? detail.title
          : cached?.title || ''
      );
      setEditCompleted(
        typeof detail.completed === 'boolean'
          ? detail.completed
          : Boolean(cached?.completed)
      );
      setConfirmingDelete(false);
      setEditError('');
      setEditSuccess('');
    }

    window.addEventListener('todo:selected', handleTodoSelected);
    return () => {
      window.removeEventListener('todo:selected', handleTodoSelected);
    };
  }, []);

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateError('');
    setCreateSuccess('');

    if (!cleanApiUrl) {
      setCreateError('El atributo "api-url" no está configurado en <todo-editor>.');
      return;
    }

    const trimmed = newTitle.trim();
    if (!trimmed) {
      setCreateError('Validación (400): El título de la tarea no puede estar vacío.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch(cleanApiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed })
      });

      if (!res.ok) {
        const msg = await extractApiError(res, 'No se pudo crear la tarea.');
        setCreateError(msg);
        return;
      }

      const data = await res.json();
      const created = normalizeTodo(data);
      if (created.id) {
        knownTodosRef.current.set(created.id, created);
      }

      setNewTitle('');
      setCreateSuccess(`Tarea "${created.title}" creada correctamente.`);

      // Emite evento del contrato hacia window
      window.dispatchEvent(
        new CustomEvent('todo:created', {
          detail: created
        })
      );
    } catch (err) {
      setCreateError(
        `No fue posible conectar con la API (${err instanceof Error ? err.message : 'Error de red'}).`
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    if (!selectedId) return;

    setEditError('');
    setEditSuccess('');

    if (!cleanApiUrl) {
      setEditError('El atributo "api-url" no está configurado.');
      return;
    }

    const trimmed = editTitle.trim();
    if (!trimmed) {
      setEditError('Validación (400): El título no puede quedar vacío.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${cleanApiUrl}/${encodeURIComponent(selectedId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          completed: editCompleted
        })
      });

      if (!res.ok) {
        const msg = await extractApiError(
          res,
          res.status === 404 ? 'La tarea seleccionada no existe.' : 'Datos inválidos.'
        );
        setEditError(msg);
        return;
      }

      const data = await res.json();
      const updated = normalizeTodo(data);
      knownTodosRef.current.set(selectedId, updated);
      setEditSuccess('Cambios guardados y notificados.');

      // Emite evento del contrato hacia window
      window.dispatchEvent(
        new CustomEvent('todo:updated', {
          detail: updated
        })
      );
    } catch (err) {
      setEditError(
        `Fallo de red al actualizar (${err instanceof Error ? err.message : 'Error'}).`
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!selectedId || !cleanApiUrl) return;

    setSaving(true);
    setEditError('');
    setEditSuccess('');

    try {
      const res = await fetch(`${cleanApiUrl}/${encodeURIComponent(selectedId)}`, {
        method: 'DELETE'
      });

      if (!res.ok) {
        const msg = await extractApiError(
          res,
          res.status === 404 ? 'La tarea ya no existe en la API.' : 'No se pudo eliminar.'
        );
        setEditError(msg);
        setConfirmingDelete(false);
        return;
      }

      const deletedId = selectedId;
      knownTodosRef.current.delete(deletedId);

      // Cierra panel y emite `todo:deleted` con el id
      setSelectedId(null);
      setConfirmingDelete(false);
      setEditTitle('');
      setEditCompleted(false);

      window.dispatchEvent(
        new CustomEvent('todo:deleted', {
          detail: { id: deletedId }
        })
      );
    } catch (err) {
      setEditError(
        `Fallo de red al eliminar (${err instanceof Error ? err.message : 'Error'}).`
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="editor-stack">
      {/* 1. Formulario Nueva Tarea */}
      <section className="card" aria-label="Crear nueva tarea">
        <div className="card-head">
          <h2 className="card-title">Nueva tarea</h2>
          <span className="tech-badge">React 18 · POST</span>
        </div>

        {createError && (
          <div className="alert alert-error" role="alert">
            {createError}
          </div>
        )}
        {createSuccess && (
          <div className="alert alert-success" role="status">
            {createSuccess}
          </div>
        )}

        <form onSubmit={handleCreateSubmit} noValidate>
          <div className="field">
            <label htmlFor="new-todo-title">Título de la tarea</label>
            <input
              id="new-todo-title"
              type="text"
              placeholder="Ej. Configurar distribución CloudFront con OAC"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (createError) setCreateError('');
              }}
              disabled={creating}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={creating}>
            {creating ? 'Creando tarea...' : '+ Agregar tarea'}
          </button>
        </form>
      </section>

      {/* 2. Panel Editar / Eliminar Tarea Seleccionada */}
      {selectedId ? (
        <section className="card card-edit" aria-label="Editar tarea seleccionada">
          <div className="card-head">
            <div>
              <h2 className="card-title">Editar tarea seleccionada</h2>
              <span className="id-pill">ID: {selectedId}</span>
            </div>
            <button
              type="button"
              className="close-link"
              onClick={() => {
                setSelectedId(null);
                setConfirmingDelete(false);
                setEditError('');
                setEditSuccess('');
              }}
            >
              Cerrar ✕
            </button>
          </div>

          {editError && (
            <div className="alert alert-error" role="alert">
              {editError}
            </div>
          )}
          {editSuccess && (
            <div className="alert alert-success" role="status">
              {editSuccess}
            </div>
          )}

          <form onSubmit={handleEditSubmit} noValidate>
            <div className="field">
              <label htmlFor="edit-todo-title">Título</label>
              <input
                id="edit-todo-title"
                type="text"
                placeholder="Escribe el nuevo título de la tarea"
                value={editTitle}
                onChange={(e) => {
                  setEditTitle(e.target.value);
                  if (editError) setEditError('');
                }}
                disabled={saving}
              />
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={editCompleted}
                onChange={(e) => setEditCompleted(e.target.checked)}
                disabled={saving}
              />
              <span>Marcar tarea como completada</span>
            </label>

            <div className="btn-row">
              <button type="submit" className="btn-save" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
              <button
                type="button"
                className="btn-danger-outline"
                disabled={saving}
                onClick={() => setConfirmingDelete(true)}
              >
                Eliminar
              </button>
            </div>
          </form>

          {confirmingDelete && (
            <div className="confirm-box" role="alertdialog" aria-label="Confirmar eliminación">
              <p>¿Confirmas que deseas eliminar permanentemente la tarea "{selectedId}"?</p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn-danger-solid"
                  disabled={saving}
                  onClick={handleConfirmDelete}
                >
                  {saving ? 'Eliminando...' : 'Sí, eliminar tarea'}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={saving}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="hint-card">
          Selecciona cualquier tarea en el listado de la derecha (evento{' '}
          <code>todo:selected</code>) para abrir aquí el panel de edición o eliminación.
        </div>
      )}
    </div>
  );
}
