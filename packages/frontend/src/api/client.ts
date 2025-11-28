import axios from 'axios';
import type { RuleConfiguration, Schema, ExecutionRun } from '@rule-engine/shared';
import type { ModifierFunctionInfo } from '../store/modifiersSlice';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Rule Configuration API
export const rulesApi = {
  list: async (): Promise<RuleConfiguration[]> => {
    const response = await api.get<RuleConfiguration[]>('/rules');
    return response.data;
  },

  get: async (id: string): Promise<RuleConfiguration> => {
    const response = await api.get<RuleConfiguration>(`/rules/${id}`);
    return response.data;
  },

  create: async (rule: Omit<RuleConfiguration, 'id' | 'createdAt' | 'updatedAt'>): Promise<RuleConfiguration> => {
    const response = await api.post<RuleConfiguration>('/rules', rule);
    return response.data;
  },

  update: async (id: string, rule: Partial<RuleConfiguration>): Promise<RuleConfiguration> => {
    const response = await api.put<RuleConfiguration>(`/rules/${id}`, rule);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/rules/${id}`);
  },

  execute: async (id: string, input: Record<string, unknown>): Promise<ExecutionResult> => {
    const response = await api.post<ExecutionResult>(`/rules/${id}/execute`, input);
    return response.data;
  },

  listExecutions: async (ruleId: string): Promise<ExecutionRun[]> => {
    const response = await api.get<ExecutionRun[]>(`/rules/${ruleId}/executions`);
    return response.data;
  },
};

// Schema API
export const schemasApi = {
  list: async (): Promise<Schema[]> => {
    const response = await api.get<Schema[]>('/schemas');
    return response.data;
  },

  get: async (id: string): Promise<Schema> => {
    const response = await api.get<Schema>(`/schemas/${id}`);
    return response.data;
  },

  create: async (schema: Omit<Schema, 'id'>): Promise<Schema> => {
    const response = await api.post<Schema>('/schemas', schema);
    return response.data;
  },
};

// Modifiers API
export const modifiersApi = {
  list: async (): Promise<ModifierFunctionInfo[]> => {
    const response = await api.get<ModifierFunctionInfo[]>('/modifiers');
    return response.data;
  },
};

// Execution result type
export interface ExecutionResult {
  output?: Record<string, unknown>;
  error?: { code: string; message: string };
  pathTaken: string[];
  executionId: string;
  durationMs: number;
}

export default api;
