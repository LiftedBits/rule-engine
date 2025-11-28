import { useCallback, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Typography,
  Paper,
  Stack,
  Collapse,
  Tooltip,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  FolderOpen as GroupIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import type {
  Condition,
  ConditionGroup,
  LogicalOperator,
  FieldDefinition,
} from '@rule-engine/shared';
import { isCondition } from '@rule-engine/shared';
import { SingleConditionEditor } from './SingleConditionEditor';

interface ConditionGroupBuilderProps {
  conditionGroup: ConditionGroup;
  availableFields: FieldDefinition[];
  onChange: (conditionGroup: ConditionGroup) => void;
  onDelete?: () => void;
  depth?: number;
}

/**
 * Generates a unique ID for conditions and groups
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Creates a new empty condition
 */
function createEmptyCondition(): Condition {
  return {
    id: generateId(),
    sourceFieldPath: '',
    operator: 'equals',
    comparisonValue: {
      type: 'constant',
      value: '',
    },
  };
}

/**
 * Creates a new empty condition group
 */
function createEmptyConditionGroup(): ConditionGroup {
  return {
    id: generateId(),
    operator: 'AND',
    items: [createEmptyCondition()],
  };
}

/**
 * Condition Group Builder Component
 * Allows building complex condition groups with AND/OR logic and nesting
 * Requirements: 2.4
 */
export function ConditionGroupBuilder({
  conditionGroup,
  availableFields,
  onChange,
  onDelete,
  depth = 0,
}: ConditionGroupBuilderProps) {
  const [showExpression, setShowExpression] = useState(depth === 0);

  const handleOperatorChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...conditionGroup,
        operator: event.target.value as LogicalOperator,
      });
    },
    [conditionGroup, onChange]
  );

  const handleItemChange = useCallback(
    (index: number, item: Condition | ConditionGroup) => {
      const newItems = [...conditionGroup.items];
      newItems[index] = item;
      onChange({
        ...conditionGroup,
        items: newItems,
      });
    },
    [conditionGroup, onChange]
  );

  const handleItemDelete = useCallback(
    (index: number) => {
      const newItems = conditionGroup.items.filter((_, i) => i !== index);
      onChange({
        ...conditionGroup,
        items: newItems,
      });
    },
    [conditionGroup, onChange]
  );

  const handleAddCondition = useCallback(() => {
    onChange({
      ...conditionGroup,
      items: [...conditionGroup.items, createEmptyCondition()],
    });
  }, [conditionGroup, onChange]);

  const handleAddGroup = useCallback(() => {
    onChange({
      ...conditionGroup,
      items: [...conditionGroup.items, createEmptyConditionGroup()],
    });
  }, [conditionGroup, onChange]);

  // Determine border color based on depth for visual distinction
  const borderColors = ['primary.main', 'secondary.main', 'warning.main', 'info.main'];
  const borderColor = borderColors[depth % borderColors.length];

  return (
    <Paper
      elevation={depth === 0 ? 1 : 0}
      sx={{
        p: 2,
        borderLeft: 3,
        borderColor,
        bgcolor: depth % 2 === 0 ? 'background.paper' : 'action.hover',
      }}
    >
      {/* Group Header */}
      <Stack
        direction="row"
        spacing={2}
        alignItems="center"
        sx={{ mb: 2 }}
      >
        <Typography variant="subtitle2" color="text.secondary">
          {depth === 0 ? 'Condition Group' : `Nested Group (Level ${depth + 1})`}
        </Typography>

        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>Logic</InputLabel>
          <Select
            value={conditionGroup.operator}
            label="Logic"
            onChange={handleOperatorChange}
          >
            <MenuItem value="AND">AND</MenuItem>
            <MenuItem value="OR">OR</MenuItem>
          </Select>
        </FormControl>

        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          {conditionGroup.operator === 'AND'
            ? 'All conditions must be true'
            : 'At least one condition must be true'}
        </Typography>

        {onDelete && (
          <IconButton
            size="small"
            onClick={onDelete}
            color="error"
            aria-label="delete group"
          >
            <DeleteIcon />
          </IconButton>
        )}
      </Stack>

      {/* Conditions and Nested Groups */}
      <Stack spacing={1.5}>
        {conditionGroup.items.map((item, index) => (
          <Box key={item.id}>
            {/* Operator label between items */}
            {index > 0 && (
              <Typography
                variant="caption"
                sx={{
                  display: 'block',
                  textAlign: 'center',
                  py: 0.5,
                  color: 'text.secondary',
                  fontWeight: 'medium',
                }}
              >
                {conditionGroup.operator}
              </Typography>
            )}

            {isCondition(item) ? (
              <SingleConditionEditor
                condition={item}
                availableFields={availableFields}
                onChange={(updated) => handleItemChange(index, updated)}
                onDelete={() => handleItemDelete(index)}
              />
            ) : (
              <ConditionGroupBuilder
                conditionGroup={item}
                availableFields={availableFields}
                onChange={(updated) => handleItemChange(index, updated)}
                onDelete={() => handleItemDelete(index)}
                depth={depth + 1}
              />
            )}
          </Box>
        ))}
      </Stack>

      {/* Add Buttons */}
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={handleAddCondition}
        >
          Add Condition
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<GroupIcon />}
          onClick={handleAddGroup}
        >
          Add Group
        </Button>
      </Stack>

      {/* Expression Preview - only show at root level */}
      {depth === 0 && conditionGroup.items.length > 0 && (
        <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{ cursor: 'pointer' }}
            onClick={() => setShowExpression(!showExpression)}
          >
            <Typography variant="caption" color="text.secondary" fontWeight="medium">
              Expression Preview
            </Typography>
            <IconButton size="small">
              {showExpression ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </IconButton>
          </Stack>
          
          <Collapse in={showExpression}>
            <Box sx={{ mt: 1 }}>
              {/* Simple expression */}
              <Typography variant="caption" color="text.secondary">
                Logical Structure:
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontFamily: 'monospace',
                  bgcolor: 'action.hover',
                  p: 1,
                  borderRadius: 1,
                  mt: 0.5,
                  mb: 1.5,
                }}
              >
                {formatExpression(conditionGroup)}
              </Typography>

              {/* Detailed expression */}
              <Typography variant="caption" color="text.secondary">
                Detailed Expression:
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  fontFamily: 'monospace',
                  bgcolor: 'action.hover',
                  p: 1,
                  borderRadius: 1,
                  mt: 0.5,
                  fontSize: '0.75rem',
                  wordBreak: 'break-word',
                }}
              >
                {formatDetailedExpression(conditionGroup)}
              </Typography>

              {/* Condition Legend */}
              {conditionGroup.items.length > 0 && (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    Condition Legend:
                  </Typography>
                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                    {getConditionLegend(conditionGroup).map((item, index) => (
                      <Tooltip key={index} title={item.detail} placement="left">
                        <Typography
                          variant="caption"
                          sx={{
                            fontFamily: 'monospace',
                            bgcolor: 'action.hover',
                            px: 1,
                            py: 0.25,
                            borderRadius: 0.5,
                            display: 'inline-block',
                            cursor: 'help',
                          }}
                        >
                          {item.label}: {item.summary}
                        </Typography>
                      </Tooltip>
                    ))}
                  </Stack>
                </Box>
              )}
            </Box>
          </Collapse>
        </Box>
      )}
    </Paper>
  );
}

