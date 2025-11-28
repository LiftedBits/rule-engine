import { configureStore } from '@reduxjs/toolkit';
import rulesReducer from './rulesSlice';
import schemasReducer from './schemasSlice';
import editorReducer from './editorSlice';
import modifiersReducer from './modifiersSlice';

export const store = configureStore({
  reducer: {
    rules: rulesReducer,
    schemas: schemasReducer,
    editor: editorReducer,
    modifiers: modifiersReducer,
  },
});

// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Re-export actions and thunks for convenience
export * from './rulesSlice';
export * from './schemasSlice';
export * from './editorSlice';
export * from './modifiersSlice';
