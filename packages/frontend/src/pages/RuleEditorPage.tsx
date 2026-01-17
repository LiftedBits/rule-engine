import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Tabs,
  Tab,
  IconButton,
  CircularProgress,
  Alert,
  Snackbar,
  Divider,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  useTheme,
} from '@mui/material';
import {
  Save as SaveIcon,
  Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import type {
  RuleConfiguration,
  TreeNode,
  NodeType,
  Schema,
  ConditionGroup,
  Mapper,
} from '@rule-engine/shared';
import { computeTreeContext } from '@rule-engine/shared';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  fetchRule,
  createRule,
  updateRule,
  setCurrentRule,
  clearError,
} from '../store/rulesSlice';
import { fetchSchemas } from '../store/schemasSlice';
import { fetchModifiers } from '../store/modifiersSlice';
import {
  selectNode,
  setUnsavedChanges,
  setTreeContext,
  resetEditor,
} from '../store/editorSlice';
import {
  TreeCanvas,
  SchemaEditor,
  ConditionBuilder,
  ErrorNodeConfig,
} from '../components';
import { MapperEditor } from '../components/MapperEditor/MapperEditor';
import { RuleExecutionTestPanel } from './RuleExecutionTestPanel';

const DEFAULT_DRAWER_WIDTH = 450;
const MIN_DRAWER_WIDTH = 300;
const MAX_DRAWER_WIDTH = 800;

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <Box
      role="tabpanel"
      hidden={value !== index}
      sx={{ height: '100%', overflow: 'auto' }}
    >
      {value === index && children}
    </Box>
  );
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

function createDefaultRule(): Omit<RuleConfiguration, 'id' | 'createdAt' | 'updatedAt'> {
  const rootNodeId = generateId();
  const inputSchemaId = generateId();
  const outputSchemaId = generateId();

  return {
    name: 'New Rule',
    version: 1,
    rootNodeId,
    nodes: {
      [rootNodeId]: {
        id: rootNodeId,
        type: 'transformation',
        mapper: {
          id: generateId(),
          inputSchemaId,
          outputSchemaId,
          mappings: [],
        },
      },
    },
    schemas: {
      [inputSchemaId]: {
        id: inputSchemaId,
        name: 'Input Schema',
        fields: [],
      },
      [outputSchemaId]: {
        id: outputSchemaId,
        name: 'Output Schema',
        fields: [],
      },
    },
  };
}

