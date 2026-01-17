import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { FieldType } from '@rule-engine/shared';
import { modifiersApi } from '../api/client';

// Modifier function info (without execute function for serialization)
export interface ParameterInfo {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  description: string;
  defaultValue?: unknown;
}

export interface ModifierFunctionInfo {
  id: string;
  name: string;
  description: string;
  /** Number of source fields required (default: 1) */
  sourceCount?: number;
  inputType: FieldType;
  outputType: FieldType;
  parameters: ParameterInfo[];
}

// Async thunks
export const fetchModifiers = createAsyncThunk(
  'modifiers/fetchModifiers',
  async () => {
    return await modifiersApi.list();
  }
);

// State interface
interface ModifiersState {
  available: ModifierFunctionInfo[];
  loading: boolean;
  error: string | null;
}

const initialState: ModifiersState = {
  available: [],
  loading: false,
  error: null,
};

const modifiersSlice = createSlice({
  name: 'modifiers',
  initialState,
  reducers: {
    clearModifiersError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchModifiers.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchModifiers.fulfilled, (state, action) => {
      state.loading = false;
      state.available = action.payload;
    });
    builder.addCase(fetchModifiers.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to fetch modifiers';
    });
  },
});

export const { clearModifiersError } = modifiersSlice.actions;
export default modifiersSlice.reducer;
