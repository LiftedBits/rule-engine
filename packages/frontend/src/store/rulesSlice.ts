import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import type { RuleConfiguration } from '@rule-engine/shared';
import { rulesApi, ExecutionResult } from '../api/client';

// Async thunks
export const fetchRules = createAsyncThunk(
  'rules/fetchRules',
  async () => {
    return await rulesApi.list();
  }
);

export const fetchRule = createAsyncThunk(
  'rules/fetchRule',
  async (id: string) => {
    return await rulesApi.get(id);
  }
);

export const createRule = createAsyncThunk(
  'rules/createRule',
  async (rule: Omit<RuleConfiguration, 'id' | 'createdAt' | 'updatedAt'>) => {
    return await rulesApi.create(rule);
  }
);

export const updateRule = createAsyncThunk(
  'rules/updateRule',
  async ({ id, rule }: { id: string; rule: Partial<RuleConfiguration> }) => {
    return await rulesApi.update(id, rule);
  }
);

export const deleteRule = createAsyncThunk(
  'rules/deleteRule',
  async (id: string) => {
    await rulesApi.delete(id);
    return id;
  }
);

export const executeRule = createAsyncThunk(
  'rules/executeRule',
  async ({ id, input }: { id: string; input: Record<string, unknown> }) => {
    return await rulesApi.execute(id, input);
  }
);

// State interface
interface RulesState {
  configurations: Record<string, RuleConfiguration>;
  currentRuleId: string | null;
  loading: boolean;
  error: string | null;
  executionResult: ExecutionResult | null;
  executionLoading: boolean;
}

const initialState: RulesState = {
  configurations: {},
  currentRuleId: null,
  loading: false,
  error: null,
  executionResult: null,
  executionLoading: false,
};

const rulesSlice = createSlice({
  name: 'rules',
  initialState,
  reducers: {
    setCurrentRule: (state, action: PayloadAction<string | null>) => {
      state.currentRuleId = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    clearExecutionResult: (state) => {
      state.executionResult = null;
    },
  },
  extraReducers: (builder) => {
    // fetchRules
    builder.addCase(fetchRules.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchRules.fulfilled, (state, action) => {
      state.loading = false;
      state.configurations = action.payload.reduce((acc, rule) => {
        acc[rule.id] = rule;
        return acc;
      }, {} as Record<string, RuleConfiguration>);
    });
    builder.addCase(fetchRules.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to fetch rules';
    });

    // fetchRule
    builder.addCase(fetchRule.fulfilled, (state, action) => {
      state.configurations[action.payload.id] = action.payload;
    });

    // createRule
    builder.addCase(createRule.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(createRule.fulfilled, (state, action) => {
      state.loading = false;
      state.configurations[action.payload.id] = action.payload;
      state.currentRuleId = action.payload.id;
    });
    builder.addCase(createRule.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to create rule';
    });

    // updateRule
    builder.addCase(updateRule.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(updateRule.fulfilled, (state, action) => {
      state.loading = false;
      state.configurations[action.payload.id] = action.payload;
    });
    builder.addCase(updateRule.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to update rule';
    });

    // deleteRule
    builder.addCase(deleteRule.fulfilled, (state, action) => {
      delete state.configurations[action.payload];
      if (state.currentRuleId === action.payload) {
        state.currentRuleId = null;
      }
    });

    // executeRule
    builder.addCase(executeRule.pending, (state) => {
      state.executionLoading = true;
      state.executionResult = null;
    });
    builder.addCase(executeRule.fulfilled, (state, action) => {
      state.executionLoading = false;
      state.executionResult = action.payload;
    });
    builder.addCase(executeRule.rejected, (state, action) => {
      state.executionLoading = false;
      state.error = action.error.message || 'Failed to execute rule';
    });
  },
});

export const { setCurrentRule, clearError, clearExecutionResult } = rulesSlice.actions;
export default rulesSlice.reducer;
