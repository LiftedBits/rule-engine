import { useMemo } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Stack,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  CallSplit as ConditionIcon,
  Transform as TransformIcon,
  Error as ErrorIcon,
  CheckCircle as TerminalIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import type { TreeNode, NodeType } from '@rule-engine/shared';

export interface TreeNodeBlockProps {
  node: TreeNode;
  isSelected: boolean;
  isRoot: boolean;
  onClick: () => void;
  onAddChild?: (branch: 'true' | 'false' | 'next') => void;
}

/**
 * Configuration for each node type's visual appearance
 */
const nodeTypeConfig: Record<NodeType, {
  icon: React.ElementType;
  color: string;
  bgColor: string;
  label: string;
}> = {
  condition: {
    icon: ConditionIcon,
    color: 'primary.main',
    bgColor: 'primary.light',
    label: 'Condition',
  },
  transformation: {
    icon: TransformIcon,
    color: 'secondary.main',
    bgColor: 'secondary.light',
    label: 'Transform',
  },
  error: {
    icon: ErrorIcon,
    color: 'error.main',
    bgColor: 'error.light',
    label: 'Error',
  },
  terminal: {
    icon: TerminalIcon,
    color: 'success.main',
    bgColor: 'success.light',
    label: 'Terminal',
  },
};

/**
 * TreeNodeBlock Component
 * Renders a single node in the decision tree as a visual block
 * Requirements: 4.1
 */
export function TreeNodeBlock({
  node,
  isSelected,
  isRoot,
  onClick,
  onAddChild,
}: TreeNodeBlockProps) {
  const config = nodeTypeConfig[node.type];
  const Icon = config.icon;

  // Determine if node can have children added
  const canAddTrueChild = node.type === 'condition' && !node.trueChildId;
  const canAddFalseChild = node.type === 'condition' && !node.falseChildId;
  const canAddNextChild = node.type === 'transformation' && !node.nextNodeId;

  // Get node summary text
  const summaryText = useMemo(() => {
    if (node.type === 'condition' && node.conditionGroup) {
      const count = node.conditionGroup.items.length;
      return `${count} condition${count !== 1 ? 's' : ''} (${node.conditionGroup.operator})`;
    }
    if (node.type === 'error' && node.errorConfig) {
      return `${node.errorConfig.errorCode}: ${node.errorConfig.errorMessage}`;
    }
    if ((node.type === 'transformation' || node.type === 'terminal') && node.mapper) {
      const count = node.mapper.mappings.length;
      return `${count} mapping${count !== 1 ? 's' : ''}`;
    }
    return 'Not configured';
  }, [node]);

  return (
    <Paper
      elevation={isSelected ? 8 : 2}
      onClick={onClick}
      sx={{
        width: 180,
        minHeight: 100,
        cursor: 'pointer',
        border: 2,
        borderColor: isSelected ? config.color : 'transparent',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          elevation: 4,
          borderColor: config.color,
          transform: 'scale(1.02)',
        },
        position: 'relative',
        overflow: 'visible',
      }}
    >
      {/* Root indicator */}
      {isRoot && (
        <Chip
          label="ROOT"
          size="small"
          color="primary"
          sx={{
            position: 'absolute',
            top: -12,
            left: '50%',
            transform: 'translateX(-50%)',
            fontSize: '0.65rem',
            height: 20,
          }}
        />
      )}

      {/* Node Header */}
      <Box
        sx={{
          bgcolor: config.bgColor,
          px: 1.5,
          py: 0.75,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Icon sx={{ fontSize: 18, color: config.color }} />
        <Typography
          variant="caption"
          fontWeight="bold"
          sx={{ color: config.color }}
        >
          {config.label}
        </Typography>
      </Box>

      {/* Node Content */}
      <Box sx={{ p: 1.5 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          ID: {node.id.slice(0, 8)}...
        </Typography>
        <Typography
          variant="body2"
          sx={{
            mt: 0.5,
            fontSize: '0.75rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {summaryText}
        </Typography>
      </Box>

      {/* Add Child Buttons */}
      {onAddChild && (canAddTrueChild || canAddFalseChild || canAddNextChild) && (
        <Stack
          direction="row"
          spacing={0.5}
          justifyContent="center"
          sx={{
            position: 'absolute',
            bottom: -16,
            left: 0,
            right: 0,
          }}
        >
          {canAddTrueChild && (
            <Tooltip title="Add True Branch">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddChild('true');
                }}
                sx={{
                  bgcolor: 'success.light',
                  width: 24,
                  height: 24,
                  '&:hover': { bgcolor: 'success.main' },
                }}
              >
                <AddIcon sx={{ fontSize: 14, color: 'success.contrastText' }} />
              </IconButton>
            </Tooltip>
          )}
          {canAddFalseChild && (
            <Tooltip title="Add False Branch">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddChild('false');
                }}
                sx={{
                  bgcolor: 'error.light',
                  width: 24,
                  height: 24,
                  '&:hover': { bgcolor: 'error.main' },
                }}
              >
                <AddIcon sx={{ fontSize: 14, color: 'error.contrastText' }} />
              </IconButton>
            </Tooltip>
          )}
          {canAddNextChild && (
            <Tooltip title="Add Next Node">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddChild('next');
                }}
                sx={{
                  bgcolor: 'secondary.light',
                  width: 24,
                  height: 24,
                  '&:hover': { bgcolor: 'secondary.main' },
                }}
              >
                <AddIcon sx={{ fontSize: 14, color: 'secondary.contrastText' }} />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      )}
    </Paper>
  );
}

export default TreeNodeBlock;
