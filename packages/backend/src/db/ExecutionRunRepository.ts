/**
 * ExecutionRunRepository - DynamoDB repository for execution runs
 * Requirements: 5.4
 */

import {
  GetCommand,
  PutCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import type { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { ExecutionRun } from '@rule-engine/shared';
import { getDocumentClient, TableNames, KeyPrefixes, GSINames } from './dynamodb';

/**
 * Repository for managing execution runs in DynamoDB
 */
export class ExecutionRunRepository {
  private docClient: DynamoDBDocumentClient;
  private tableName: string;

  constructor(docClient?: DynamoDBDocumentClient) {
    this.docClient = docClient || getDocumentClient();
    this.tableName = TableNames.EXECUTION_RUNS;
  }

  /**
   * Build partition key for a rule's executions
   */
  private buildPK(ruleConfigId: string): string {
    return `${KeyPrefixes.RULE}${ruleConfigId}`;
  }

  /**
   * Build sort key for an execution run
   */
  private buildSK(executedAt: string, executionId: string): string {
    return `${KeyPrefixes.EXEC}${executedAt}#${executionId}`;
  }

  /**
   * Build GSI partition key for execution lookup by ID
   */
  private buildGSI1PK(executionId: string): string {
    return `${KeyPrefixes.EXEC}${executionId}`;
  }

  /**
   * Save an execution run
   */
  async saveExecutionRun(run: ExecutionRun): Promise<ExecutionRun> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: this.buildPK(run.ruleConfigId),
          SK: this.buildSK(run.executedAt, run.id),
          GSI1PK: this.buildGSI1PK(run.id),
          ...run,
        },
      })
    );

    return run;
  }


  /**
   * Get an execution run by ID (using GSI)
   */
  async getExecutionRun(id: string): Promise<ExecutionRun | null> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: GSINames.EXECUTION_BY_ID,
        KeyConditionExpression: 'GSI1PK = :gsi1pk',
        ExpressionAttributeValues: {
          ':gsi1pk': this.buildGSI1PK(id),
        },
        Limit: 1,
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return null;
    }

    return this.itemToExecutionRun(result.Items[0]);
  }

  /**
   * List execution runs for a specific rule
   * Returns runs in reverse chronological order (newest first)
   */
  async listExecutionRuns(ruleConfigId: string, limit?: number): Promise<ExecutionRun[]> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': this.buildPK(ruleConfigId),
          ':skPrefix': KeyPrefixes.EXEC,
        },
        ScanIndexForward: false, // Descending order (newest first)
        Limit: limit,
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return [];
    }

    return result.Items.map(item => this.itemToExecutionRun(item));
  }

  /**
   * Convert DynamoDB item to ExecutionRun
   */
  private itemToExecutionRun(item: Record<string, unknown>): ExecutionRun {
    const run: ExecutionRun = {
      id: item.id as string,
      ruleConfigId: item.ruleConfigId as string,
      input: item.input as Record<string, unknown>,
      pathTaken: item.pathTaken as string[],
      executedAt: item.executedAt as string,
      durationMs: item.durationMs as number,
    };

    // Optional fields
    if (item.output) {
      run.output = item.output as Record<string, unknown>;
    }
    if (item.error) {
      run.error = item.error as { code: string; message: string };
    }

    return run;
  }
}
