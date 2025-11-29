/**
 * RuleRepository - DynamoDB repository for rule configurations
 * Requirements: 8.1, 8.2
 */

import {
  GetCommand,
  PutCommand,
  DeleteCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { RuleConfiguration } from '@rule-engine/shared';
import { getDocumentClient, TableNames, KeyPrefixes } from './dynamodb';

/**
 * Repository for managing rule configurations in DynamoDB
 */
export class RuleRepository {
  private docClient: DynamoDBDocumentClient;
  private tableName: string;

  constructor(docClient?: DynamoDBDocumentClient) {
    this.docClient = docClient || getDocumentClient();
    this.tableName = TableNames.RULE_CONFIGURATIONS;
  }

  /**
   * Build partition key for a rule
   */
  private buildPK(ruleId: string): string {
    return `${KeyPrefixes.RULE}${ruleId}`;
  }

  /**
   * Build sort key for a version
   */
  private buildSK(version: number): string {
    return `${KeyPrefixes.VERSION}${version.toString().padStart(10, '0')}`;
  }

  /**
   * Save a rule configuration with versioning
   * Creates a new version if the rule already exists
   */
  async saveConfiguration(config: RuleConfiguration): Promise<RuleConfiguration> {
    const now = new Date().toISOString();
    const updatedConfig: RuleConfiguration = {
      ...config,
      updatedAt: now,
      createdAt: config.createdAt || now,
    };

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: this.buildPK(config.id),
          SK: this.buildSK(config.version),
          ...updatedConfig,
        },
      })
    );

    return updatedConfig;
  }


  /**
   * Get a rule configuration by ID
   * Returns the latest version by default
   */
  async getConfiguration(id: string, version?: number): Promise<RuleConfiguration | null> {
    if (version !== undefined) {
      // Get specific version
      const result = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: {
            PK: this.buildPK(id),
            SK: this.buildSK(version),
          },
        })
      );

      if (!result.Item) {
        return null;
      }

      return this.itemToConfiguration(result.Item);
    }

    // Get latest version by querying and sorting descending
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': this.buildPK(id),
        },
        ScanIndexForward: false, // Descending order
        Limit: 1,
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return null;
    }

    return this.itemToConfiguration(result.Items[0]);
  }

  /**
   * List all rule configurations (latest versions only)
   */
  async listConfigurations(): Promise<RuleConfiguration[]> {
    // Use Scan since we need to get all rules across different partition keys
    // begins_with cannot be used on partition key in Query operations
    const { ScanCommand } = await import('@aws-sdk/lib-dynamodb');
    
    const result = await this.docClient.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'begins_with(PK, :prefix)',
        ExpressionAttributeValues: {
          ':prefix': KeyPrefixes.RULE,
        },
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return [];
    }

    // Group by rule ID and take the latest version
    const latestByRuleId = new Map<string, Record<string, unknown>>();
    
    for (const item of result.Items) {
      const ruleId = item.id as string;
      const existing = latestByRuleId.get(ruleId);
      
      if (!existing || (item.version as number) > (existing.version as number)) {
        latestByRuleId.set(ruleId, item);
      }
    }

    return Array.from(latestByRuleId.values()).map(item => this.itemToConfiguration(item));
  }

  /**
   * Delete a rule configuration (all versions)
   */
  async deleteConfiguration(id: string): Promise<void> {
    // First, query all versions
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': this.buildPK(id),
        },
        ProjectionExpression: 'PK, SK',
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return;
    }

    // Delete each version
    for (const item of result.Items) {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: {
            PK: item.PK,
            SK: item.SK,
          },
        })
      );
    }
  }

  /**
   * Convert DynamoDB item to RuleConfiguration
   */
  private itemToConfiguration(item: Record<string, unknown>): RuleConfiguration {
    return {
      id: item.id as string,
      name: item.name as string,
      version: item.version as number,
      rootNodeId: item.rootNodeId as string,
      nodes: item.nodes as Record<string, unknown> as RuleConfiguration['nodes'],
      schemas: item.schemas as Record<string, unknown> as RuleConfiguration['schemas'],
      createdAt: item.createdAt as string,
      updatedAt: item.updatedAt as string,
    };
  }
}
