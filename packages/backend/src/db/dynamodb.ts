/**
 * DynamoDB client configuration and table definitions
 * Requirements: 5.4, 6.2
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import {
  TableNames as BaseTableNames,
  TableEnvVars,
  GSINames,
  KeyPrefixes,
  DEFAULT_AWS_REGION,
} from '@rule-engine/shared';

// Re-export from shared for backward compatibility
export { GSINames, KeyPrefixes };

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
 * Table names with environment variable overrides
 */
export const TableNames = {
  RULE_CONFIGURATIONS: process.env[TableEnvVars.RULE_CONFIGURATIONS] || BaseTableNames.RULE_CONFIGURATIONS,
  EXECUTION_RUNS: process.env[TableEnvVars.EXECUTION_RUNS] || BaseTableNames.EXECUTION_RUNS,
  SCHEMAS: process.env[TableEnvVars.SCHEMAS] || BaseTableNames.SCHEMAS,
} as const;

/**
 * Create DynamoDB client with optional configuration
 */
export function createDynamoDBClient(config?: DynamoDBConfig): DynamoDBClient {
  const clientConfig: ConstructorParameters<typeof DynamoDBClient>[0] = {
    region: config?.region || process.env.AWS_REGION || DEFAULT_AWS_REGION,
  };

  if (config?.endpoint) {
    clientConfig.endpoint = config.endpoint;
  }

  console.log(`aws key id: ${process.env.DDB_ACCESS_KEY_ID}`);
  if (config?.credentials) {
    clientConfig.credentials = config.credentials;
  } else if (process.env.DDB_ACCESS_KEY_ID && process.env.DDB_SECRET_ACCESS_KEY) {
    clientConfig.credentials = {
      accessKeyId: process.env.DDB_ACCESS_KEY_ID,
      secretAccessKey: process.env.DDB_SECRET_ACCESS_KEY,
    };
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
