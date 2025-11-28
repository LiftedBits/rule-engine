/**
 * DynamoDB client configuration and table definitions
 * Requirements: 5.4, 6.2
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

/**
 * DynamoDB configuration options
 */
export interface DynamoDBConfig {
  region?: string;
  endpoint?: string;  // For local development
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
  };
}

/**
 * Table names for the rule engine
 */
export const TableNames = {
  RULE_CONFIGURATIONS: process.env.RULE_CONFIGURATIONS_TABLE || 'RuleConfigurations',
  EXECUTION_RUNS: process.env.EXECUTION_RUNS_TABLE || 'ExecutionRuns',
  SCHEMAS: process.env.SCHEMAS_TABLE || 'Schemas',
} as const;

/**
 * GSI names
 */
export const GSINames = {
  EXECUTION_BY_ID: 'ExecutionById',
} as const;

/**
 * Key prefixes for composite keys
 */
export const KeyPrefixes = {
  RULE: 'RULE#',
  VERSION: 'VERSION#',
  EXEC: 'EXEC#',
  SCHEMA: 'SCHEMA#',
  METADATA: 'METADATA',
} as const;

/**
 * Create DynamoDB client with optional configuration
 */
export function createDynamoDBClient(config?: DynamoDBConfig): DynamoDBClient {
  const clientConfig: ConstructorParameters<typeof DynamoDBClient>[0] = {
    region: config?.region || process.env.AWS_REGION || 'us-east-1',
  };

  if (config?.endpoint) {
    clientConfig.endpoint = config.endpoint;
  }

  if (config?.credentials) {
    clientConfig.credentials = config.credentials;
  }

  return new DynamoDBClient(clientConfig);
}


/**
 * Create DynamoDB Document client for simplified operations
 */
export function createDocumentClient(config?: DynamoDBConfig): DynamoDBDocumentClient {
  const client = createDynamoDBClient(config);
  
  return DynamoDBDocumentClient.from(client, {
    marshallOptions: {
      convertEmptyValues: false,
      removeUndefinedValues: true,
      convertClassInstanceToMap: true,
    },
    unmarshallOptions: {
      wrapNumbers: false,
    },
  });
}

/**
 * Table schema definitions for reference
 * These define the structure expected in DynamoDB
 */
export const TableSchemas = {
  /**
   * RuleConfigurations Table
   * PK: RULE#{ruleId}
   * SK: VERSION#{version}
   */
  RuleConfigurations: {
    tableName: TableNames.RULE_CONFIGURATIONS,
    keySchema: {
      partitionKey: 'PK',  // RULE#{ruleId}
      sortKey: 'SK',       // VERSION#{version}
    },
    attributes: [
      'id',
      'name',
      'version',
      'rootNodeId',
      'nodes',
      'schemas',
      'createdAt',
      'updatedAt',
    ],
  },

  /**
   * ExecutionRuns Table
   * PK: RULE#{ruleId}
   * SK: EXEC#{timestamp}#{executionId}
   * GSI: ExecutionById - PK: EXEC#{executionId}
   */
  ExecutionRuns: {
    tableName: TableNames.EXECUTION_RUNS,
    keySchema: {
      partitionKey: 'PK',  // RULE#{ruleId}
      sortKey: 'SK',       // EXEC#{timestamp}#{executionId}
    },
    gsi: {
      name: GSINames.EXECUTION_BY_ID,
      keySchema: {
        partitionKey: 'GSI1PK',  // EXEC#{executionId}
      },
    },
    attributes: [
      'id',
      'ruleConfigId',
      'input',
      'output',
      'error',
      'pathTaken',
      'executedAt',
      'durationMs',
    ],
  },

  /**
   * Schemas Table
   * PK: SCHEMA#{schemaId}
   * SK: METADATA
   */
  Schemas: {
    tableName: TableNames.SCHEMAS,
    keySchema: {
      partitionKey: 'PK',  // SCHEMA#{schemaId}
      sortKey: 'SK',       // METADATA
    },
    attributes: [
      'id',
      'name',
      'fields',
      'createdAt',
      'updatedAt',
    ],
  },
} as const;

/**
 * Default DynamoDB Document client instance
 */
let defaultDocClient: DynamoDBDocumentClient | null = null;

/**
 * Get or create the default document client
 */
export function getDocumentClient(config?: DynamoDBConfig): DynamoDBDocumentClient {
  if (!defaultDocClient || config) {
    defaultDocClient = createDocumentClient(config);
  }
  return defaultDocClient;
}

/**
 * Reset the default client (useful for testing)
 */
export function resetDocumentClient(): void {
  defaultDocClient = null;
}
