import { useState, useCallback } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Alert,
  CircularProgress,
  Divider,
  Stack,
  Chip,
  Stepper,
  Step,
  StepLabel,
  StepContent,
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  CheckCircle as SuccessIcon,
  Error as ErrorIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import type { TreeNode } from '@rule-engine/shared';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { executeRule, clearExecutionResult } from '../store/rulesSlice';

interface RuleExecutionTestPanelProps {
  ruleId: string | null;
  nodes: Record<string, TreeNode>;
}

export function RuleExecutionTestPanel({ ruleId, nodes }: RuleExecutionTestPanelProps) {
  const dispatch = useAppDispatch();
  const { executionResult, executionLoading } = useAppSelector((state) => state.rules);

  const [inputJson, setInputJson] = useState('{\n  \n}');
  const [jsonError, setJsonError] = useState<string | null>(null);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setInputJson(value);

    // Validate JSON
    try {
      JSON.parse(value);
      setJsonError(null);
    } catch (err) {
      setJsonError('Invalid JSON syntax');
    }
  }, []);

  const handleExecute = useCallback(async () => {
    if (!ruleId || jsonError) return;

    try {
      const input = JSON.parse(inputJson);
      await dispatch(executeRule({ id: ruleId, input }));
    } catch (err) {
      setJsonError('Failed to parse JSON');
    }
  }, [ruleId, inputJson, jsonError, dispatch]);

  const handleClear = useCallback(() => {
    dispatch(clearExecutionResult());
    setInputJson('{\n  \n}');
    setJsonError(null);
  }, [dispatch]);

  const getNodeLabel = (nodeId: string): string => {
    const node = nodes[nodeId];
    if (!node) return nodeId;
    return `${node.type.charAt(0).toUpperCase() + node.type.slice(1)} (${nodeId.slice(0, 8)}...)`;
  };

  const getNodeIcon = (_nodeId: string, index: number, pathLength: number) => {
    const isLast = index === pathLength - 1;

    if (isLast) {
      if (executionResult?.error) {
        return <ErrorIcon color="error" />;
      }
      return <SuccessIcon color="success" />;
    }

    return null;
  };

  if (!ruleId) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">
          Save the rule first to test execution. You can test the rule after it has been created.
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, height: '100%', overflow: 'auto' }}>
      <Stack spacing={3}>
        {/* Header */}
        <Box>
          <Typography variant="h6" gutterBottom>
            Test Rule Execution
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enter JSON input to test the rule execution. The result will show the output or error,
            along with the path taken through the decision tree.
          </Typography>
        </Box>

        {/* Input Section */}
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            JSON Input
          </Typography>
          <TextField
            multiline
            rows={10}
            fullWidth
            value={inputJson}
            onChange={handleInputChange}
            error={!!jsonError}
            helperText={jsonError}
            placeholder='{"key": "value"}'
            sx={{
              '& .MuiInputBase-input': {
                fontFamily: 'monospace',
                fontSize: '0.875rem',
              },
            }}
          />

          <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              startIcon={executionLoading ? <CircularProgress size={20} /> : <PlayIcon />}
              onClick={handleExecute}
              disabled={executionLoading || !!jsonError}
            >
              Execute
            </Button>
            <Button
              variant="outlined"
              startIcon={<ClearIcon />}
              onClick={handleClear}
            >
              Clear
            </Button>
          </Box>
        </Paper>

        {/* Results Section */}
        {executionResult && (
          <>
            <Divider />

            {/* Execution Info */}
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Chip
                label={`Duration: ${executionResult.durationMs}ms`}
                size="small"
                variant="outlined"
              />
              <Chip
                label={`Execution ID: ${executionResult.executionId?.slice(0, 12)}...`}
                size="small"
                variant="outlined"
              />
              <Chip
                icon={executionResult.error ? <ErrorIcon /> : <SuccessIcon />}
                label={executionResult.error ? 'Error' : 'Success'}
                size="small"
                color={executionResult.error ? 'error' : 'success'}
              />
            </Box>

            {/* Output or Error */}
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                {executionResult.error ? 'Error Response' : 'Output'}
              </Typography>
              <Box
                sx={{
                  p: 2,
                  bgcolor: executionResult.error ? 'error.light' : 'success.light',
                  borderRadius: 1,
                  fontFamily: 'monospace',
                  fontSize: '0.875rem',
                  overflow: 'auto',
                  maxHeight: 300,
                }}
              >
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                  {JSON.stringify(
                    executionResult.error
                      ? { error: executionResult.error }
                      : executionResult.output,
                    null,
                    2
                  )}
                </pre>
              </Box>
            </Paper>

            {/* Path Taken Visualization */}
            <Paper sx={{ p: 2 }}>
              <Typography variant="subtitle2" gutterBottom>
                Execution Path
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                The path taken through the decision tree during execution:
              </Typography>

              <Stepper orientation="vertical" activeStep={executionResult.pathTaken.length}>
                {executionResult.pathTaken.map((nodeId, index) => {
                  const node = nodes[nodeId];
                  const isLast = index === executionResult.pathTaken.length - 1;

                  return (
                    <Step key={nodeId} completed>
                      <StepLabel
                        icon={getNodeIcon(nodeId, index, executionResult.pathTaken.length)}
                        sx={{
                          '& .MuiStepLabel-label': {
                            fontWeight: isLast ? 'bold' : 'normal',
                          },
                        }}
                      >
                        {getNodeLabel(nodeId)}
                      </StepLabel>
                      <StepContent>
                        <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                          <Chip
                            label={node?.type || 'unknown'}
                            size="small"
                            variant="outlined"
                            color={
                              node?.type === 'error'
                                ? 'error'
                                : node?.type === 'terminal'
                                ? 'success'
                                : 'default'
                            }
                          />
                          {node?.type === 'condition' && (
                            <Chip
                              label={`${node.conditionGroup?.items.length || 0} conditions`}
                              size="small"
                              variant="outlined"
                            />
                          )}
                          {(node?.type === 'transformation' || node?.type === 'terminal') &&
                            node.mapper && (
                              <Chip
                                label={`${node.mapper.mappings.length} mappings`}
                                size="small"
                                variant="outlined"
                              />
                            )}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                          ID: {nodeId}
                        </Typography>
                      </StepContent>
                    </Step>
                  );
                })}
              </Stepper>
            </Paper>
          </>
        )}
      </Stack>
    </Box>
  );
}

export default RuleExecutionTestPanel;