/**
 * Formats a condition group as a human-readable expression
 */
function formatExpression(group: ConditionGroup, prefix: string = 'c'): string {
  if (group.items.length === 0) return '(empty)';

  let conditionCounter = 0;
  const parts = group.items.map((item) => {
    if (isCondition(item)) {
      conditionCounter++;
      return `${prefix}${conditionCounter}`;
    } else {
      return `(${formatExpression(item, `${prefix}${conditionCounter + 1}.`)})`;
    }
  });

  return parts.join(` ${group.operator} `);
}

/**
 * Formats a detailed expression showing actual condition values
 */
function formatDetailedExpression(group: ConditionGroup): string {
  if (group.items.length === 0) return '(empty)';

  const parts = group.items.map((item) => {
    if (isCondition(item)) {
      const field = item.sourceFieldPath || '?';
      const op = item.operator;
      let value = '';
      
      if (!['isNull', 'isArray', 'isNumber'].includes(op)) {
        if (item.comparisonValue.type === 'constant') {
          value = ` ${JSON.stringify(item.comparisonValue.value)}`;
        } else {
          value = ` [${item.comparisonValue.fieldPath || '?'}]`;
        }
      }
      
      return `(${field} ${op}${value})`;
    } else {
      return `(${formatDetailedExpression(item)})`;
    }
  });

  return parts.join(` ${group.operator} `);
}

/**
 * Gets a legend of all conditions in the group
 */
function getConditionLegend(
  group: ConditionGroup,
  prefix: string = 'c'
): { label: string; summary: string; detail: string }[] {
  const legend: { label: string; summary: string; detail: string }[] = [];
  let counter = 0;

  for (const item of group.items) {
    if (isCondition(item)) {
      counter++;
      const label = `${prefix}${counter}`;
      const field = item.sourceFieldPath || '(no field)';
      const op = item.operator;
      
      let valueStr = '';
      if (!['isNull', 'isArray', 'isNumber'].includes(op)) {
        if (item.comparisonValue.type === 'constant') {
          valueStr = JSON.stringify(item.comparisonValue.value);
        } else {
          valueStr = `field: ${item.comparisonValue.fieldPath || '?'}`;
        }
      }
      
      const summary = `${field} ${op}${valueStr ? ` ${valueStr}` : ''}`;
      const detail = `Field: ${field}\nOperator: ${op}${valueStr ? `\nValue: ${valueStr}` : ''}`;
      
      legend.push({ label, summary, detail });
    } else {
      // Recursively get legend for nested groups
      const nestedLegend = getConditionLegend(item, `${prefix}${counter + 1}.`);
      legend.push(...nestedLegend);
    }
  }

  return legend;
}

export default ConditionGroupBuilder;
