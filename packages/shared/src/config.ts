/**
 * Shared configuration constants for the rule engine
 * Table names, key prefixes, and GSI names used across backend and frontend
 */

/**
 * DynamoDB table names for the rule engine
 * Can be overridden via environment variables
 */
export const TableNames = {
  RULE_CONFIGURATIONS: 'RuleConfigurations',
  EXECUTION_RUNS: 'ExecutionRuns',
  SCHEMAS: 'Schemas',
} as const;

/**
 * Environment variable names for table overrides
 */
export const TableEnvVars = {
  RULE_CONFIGURATIONS: 'RULE_CONFIGURATIONS_TABLE',
  EXECUTION_RUNS: 'EXECUTION_RUNS_TABLE',
  SCHEMAS: 'SCHEMAS_TABLE',
} as const;

/**
 * GSI (Global Secondary Index) names
 */
export const GSINames = {
  EXECUTION_BY_ID: 'ExecutionById',
} as const;

/**
 * Key prefixes for DynamoDB composite keys
 */
export const KeyPrefixes = {
  RULE: 'RULE#',
  VERSION: 'VERSION#',
  EXEC: 'EXEC#',
  SCHEMA: 'SCHEMA#',
  METADATA: 'METADATA',
} as const;

/**
 * API route paths
 */
export const ApiRoutes = {
  RULES: '/api/rules',
  SCHEMAS: '/api/schemas',
  EXECUTE: '/api/execute',
} as const;

/**
 * Default AWS region
 */
export const DEFAULT_AWS_REGION = 'us-east-1';

export type TableName = typeof TableNames[keyof typeof TableNames];
export type GSIName = typeof GSINames[keyof typeof GSINames];
export type KeyPrefix = typeof KeyPrefixes[keyof typeof KeyPrefixes];
