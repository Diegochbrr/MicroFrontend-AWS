import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 4000);
const BASE_PATH = '/dev/todos';

/** @type {Map<string, {id: string, title: string, completed: boolean, createdAt: string, updatedAt: string}>} */
const todos = new Map();

/** @type {Map<string, Array<{eventId: string, todoId: string, eventType: string, timestamp: string, details: string}>>} */
const auditHistory = new Map();

function recordEvent(todoId, eventType, details) {
  const list = auditHistory.get(todoId) || [];
  list.unshift({
    eventId: crypto.randomUUID(),
    todoId,
    eventType,
    timestamp: new Date().toISOString(),
    details
  });
  auditHistory.set(todoId, list);
}

// Datos semilla iniciales para facilitar pruebas inmediatas
function seedInitialData() {
  const initial = [
    { title: 'Configurar bucket S3 y política OAC en CloudFront', completed: true },
    { title: 'Verificar contrato de CustomEvents en window', completed: false },
    { title: 'Probar resiliencia del Shell apagando un microfrontend', completed: false }
  ];

  initial.forEach((item, idx) => {
    const id = `todo-${idx + 1}`;
    const now = new Date(Date.now() - (initial.length - idx) * 120000).toISOString();
    todos.set(id, {
      id,
      title: item.title,
      completed: item.completed,
      createdAt: now,
      updatedAt: now
    });
    recordEvent(id, 'TODO_CREATED', `Tarea creada: "${item.title}"`);
    if (item.completed) {
      recordEvent(id, 'TODO_COMPLETED', 'Marcada como completada');
    }
  });
}

seedInitialData();

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  if (statusCode === 204) {
    res.end();
    return;
  }
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) {
        reject(new Error('Payload demasiado grande'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

export function createMockApiServer() {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, null);
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    // Acepta tanto /dev/todos como /todos para máxima compatibilidad
    const pathname = url.pathname.startsWith('/dev/todos')
      ? url.pathname.slice('/dev'.length)
      : url.pathname;

    // 1. GET /todos y POST /todos
    if (pathname === '/todos' || pathname === '/todos/') {
      if (req.method === 'GET') {
        const list = Array.from(todos.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );
        sendJson(res, 200, list);
        return;
      }

      if (req.method === 'POST') {
        try {
          const body = await parseBody(req);
          const title = typeof body.title === 'string' ? body.title.trim() : '';
          if (!title) {
            sendJson(res, 400, {
              message: 'El campo "title" es obligatorio y no puede estar vacío.'
            });
            return;
          }
          const now = new Date().toISOString();
          const newTodo = {
            id: crypto.randomUUID().slice(0, 8),
            title,
            completed: false,
            createdAt: now,
            updatedAt: now
          };
          todos.set(newTodo.id, newTodo);
          recordEvent(newTodo.id, 'TODO_CREATED', `Tarea creada: "${newTodo.title}"`);
          sendJson(res, 201, newTodo);
        } catch (err) {
          sendJson(res, 400, { message: err.message || 'Cuerpo de petición inválido.' });
        }
        return;
      }
    }

    // 2. GET /todos/{id}/history
    const historyMatch = pathname.match(/^\/todos\/([^/]+)\/history\/?$/);
    if (historyMatch && req.method === 'GET') {
      const id = decodeURIComponent(historyMatch[1]);
      const events = auditHistory.get(id) || [];
      sendJson(res, 200, events);
      return;
    }

    // 3. GET /todos/{id}, PUT /todos/{id}, DELETE /todos/{id}
    const itemMatch = pathname.match(/^\/todos\/([^/]+)\/?$/);
    if (itemMatch) {
      const id = decodeURIComponent(itemMatch[1]);
      const existing = todos.get(id);

      if (req.method === 'GET') {
        if (!existing) {
          sendJson(res, 404, { message: `No existe la tarea con id "${id}".` });
          return;
        }
        sendJson(res, 200, existing);
        return;
      }

      if (req.method === 'PUT') {
        if (!existing) {
          sendJson(res, 404, { message: `No se puede actualizar: la tarea "${id}" no existe.` });
          return;
        }
        try {
          const body = await parseBody(req);
          const hasTitle = body.title !== undefined;
          const hasCompleted = body.completed !== undefined;

          if (!hasTitle && !hasCompleted) {
            sendJson(res, 400, {
              message: 'Debes enviar al menos "title" o "completed" para actualizar.'
            });
            return;
          }

          let nextTitle = existing.title;
          if (hasTitle) {
            if (typeof body.title !== 'string' || !body.title.trim()) {
              sendJson(res, 400, { message: 'El nuevo título no puede estar vacío.' });
              return;
            }
            nextTitle = body.title.trim();
          }

          let nextCompleted = existing.completed;
          if (hasCompleted) {
            if (typeof body.completed !== 'boolean') {
              sendJson(res, 400, { message: 'El campo "completed" debe ser booleano.' });
              return;
            }
            nextCompleted = body.completed;
          }

          const updated = {
            ...existing,
            title: nextTitle,
            completed: nextCompleted,
            updatedAt: new Date().toISOString()
          };
          todos.set(id, updated);

          const changes = [];
          if (existing.title !== nextTitle) {
            changes.push(`Título cambiado a "${nextTitle}"`);
          }
          if (existing.completed !== nextCompleted) {
            changes.push(nextCompleted ? 'Marcada como completada' : 'Reabierta como pendiente');
          }
          const eventType =
            existing.completed !== nextCompleted && nextCompleted
              ? 'TODO_COMPLETED'
              : 'TODO_UPDATED';
          recordEvent(id, eventType, changes.join(' · ') || 'Tarea actualizada');

          sendJson(res, 200, updated);
        } catch (err) {
          sendJson(res, 400, { message: err.message || 'Cuerpo JSON inválido.' });
        }
        return;
      }

      if (req.method === 'DELETE') {
        if (!existing) {
          sendJson(res, 404, { message: `No se puede eliminar: la tarea "${id}" no existe.` });
          return;
        }
        todos.delete(id);
        recordEvent(id, 'TODO_DELETED', `Tarea eliminada: "${existing.title}"`);
        sendJson(res, 204, null);
        return;
      }
    }

    sendJson(res, 404, {
      message: `Ruta no encontrada: ${req.method} ${url.pathname}. Usa ${BASE_PATH}`
    });
  });
}

const entryArg = process.argv[1] ? process.argv[1].replace(/\\/g, '/') : '';
if (entryArg && (import.meta.url === `file://${entryArg}` || entryArg.endsWith('server.mjs'))) {
  const server = createMockApiServer();
  server.listen(PORT, () => {
    console.log(`[Mock API] Escuchando en http://localhost:${PORT}${BASE_PATH}`);
  });
}
