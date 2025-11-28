/**
 * SchemaRepository - DynamoDB repository for schemas
 * Requirements: 1.5
 */

import {
  GetCommand,
  PutCommand,
  ScanCommand,
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Schema } from '@rule-engine/shared';
import { getDocumentClient, TableNames, KeyPrefixes } from './dynamodb';

/**
 * Extended schema type with timestamps for storage
 */
export interface StoredSchema extends Schema {
  createdAt: string;
  updatedAt: string;
}

/**
 * Repository for managing schemas in DynamoDB
 */
export class SchemaRepository {
  private docClient: DynamoDBDocumentClient;
  private tableName: string;

  constructor(docClient?: DynamoDBDocumentClient) {
    this.docClient = docClient || getDocumentClient();
    this.tableName = TableNames.SCHEMAS;
  }

  /**
   * Build partition key for a schema
   */
  private buildPK(schemaId: string): string {
    return `${KeyPrefixes.SCHEMA}${schemaId}`;
  }

  /**
   * Save a schema
   */
  async saveSchema(schema: Schema): Promise<StoredSchema> {
    const now = new Date().toISOString();
    
    // Check if schema already exists to preserve createdAt
    const existing = await this.getSchema(schema.id);
    
    const storedSchema: StoredSchema = {
      ...schema,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: this.buildPK(schema.id),
          SK: KeyPrefixes.METADATA,
          ...storedSchema,
        },
      })
    );

    return storedSchema;
  }


  /**
   * Get a schema by ID
   */
  async getSchema(id: string): Promise<StoredSchema | null> {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: {
          PK: this.buildPK(id),
          SK: KeyPrefixes.METADATA,
        },
      })
    );

    if (!result.Item) {
      return null;
    }

    return this.itemToSchema(result.Item);
  }

  /**
   * List all schemas
   */
  async listSchemas(): Promise<StoredSchema[]> {
    const result = await this.docClient.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'begins_with(PK, :prefix)',
        ExpressionAttributeValues: {
          ':prefix': KeyPrefixes.SCHEMA,
        },
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return [];
    }

    return result.Items.map(item => this.itemToSchema(item));
  }

  /**
   * Convert DynamoDB item to StoredSchema
   */
  private itemToSchema(item: Record<string, unknown>): StoredSchema {
    return {
      id: item.id as string,
      name: item.name as string,
      fields: item.fields as Schema['fields'],
      createdAt: item.createdAt as string,
      updatedAt: item.updatedAt as string,
    };
  }
}
