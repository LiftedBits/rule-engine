import { useCallback, useMemo } from 'react';
import {
  Box,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  IconButton,
  Stack,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Delete as DeleteIcon } from '@mui/icons-material';
import type {
  Condition,
  ComparisonOperator,
  ComparisonValue,
  FieldDefinition,
} from '@rule-engine/shared';

/**
 * Operator definitions with labels and whether they require a comparison value
 */
const OPERATORS: {
  value: ComparisonOperator;
  label: string;
  requiresValue: boolean;
}[] = [
  { value: 'equals', label: 'Equals', requiresValue: true },
  { value: 'notEquals', label: 'Not Equals', requiresValue: true },
  { value: 'greaterThan', label: 'Greater Than', requiresValue: true },
  { value: 'lessThan', label: 'Less Than', requiresValue: true },
  { value: 'contains', label: 'Contains', requiresValue: true },
  { value: 'startsWith', label: 'Starts With', requiresValue: true },
  { value: 'endsWith', label: 'Ends With', requiresValue: true },
  { value: 'isNull', label: 'Is Null', requiresValue: false },
  { value: 'isArray', label: 'Is Array', requiresValue: false },
  { value: 'isNumber', label: 'Is Number', requiresValue: false },
  { value: 'regexMatch', label: 'Regex Match', requiresValue: true },
];

interface SingleConditionEditorProps {
  condition: Condition;
  availableFields: FieldDefinition[];
  onChange: (condition: Condition) => void;
  onDelete: () => void;
}

/**
 * Flattens nested field definitions into dot-notation paths
 */
function flattenFields(
  fields: FieldDefinition[],
  prefix: string = ''
): { path: string; type: string }[] {
  const result: { path: string; type: string }[] = [];

  for (const field of fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    result.push({ path, type: field.type });

    if (field.type === 'object' && field.children) {
      result.push(...flattenFields(field.children, path));
    }

    if (field.type === 'array' && field.items) {
      // Add array access pattern
      const itemPath = `${path}[*]`;
      result.push({ path: itemPath, type: field.items.type });

      if (field.items.type === 'object' && field.items.children) {
        result.push(...flattenFields(field.items.children, itemPath));
      }
    }
  }

  return result;
}

/**
 * Single Condition Editor Component
 * Allows editing a single condition with field selector, operator, and comparison value
 * Requirements: 2.1, 2.2, 2.3
 */
export function SingleConditionEditor({
  condition,
  availableFields,
  onChange,
  onDelete,
}: SingleConditionEditorProps) {
  // Flatten fields for dropdown
  const flatFields = useMemo(
    () => flattenFields(availableFields),
    [availableFields]
  );

  // Get current operator config
  const operatorConfig = useMemo(
    () => OPERATORS.find((op) => op.value === condition.operator),
    [condition.operator]
  );

  const handleFieldChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...condition,
        sourceFieldPath: event.target.value,
      });
    },
    [condition, onChange]
  );

  const handleOperatorChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...condition,
        operator: event.target.value as ComparisonOperator,
      });
    },
    [condition, onChange]
  );

  const handleValueTypeChange = useCallback(
    (
      _event: React.MouseEvent<HTMLElement>,
      newType: 'constant' | 'fieldReference' | null
    ) => {
      if (newType !== null) {
        const newComparisonValue: ComparisonValue = {
          type: newType,
          value: newType === 'constant' ? condition.comparisonValue.value : undefined,
          fieldPath: newType === 'fieldReference' ? '' : undefined,
        };
        onChange({
          ...condition,
          comparisonValue: newComparisonValue,
        });
      }
    },
    [condition, onChange]
  );

  const handleConstantValueChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      // Try to parse as number or boolean, otherwise keep as string
      let value: unknown = event.target.value;
      if (event.target.value === 'true') value = true;
      else if (event.target.value === 'false') value = false;
      else if (!isNaN(Number(event.target.value)) && event.target.value.trim() !== '') {
        value = Number(event.target.value);
      }

      onChange({
        ...condition,
        comparisonValue: {
          ...condition.comparisonValue,
          value,
        },
      });
    },
    [condition, onChange]
  );

  const handleFieldReferenceChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...condition,
        comparisonValue: {
          ...condition.comparisonValue,
          fieldPath: event.target.value,
        },
      });
    },
    [condition, onChange]
  );

  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="flex-start" flexWrap="wrap">
        {/* Source Field Selector */}
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Field</InputLabel>
          <Select
            value={condition.sourceFieldPath}
            label="Field"
            onChange={handleFieldChange}
          >
            {flatFields.map((field) => (
              <MenuItem key={field.path} value={field.path}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span>{field.path}</span>
                  <Typography
                    variant="caption"
                    sx={{ ml: 1, color: 'text.secondary' }}
                  >
                    {field.type}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Operator Selector */}
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Operator</InputLabel>
          <Select
            value={condition.operator}
            label="Operator"
            onChange={handleOperatorChange}
          >
            {OPERATORS.map((op) => (
              <MenuItem key={op.value} value={op.value}>
                {op.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Comparison Value (only if operator requires it) */}
        {operatorConfig?.requiresValue && (
          <>
            {/* Value Type Toggle */}
            <ToggleButtonGroup
              value={condition.comparisonValue.type}
              exclusive
              onChange={handleValueTypeChange}
              size="small"
              aria-label="comparison value type"
            >
              <ToggleButton value="constant" aria-label="constant value">
                Constant
              </ToggleButton>
              <ToggleButton value="fieldReference" aria-label="field reference">
                Field
              </ToggleButton>
            </ToggleButtonGroup>

            {/* Value Input */}
            {condition.comparisonValue.type === 'constant' ? (
              <TextField
                size="small"
                label="Value"
                value={
                  condition.comparisonValue.value !== undefined
                    ? String(condition.comparisonValue.value)
                    : ''
                }
                onChange={handleConstantValueChange}
                sx={{ minWidth: 120 }}
              />
            ) : (
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Compare Field</InputLabel>
                <Select
                  value={condition.comparisonValue.fieldPath || ''}
                  label="Compare Field"
                  onChange={handleFieldReferenceChange}
                >
                  {flatFields.map((field) => (
                    <MenuItem key={field.path} value={field.path}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                        <span>{field.path}</span>
                        <Typography
                          variant="caption"
                          sx={{ ml: 1, color: 'text.secondary' }}
                        >
                          {field.type}
                        </Typography>
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </>
        )}

        {/* Delete Button */}
        <IconButton
          size="small"
          onClick={onDelete}
          color="error"
          aria-label="delete condition"
          sx={{ ml: 'auto' }}
        >
          <DeleteIcon />
        </IconButton>
      </Stack>
    </Paper>
  );
}

export default SingleConditionEditor;
