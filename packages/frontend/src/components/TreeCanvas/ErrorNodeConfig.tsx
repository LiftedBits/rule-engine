import { useState, useCallback, useEffect } from 'react';
import {
  Box,
  TextField,
  Typography,
  Paper,
  Stack,
  Switch,
  FormControlLabel,
  Alert,
} from '@mui/material';
import { Error as ErrorIcon } from '@mui/icons-material';
import type { TreeNode } from '@rule-engine/shared';

export interface ErrorNodeConfigProps {
  node: TreeNode;
  onUpdateNode: (updates: Partial<TreeNode>) => void;
}

/**
 * ErrorNodeConfig Component
 * Allows configuring a terminal node as an error node with error code and message
 * Requirements: 5.6
 */
export function ErrorNodeConfig({ node, onUpdateNode }: ErrorNodeConfigProps) {
  const isErrorNode = node.type === 'error';
  const [errorCode, setErrorCode] = useState(node.errorConfig?.errorCode || '');
  const [errorMessage, setErrorMessage] = useState(node.errorConfig?.errorMessage || '');

  // Sync local state with node props
  useEffect(() => {
    setErrorCode(node.errorConfig?.errorCode || '');
    setErrorMessage(node.errorConfig?.errorMessage || '');
  }, [node.errorConfig]);

  const handleToggleErrorNode = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const isError = event.target.checked;
      if (isError) {
        // Convert to error node
        onUpdateNode({
          type: 'error',
          errorConfig: {
            errorCode: errorCode || 'ERROR',
            errorMessage: errorMessage || 'An error occurred',
          },
        });
      } else {
        // Convert back to terminal node
        onUpdateNode({
          type: 'terminal',
          errorConfig: undefined,
        });
      }
    },
    [onUpdateNode, errorCode, errorMessage]
  );

  const handleErrorCodeChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newCode = event.target.value;
      setErrorCode(newCode);
      if (isErrorNode) {
        onUpdateNode({
          errorConfig: {
            errorCode: newCode,
            errorMessage: errorMessage,
          },
        });
      }
    },
    [isErrorNode, errorMessage, onUpdateNode]
  );

  const handleErrorMessageChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newMessage = event.target.value;
      setErrorMessage(newMessage);
      if (isErrorNode) {
        onUpdateNode({
          errorConfig: {
            errorCode: errorCode,
            errorMessage: newMessage,
          },
        });
      }
    },
    [isErrorNode, errorCode, onUpdateNode]
  );

  // Only show for terminal or error nodes
  if (node.type !== 'terminal' && node.type !== 'error') {
    return null;
  }

  return (
    <Paper
      elevation={1}
      sx={{
        p: 2,
        border: 1,
        borderColor: isErrorNode ? 'error.main' : 'divider',
        bgcolor: isErrorNode ? 'error.light' : 'background.paper',
      }}
    >
      <Stack spacing={2}>
        {/* Header */}
        <Stack direction="row" alignItems="center" spacing={1}>
          <ErrorIcon color={isErrorNode ? 'error' : 'disabled'} />
          <Typography variant="subtitle1" fontWeight="medium">
            Error Configuration
          </Typography>
        </Stack>

        {/* Toggle */}
        <FormControlLabel
          control={
            <Switch
              checked={isErrorNode}
              onChange={handleToggleErrorNode}
              color="error"
            />
          }
          label={
            <Typography variant="body2">
              Mark as error terminal node
            </Typography>
          }
        />

        {/* Info Alert */}
        {!isErrorNode && (
          <Alert severity="info" sx={{ py: 0.5 }}>
            Enable this to return an error response instead of transformed output when this node is reached.
          </Alert>
        )}

        {/* Error Configuration Fields */}
        {isErrorNode && (
          <Stack spacing={2}>
            <TextField
              label="Error Code"
              value={errorCode}
              onChange={handleErrorCodeChange}
              placeholder="e.g., VALIDATION_ERROR"
              size="small"
              fullWidth
              required
              helperText="A unique identifier for this error type"
              InputProps={{
                sx: { fontFamily: 'monospace' },
              }}
            />

            <TextField
              label="Error Message"
              value={errorMessage}
              onChange={handleErrorMessageChange}
              placeholder="e.g., The input data failed validation"
              size="small"
              fullWidth
              required
              multiline
              rows={2}
              helperText="A human-readable description of the error"
            />

            {/* Preview */}
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                Response Preview:
              </Typography>
              <Paper
                variant="outlined"
                sx={{
                  p: 1.5,
                  bgcolor: 'grey.100',
                  fontFamily: 'monospace',
                  fontSize: '0.75rem',
                }}
              >
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
                  {JSON.stringify(
                    {
                      error: {
                        code: errorCode || 'ERROR',
                        message: errorMessage || 'An error occurred',
                      },
                    },
                    null,
                    2
                  )}
                </pre>
              </Paper>
            </Box>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

export default ErrorNodeConfig;
