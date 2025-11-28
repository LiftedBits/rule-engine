import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import type { Schema } from '@rule-engine/shared';
import { schemasApi } from '../api/client';

// Async thunks
export const fetchSchemas = createAsyncThunk(
  'schemas/fetchSchemas',
  async () => {
    return await schemasApi.list();
  }
);

export const fetchSchema = createAsyncThunk(
  'schemas/fetchSchema',
  async (id: string) => {
    return await schemasApi.get(id);
  }
);

export const createSchema = createAsyncThunk(
  'schemas/createSchema',
  async (schema: Omit<Schema, 'id'>) => {
    return await schemasApi.create(schema);
  }
);

// State interface
interface SchemasState {
  items: Record<string, Schema>;
  loading: boolean;
  error: string | null;
}

const initialState: SchemasState = {
  items: {},
  loading: false,
  error: null,
};

const schemasSlice = createSlice({
  name: 'schemas',
  initialState,
  reducers: {
    clearSchemasError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // fetchSchemas
    builder.addCase(fetchSchemas.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchSchemas.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload.reduce((acc, schema) => {
        acc[schema.id] = schema;
        return acc;
      }, {} as Record<string, Schema>);
    });
    builder.addCase(fetchSchemas.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to fetch schemas';
    });

    // fetchSchema
    builder.addCase(fetchSchema.fulfilled, (state, action) => {
      state.items[action.payload.id] = action.payload;
    });

    // createSchema
    builder.addCase(createSchema.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(createSchema.fulfilled, (state, action) => {
      state.loading = false;
      state.items[action.payload.id] = action.payload;
    });
    builder.addCase(createSchema.rejected, (state, action) => {
      state.loading = false;
      state.error = action.error.message || 'Failed to create schema';
    });
  },
});

export const { clearSchemasError } = schemasSlice.actions;
export default schemasSlice.reducer;
