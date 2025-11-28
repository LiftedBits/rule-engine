import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Stack,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  CallSplit as ConditionIcon,
  Transform as TransformIcon,
  Error as ErrorIcon,
  CheckCircle as TerminalIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import type { NodeType, TreeNode } from '@rule-engine/shared';

export interface AddNodeDialogProps {
  open: boolean;
  onClose: () => void;
  onAddNew: (type: NodeType) => void;
  onConnectExisting: (targetNodeId: string) => void;
  existingNodes: TreeNode[];
  branch: 'true' | 'false' | 'next';
  parentNodeId: string;
}

const nodeTypeOptions: { type: NodeType; label: string; description: string; icon: React.ElementType }[] = [
  {
    type: 'condition',
    label: 'Condition Node',
    description: 'Evaluates conditions and routes to true/false branches',
    icon: ConditionIcon,
  },
  {
    type: 'transformation',
    label: 'Transformation Node',
    description: 'Applies field mappings and transformations',
    icon: TransformIcon,
  },
  {
    type: 'terminal',
    label: 'Terminal Node',
    description: 'End point that returns the final output',
    icon: TerminalIcon,
  },
  {
    type: 'error',
    label: 'Error Node',
    description: 'End point that returns an error response',
    icon: ErrorIcon,
  },
];

/**
 * AddNodeDialog Component
 * Dialog for adding a new node or connecting to an existing node
 * Requirements: 4.1, 4.4
 */
export function AddNodeDialog({
  open,
  onClose,
  onAddNew,
  onConnectExisting,
  existingNodes,
  branch,
  parentNodeId,
}: AddNodeDialogProps) {
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [selectedType, setSelectedType] = useState<NodeType>('transformation');
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');

  // Filter out the parent node and nodes that would create cycles
  const availableNodes = existingNodes.filter(
    (node) => node.id !== parentNodeId
  );

  const handleSubmit = () => {
    if (mode === 'new') {
      onAddNew(selectedType);
    } else if (selectedExistingId) {
      onConnectExisting(selectedExistingId);
    }
    onClose();
  };

  const getBranchLabel = () => {
    switch (branch) {
      case 'true':
        return 'True Branch';
      case 'false':
        return 'False Branch';
      case 'next':
        return 'Next Node';
    }
  };

  const getBranchColor = () => {
    switch (branch) {
      case 'true':
        return 'success.main';
      case 'false':
        return 'error.main';
      case 'next':
        return 'secondary.main';
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="h6">Add Node to</Typography>
          <Typography
            variant="h6"
            sx={{ color: getBranchColor(), fontWeight: 'bold' }}
          >
            {getBranchLabel()}
          </Typography>
        </Stack>
      </DialogTitle>

      <DialogContent>
        {/* Mode Selection */}
        <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
          <Button
            variant={mode === 'new' ? 'contained' : 'outlined'}
            onClick={() => setMode('new')}
            fullWidth
          >
            Create New Node
          </Button>
          <Button
            variant={mode === 'existing' ? 'contained' : 'outlined'}
            onClick={() => setMode('existing')}
            fullWidth
            disabled={availableNodes.length === 0}
          >
            Connect to Existing
          </Button>
        </Stack>

        <Divider sx={{ mb: 2 }} />

        {mode === 'new' ? (
          <Box>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
              Select the type of node to create:
            </Typography>
            <List>
              {nodeTypeOptions.map((option) => {
                const Icon = option.icon;
                return (
                  <ListItemButton
                    key={option.type}
                    selected={selectedType === option.type}
                    onClick={() => setSelectedType(option.type)}
                    sx={{
                      borderRadius: 1,
                      mb: 1,
                      border: 1,
                      borderColor: selectedType === option.type ? 'primary.main' : 'divider',
                    }}
                  >
                    <ListItemIcon>
                      <Icon color={selectedType === option.type ? 'primary' : 'inherit'} />
                    </ListItemIcon>
                    <ListItemText
                      primary={option.label}
                      secondary={option.description}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        ) : (
          <Box>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
              Connect to an existing node (convergent flow):
            </Typography>
            {availableNodes.length === 0 ? (
              <Typography color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                No available nodes to connect to.
              </Typography>
            ) : (
              <List>
                {availableNodes.map((node) => {
                  const typeConfig = nodeTypeOptions.find((o) => o.type === node.type);
                  const Icon = typeConfig?.icon || TransformIcon;
                  return (
                    <ListItemButton
                      key={node.id}
                      selected={selectedExistingId === node.id}
                      onClick={() => setSelectedExistingId(node.id)}
                      sx={{
                        borderRadius: 1,
                        mb: 1,
                        border: 1,
                        borderColor: selectedExistingId === node.id ? 'primary.main' : 'divider',
                      }}
                    >
                      <ListItemIcon>
                        <Icon color={selectedExistingId === node.id ? 'primary' : 'inherit'} />
                      </ListItemIcon>
                      <ListItemText
                        primary={`${typeConfig?.label || node.type} (${node.id.slice(0, 8)}...)`}
                        secondary={
                          node.type === 'condition' && node.conditionGroup
                            ? `${node.conditionGroup.items.length} conditions`
                            : node.type === 'error' && node.errorConfig
                            ? node.errorConfig.errorCode
                            : node.mapper
                            ? `${node.mapper.mappings.length} mappings`
                            : 'Not configured'
                        }
                      />
                      <LinkIcon color="action" />
                    </ListItemButton>
                  );
                })}
              </List>
            )}
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={mode === 'existing' && !selectedExistingId}
        >
          {mode === 'new' ? 'Create Node' : 'Connect'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default AddNodeDialog;
