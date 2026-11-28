import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const HISTORY_TABLE = process.env.HISTORY_TABLE;

export async function handler(event) {
  for (const record of event.Records || []) {
    const snsEnvelope = JSON.parse(record.body);
    const domainEvent =
      typeof snsEnvelope.Message === 'string'
        ? JSON.parse(snsEnvelope.Message)
        : snsEnvelope;

    const timestamp = domainEvent.timestamp || new Date().toISOString();
    const eventId = domainEvent.eventId || record.messageId;

    await ddb.send(
      new PutCommand({
        TableName: HISTORY_TABLE,
        Item: {
          todoId: String(domainEvent.todoId),
          sortKey: `${timestamp}#${eventId}`,
          eventId,
          eventType: domainEvent.eventType || 'TODO_EVENT',
          timestamp,
          details: domainEvent.details || ''
        }
      })
    );
  }
}
