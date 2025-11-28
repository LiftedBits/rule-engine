import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { TreeContextMap } from '@rule-engine/shared';

// Editor mode types
export type EditorMode = 'schema' | 'condition' | 'mapper' | 'tree';

// State interface
interface EditorState {
  selectedNodeId: string | null;
  mode: EditorMode;
  unsavedChanges: boolean;
  treeContext: TreeContextMap;
}

const initialState: EditorState = {
  selectedNodeId: null,
  mode: 'tree',
  unsavedChanges: false,
  treeContext: {},
};

const editorSlice = createSlice({
  name: 'editor',
  initialState,
  reducers: {
    selectNode: (state, action: PayloadAction<string | null>) => {
      state.selectedNodeId = action.payload;
    },
    setEditorMode: (state, action: PayloadAction<EditorMode>) => {
      state.mode = action.payload;
    },
    setUnsavedChanges: (state, action: PayloadAction<boolean>) => {
      state.unsavedChanges = action.payload;
    },
    setTreeContext: (state, action: PayloadAction<TreeContextMap>) => {
      state.treeContext = action.payload;
    },
    resetEditor: (state) => {
      state.selectedNodeId = null;
      state.mode = 'tree';
      state.unsavedChanges = false;
      state.treeContext = {};
    },
  },
});

export const {
  selectNode,
  setEditorMode,
  setUnsavedChanges,
  setTreeContext,
  resetEditor,
} = editorSlice.actions;

export default editorSlice.reducer;
