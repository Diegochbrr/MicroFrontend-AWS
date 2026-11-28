import crypto from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  DeleteCommand,
  ScanCommand,
  QueryCommand
} from '@aws-sdk/lib-dynamodb';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({});

const TODOS_TABLE = process.env.TODOS_TABLE;
const HISTORY_TABLE = process.env.HISTORY_TABLE;
const EVENTS_TOPIC_ARN = process.env.EVENTS_TOPIC_ARN;

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization'
};

function jsonResponse(statusCode, body) {
  if (statusCode === 204) {
    return {
      statusCode: 204,
      headers: CORS_HEADERS,
      body: ''
    };
  }
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body)
  };
}

async function publishDomainEvent(todoId, eventType, details, snapshot) {
  if (!EVENTS_TOPIC_ARN) return;
  const payload = {
    eventId: crypto.randomUUID(),
    todoId,
    eventType,
    timestamp: new Date().toISOString(),
    details,
    snapshot
  };

  await sns.send(
    new PublishCommand({
      TopicArn: EVENTS_TOPIC_ARN,
      Message: JSON.stringify(payload),
      MessageAttributes: {
        eventType: {
          DataType: 'String',
          StringValue: eventType
        }
      }
    })
  );
}

export async function handler(event) {
  const method = event.httpMethod;
  const resource = event.resource || '';
  const id = event.pathParameters?.id ? decodeURIComponent(event.pathParameters.id) : null;

  if (method === 'OPTIONS') {
    return jsonResponse(204, null);
  }

  try {
    // 1. POST /todos
    if (method === 'POST' && resource === '/todos') {
      let body = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        return jsonResponse(400, { message: 'Cuerpo JSON inválido.' });
      }

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        return jsonResponse(400, {
          message: 'El campo "title" es obligatorio y no puede estar vacío.'
        });
      }

      const now = new Date().toISOString();
      const item = {
        id: crypto.randomUUID().slice(0, 8),
        title,
        completed: false,
        createdAt: now,
        updatedAt: now
      };

      await ddb.send(
        new PutCommand({
          TableName: TODOS_TABLE,
          Item: item
        })
      );

      await publishDomainEvent(
        item.id,
        'TODO_CREATED',
        `Tarea creada: "${item.title}"`,
        item
      );

      return jsonResponse(201, item);
    }

    // 2. GET /todos
    if (method === 'GET' && resource === '/todos') {
      const result = await ddb.send(
        new ScanCommand({
          TableName: TODOS_TABLE
        })
      );
      const items = (result.Items || []).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      return jsonResponse(200, items);
    }

    // 3. GET /todos/{id}/history
    if (method === 'GET' && resource === '/todos/{id}/history' && id) {
      const result = await ddb.send(
        new QueryCommand({
          TableName: HISTORY_TABLE,
          KeyConditionExpression: 'todoId = :tid',
          ExpressionAttributeValues: {
            ':tid': id
          },
          ScanIndexForward: false
        })
      );
      return jsonResponse(200, result.Items || []);
    }

    // 4. GET /todos/{id}
    if (method === 'GET' && resource === '/todos/{id}' && id) {
      const result = await ddb.send(
        new GetCommand({
          TableName: TODOS_TABLE,
          Key: { id }
        })
      );
      if (!result.Item) {
        return jsonResponse(404, { message: `No existe la tarea con id "${id}".` });
      }
      return jsonResponse(200, result.Item);
    }

    // 5. PUT /todos/{id}
    if (method === 'PUT' && resource === '/todos/{id}' && id) {
      const existingRes = await ddb.send(
        new GetCommand({
          TableName: TODOS_TABLE,
          Key: { id }
        })
      );
      const existing = existingRes.Item;
      if (!existing) {
        return jsonResponse(404, {
          message: `No se puede actualizar: la tarea "${id}" no existe.`
        });
      }

      let body = {};
      try {
        body = event.body ? JSON.parse(event.body) : {};
      } catch {
        return jsonResponse(400, { message: 'Cuerpo JSON inválido.' });
      }

      const hasTitle = body.title !== undefined;
      const hasCompleted = body.completed !== undefined;
      if (!hasTitle && !hasCompleted) {
        return jsonResponse(400, {
          message: 'Debes enviar al menos "title" o "completed".'
        });
      }

      let nextTitle = existing.title;
      if (hasTitle) {
        if (typeof body.title !== 'string' || !body.title.trim()) {
          return jsonResponse(400, { message: 'El título no puede estar vacío.' });
        }
        nextTitle = body.title.trim();
      }

      let nextCompleted = existing.completed;
      if (hasCompleted) {
        if (typeof body.completed !== 'boolean') {
          return jsonResponse(400, { message: 'El campo "completed" debe ser booleano.' });
        }
        nextCompleted = body.completed;
      }

      const updated = {
        ...existing,
        title: nextTitle,
        completed: nextCompleted,
        updatedAt: new Date().toISOString()
      };

      await ddb.send(
        new PutCommand({
          TableName: TODOS_TABLE,
          Item: updated
        })
      );

      const changes = [];
      if (existing.title !== nextTitle) {
        changes.push(`Título actualizado a "${nextTitle}"`);
      }
      if (existing.completed !== nextCompleted) {
        changes.push(nextCompleted ? 'Marcada como completada' : 'Reabierta como pendiente');
      }

      const eventType =
        existing.completed !== nextCompleted && nextCompleted
          ? 'TODO_COMPLETED'
          : 'TODO_UPDATED';

      await publishDomainEvent(
        id,
        eventType,
        changes.join(' · ') || 'Tarea actualizada',
        updated
      );

      return jsonResponse(200, updated);
    }

    // 6. DELETE /todos/{id}
    if (method === 'DELETE' && resource === '/todos/{id}' && id) {
      const existingRes = await ddb.send(
        new GetCommand({
          TableName: TODOS_TABLE,
          Key: { id }
        })
      );
      if (!existingRes.Item) {
        return jsonResponse(404, {
          message: `No se puede eliminar: la tarea "${id}" no existe.`
        });
      }

      await ddb.send(
        new DeleteCommand({
          TableName: TODOS_TABLE,
          Key: { id }
        })
      );

      await publishDomainEvent(
        id,
        'TODO_DELETED',
        `Tarea eliminada: "${existingRes.Item.title}"`,
        existingRes.Item
      );

      return jsonResponse(204, null);
    }

    return jsonResponse(404, { message: 'Ruta no soportada.' });
  } catch (err) {
    console.error('Error en TodosApiFunction:', err);
    return jsonResponse(500, { message: 'Error interno del servidor.' });
  }
}