export function RuleEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const theme = useTheme();

  const isNewRule = id === 'new' || !id;
  const initialTab = searchParams.get('tab') === 'test' ? 2 : 0;

  const { configurations, loading, error } = useAppSelector((state) => state.rules);
  const { available: modifiers } = useAppSelector((state) => state.modifiers);
  const { selectedNodeId, unsavedChanges, treeContext } = useAppSelector(
    (state) => state.editor
  );

  const [localRule, setLocalRule] = useState<Omit<RuleConfiguration, 'id' | 'createdAt' | 'updatedAt'> | null>(null);
  const [tabValue, setTabValue] = useState(initialTab);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  // Resizable drawer state
  const [drawerWidth, setDrawerWidth] = useState(DEFAULT_DRAWER_WIDTH);
  const isResizing = useRef(false);

  const handleMouseDown = useCallback(() => {
    isResizing.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const newWidth = window.innerWidth - e.clientX;
      setDrawerWidth(Math.min(MAX_DRAWER_WIDTH, Math.max(MIN_DRAWER_WIDTH, newWidth)));
    };

    const handleMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Load rule and dependencies
  useEffect(() => {
    dispatch(fetchSchemas());
    dispatch(fetchModifiers());

    if (!isNewRule && id) {
      dispatch(fetchRule(id));
      dispatch(setCurrentRule(id));
    } else {
      setLocalRule(createDefaultRule());
    }

    return () => {
      dispatch(resetEditor());
    };
  }, [dispatch, id, isNewRule]);

  // Sync local rule with store
  useEffect(() => {
    if (!isNewRule && id && configurations[id]) {
      const rule = configurations[id];
      setLocalRule({
        name: rule.name,
        version: rule.version,
        rootNodeId: rule.rootNodeId,
        nodes: { ...rule.nodes },
        schemas: { ...rule.schemas },
      });
    }
  }, [configurations, id, isNewRule]);

  // Compute tree context when rule changes
  useEffect(() => {
    if (localRule && localRule.rootNodeId) {
      const rootNode = localRule.nodes[localRule.rootNodeId];
      const inputSchemaId = rootNode?.mapper?.inputSchemaId;
      const inputSchema = inputSchemaId ? localRule.schemas[inputSchemaId] : null;

      if (inputSchema) {
        const result = computeTreeContext(
          { ...localRule, id: id || 'new', createdAt: '', updatedAt: '' } as RuleConfiguration,
          inputSchema
        );
        if (result.success) {
          dispatch(setTreeContext(result.contextMap));
        }
      }
    }
  }, [localRule, dispatch, id]);

  const selectedNode = useMemo(
    () => (selectedNodeId && localRule ? localRule.nodes[selectedNodeId] : null),
    [selectedNodeId, localRule]
  );

  const nodeContext = useMemo(
    () => (selectedNodeId ? treeContext[selectedNodeId] : null),
    [selectedNodeId, treeContext]
  );

  const handleTabChange = useCallback((_: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  }, []);

  const handleNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (localRule) {
      setLocalRule({ ...localRule, name: e.target.value });
      dispatch(setUnsavedChanges(true));
    }
  }, [localRule, dispatch]);

  const handleNodeSelect = useCallback((nodeId: string) => {
    dispatch(selectNode(nodeId));
  }, [dispatch]);

  const handleNodeAdd = useCallback((parentId: string, type: NodeType, branch: 'true' | 'false' | 'next') => {
    if (!localRule) return;

    const newNodeId = generateId();
    const newNode: TreeNode = {
      id: newNodeId,
      type,
    };

    // Add mapper for transformation/terminal nodes
    if (type === 'transformation' || type === 'terminal') {
      const inputSchemaId = generateId();
      const outputSchemaId = generateId();
      newNode.mapper = {
        id: generateId(),
        inputSchemaId,
        outputSchemaId,
        mappings: [],
      };
      localRule.schemas[inputSchemaId] = { id: inputSchemaId, name: 'Input', fields: [] };
      localRule.schemas[outputSchemaId] = { id: outputSchemaId, name: 'Output', fields: [] };
    }

    // Add condition group for condition nodes
    if (type === 'condition') {
      newNode.conditionGroup = {
        id: generateId(),
        operator: 'AND',
        items: [],
      };
    }

    // Add error config for error nodes
    if (type === 'error') {
      newNode.errorConfig = {
        errorCode: 'ERROR',
        errorMessage: 'An error occurred',
      };
    }

    const parentNode = localRule.nodes[parentId];
    const updatedParent = { ...parentNode };

    if (branch === 'true') {
      updatedParent.trueChildId = newNodeId;
    } else if (branch === 'false') {
      updatedParent.falseChildId = newNodeId;
    } else {
      updatedParent.nextNodeId = newNodeId;
    }

    setLocalRule({
      ...localRule,
      nodes: {
        ...localRule.nodes,
        [parentId]: updatedParent,
        [newNodeId]: newNode,
      },
    });
    dispatch(setUnsavedChanges(true));
  }, [localRule, dispatch]);

  const handleNodeConnect = useCallback((sourceId: string, targetId: string, branch: 'true' | 'false' | 'next') => {
    if (!localRule) return;

    const sourceNode = localRule.nodes[sourceId];
    const updatedSource = { ...sourceNode };

    if (branch === 'true') {
      updatedSource.trueChildId = targetId;
    } else if (branch === 'false') {
      updatedSource.falseChildId = targetId;
    } else {
      updatedSource.nextNodeId = targetId;
    }

    setLocalRule({
      ...localRule,
      nodes: {
        ...localRule.nodes,
        [sourceId]: updatedSource,
      },
    });
    dispatch(setUnsavedChanges(true));
  }, [localRule, dispatch]);

  const handleUpdateNode = useCallback((updates: Partial<TreeNode>) => {
    if (!localRule || !selectedNodeId) return;

    setLocalRule({
      ...localRule,
      nodes: {
        ...localRule.nodes,
        [selectedNodeId]: {
          ...localRule.nodes[selectedNodeId],
          ...updates,
        },
      },
    });
    dispatch(setUnsavedChanges(true));
  }, [localRule, selectedNodeId, dispatch]);

  const handleConditionGroupChange = useCallback((conditionGroup: ConditionGroup) => {
    handleUpdateNode({ conditionGroup });
  }, [handleUpdateNode]);

  const handleMapperChange = useCallback((mapper: Mapper) => {
    handleUpdateNode({ mapper });
  }, [handleUpdateNode]);

  const handleInputSchemaChange = useCallback((schema: Schema | null, isValid: boolean) => {
    if (!localRule || !selectedNode?.mapper || !schema || !isValid) return;

    setLocalRule({
      ...localRule,
      schemas: {
        ...localRule.schemas,
        [selectedNode.mapper.inputSchemaId]: schema,
      },
    });
    dispatch(setUnsavedChanges(true));
  }, [localRule, selectedNode, dispatch]);

  const handleOutputSchemaChange = useCallback((schema: Schema | null, isValid: boolean) => {
    if (!localRule || !selectedNode?.mapper || !schema || !isValid) return;

    setLocalRule({
      ...localRule,
      schemas: {
        ...localRule.schemas,
        [selectedNode.mapper.outputSchemaId]: schema,
      },
    });
    dispatch(setUnsavedChanges(true));
  }, [localRule, selectedNode, dispatch]);

  const handleSave = useCallback(async () => {
    if (!localRule) return;

    try {
      if (isNewRule) {
        await dispatch(createRule(localRule)).unwrap();
        setSnackbar({ open: true, message: 'Rule created successfully', severity: 'success' });
        navigate('/rules');
      } else if (id) {
        await dispatch(updateRule({ id, rule: localRule })).unwrap();
        setSnackbar({ open: true, message: 'Rule saved successfully', severity: 'success' });
        dispatch(setUnsavedChanges(false));
      }
    } catch (err) {
      setSnackbar({ open: true, message: 'Failed to save rule', severity: 'error' });
    }
  }, [localRule, isNewRule, id, dispatch, navigate]);

  const handleBack = useCallback(() => {
    if (unsavedChanges) {
      setDiscardDialogOpen(true);
    } else {
      navigate('/rules');
    }
  }, [unsavedChanges, navigate]);

  const handleDiscardConfirm = useCallback(() => {
    setDiscardDialogOpen(false);
    navigate('/rules');
  }, [navigate]);

  const handleCloseDrawer = useCallback(() => {
    dispatch(selectNode(null));
  }, [dispatch]);

  if (loading && !localRule) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!localRule) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">Rule not found</Alert>
      </Box>
    );
  }

  const inputSchema = selectedNode?.mapper
    ? localRule.schemas[selectedNode.mapper.inputSchemaId]
    : null;
  const outputSchema = selectedNode?.mapper
    ? localRule.schemas[selectedNode.mapper.outputSchemaId]
    : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Header */}
      <Paper
        elevation={1}
        sx={{
          p: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          borderRadius: 0,
        }}
      >
        <IconButton onClick={handleBack}>
          <ArrowBackIcon />
        </IconButton>

        <TextField
          value={localRule.name}
          onChange={handleNameChange}
          variant="standard"
          sx={{ flex: 1, maxWidth: 400 }}
          InputProps={{
            sx: { fontSize: '1.25rem', fontWeight: 500 },
          }}
        />

        <Box sx={{ flex: 1 }} />

        {unsavedChanges && (
          <Typography variant="caption" color="warning.main">
            Unsaved changes
          </Typography>
        )}

        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={loading}
        >
          {isNewRule ? 'Create' : 'Save'}
        </Button>
      </Paper>

      {error && (
        <Alert severity="error" onClose={() => dispatch(clearError())}>
          {error}
        </Alert>
      )}

      {/* Main Content */}
      <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Left Panel - Tree Canvas and Tabs */}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            mr: selectedNodeId ? `${drawerWidth}px` : 0,
            transition: isResizing.current ? 'none' : 'margin-right 0.3s',
          }}
        >
          <Tabs value={tabValue} onChange={handleTabChange} sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tab label="Decision Tree" />
            <Tab label="Schemas" />
            <Tab label="Test Execution" />
          </Tabs>

          <TabPanel value={tabValue} index={0}>
            <Box sx={{ height: '100%', p: 2 }}>
              <TreeCanvas
                nodes={localRule.nodes}
                rootNodeId={localRule.rootNodeId}
                selectedNodeId={selectedNodeId}
                onNodeSelect={handleNodeSelect}
                onNodeAdd={handleNodeAdd}
                onNodeConnect={handleNodeConnect}
              />
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <Box sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Global Schemas
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Manage schemas used across the rule configuration. Select a node to edit its specific input/output schemas.
              </Typography>
              <Stack spacing={2}>
                {Object.values(localRule.schemas).map((schema) => (
                  <Paper key={schema.id} sx={{ p: 2 }}>
                    <Typography variant="subtitle1">{schema.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {schema.fields.length} fields
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <RuleExecutionTestPanel
              ruleId={isNewRule ? null : id || null}
              nodes={localRule.nodes}
            />
          </TabPanel>
        </Box>

        {/* Right Panel - Node Configuration */}
        {selectedNodeId && selectedNode && (
          <Box
            sx={{
              position: 'absolute',
              right: 0,
              top: 0,
              bottom: 0,
              width: drawerWidth,
              display: 'flex',
              bgcolor: 'background.paper',
              borderLeft: 1,
              borderColor: 'divider',
            }}
          >
            {/* Resize Handle */}
            <Box
              onMouseDown={handleMouseDown}
              sx={{
                width: 6,
                cursor: 'col-resize',
                bgcolor: 'transparent',
                '&:hover': {
                  bgcolor: theme.palette.action.hover,
                },
                flexShrink: 0,
              }}
            />

            {/* Panel Content */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Panel Header */}
              <Box
                sx={{
                  p: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography variant="h6">
                  {selectedNode.type.charAt(0).toUpperCase() + selectedNode.type.slice(1)} Node
                </Typography>
                <IconButton onClick={handleCloseDrawer} size="small">
                  <CloseIcon />
                </IconButton>
              </Box>

              {/* Drawer Content */}
              <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
                <Stack spacing={3}>
                  {/* Node ID */}
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      Node ID
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                      {selectedNode.id}
                    </Typography>
                  </Box>

                  <Divider />

                  {/* Condition Builder for condition nodes */}
                  {selectedNode.type === 'condition' && nodeContext && (
                    <ConditionBuilder
                      conditionGroup={selectedNode.conditionGroup}
                      availableFields={nodeContext.inputSchema?.fields || []}
                      onChange={handleConditionGroupChange}
                    />
                  )}

                  {/* Schema Editors for transformation/terminal nodes */}
                  {(selectedNode.type === 'transformation' || selectedNode.type === 'terminal') &&
                    selectedNode.mapper && (
                      <>
                        <Box>
                          <Typography variant="subtitle2" gutterBottom>
                            Input Schema
                          </Typography>
                          <SchemaEditor
                            schema={inputSchema}
                            onChange={handleInputSchemaChange}
                          />
                        </Box>

                        <Box>
                          <Typography variant="subtitle2" gutterBottom>
                            Output Schema
                          </Typography>
                          <SchemaEditor
                            schema={outputSchema}
                            onChange={handleOutputSchemaChange}
                          />
                        </Box>

                        <Divider />

                        {/* Mapper Editor */}
                        {inputSchema && outputSchema && (
                          <MapperEditor
                            mapper={selectedNode.mapper}
                            inputSchema={inputSchema}
                            outputSchema={outputSchema}
                            availableModifiers={modifiers}
                            pathFromRoot={nodeContext?.pathFromRoot}
                            onChange={handleMapperChange}
                          />
                        )}
                      </>
                    )}

                  {/* Error Node Config */}
                  {(selectedNode.type === 'terminal' || selectedNode.type === 'error') && (
                    <ErrorNodeConfig
                      node={selectedNode}
                      onUpdateNode={handleUpdateNode}
                    />
                  )}
                </Stack>
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Discard Changes Dialog */}
      <Dialog open={discardDialogOpen} onClose={() => setDiscardDialogOpen(false)}>
        <DialogTitle>Discard Changes?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You have unsaved changes. Are you sure you want to leave without saving?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscardDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleDiscardConfirm} color="error">
            Discard
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default RuleEditorPage;
