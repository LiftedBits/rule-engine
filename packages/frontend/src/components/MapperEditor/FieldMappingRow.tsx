import { useCallback, useMemo } from 'react';
import {
  Box,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  IconButton,
  Stack,
  Paper,
  Typography,
  Chip,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  ArrowForward as ArrowForwardIcon,
} from '@mui/icons-material';
import type { FieldDefinition, FieldMapping } from '@rule-engine/shared';
import type { ModifierFunctionInfo } from '../../store/modifiersSlice';

interface FieldMappingRowProps {
  mapping: FieldMapping;
  inputFields: FieldDefinition[];
  outputFields: FieldDefinition[];
  availableModifiers: ModifierFunctionInfo[];
  onChange: (mapping: FieldMapping) => void;
  onDelete: () => void;
  onModifierSelect: (modifierId: string | undefined) => void;
}

/**
 * Flattens nested field definitions into dot-notation paths
 */
function flattenFields(
  fields: FieldDefinition[],
  prefix: string = ''
): { path: string; type: string; field: FieldDefinition }[] {
  const result: { path: string; type: string; field: FieldDefinition }[] = [];

  for (const field of fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    result.push({ path, type: field.type, field });

    if (field.type === 'object' && field.children) {
      result.push(...flattenFields(field.children, path));
    }

    if (field.type === 'array' && field.items) {
      const itemPath = `${path}[*]`;
      result.push({ path: itemPath, type: field.items.type, field: field.items });

      if (field.items.type === 'object' && field.items.children) {
        result.push(...flattenFields(field.items.children, itemPath));
      }
    }
  }

  return result;
}


/**
 * Get the type color for visual distinction
 */
function getTypeColor(type: string): 'primary' | 'secondary' | 'success' | 'warning' | 'info' {
  switch (type) {
    case 'string':
      return 'primary';
    case 'number':
      return 'success';
    case 'boolean':
      return 'warning';
    case 'object':
      return 'secondary';
    case 'array':
      return 'info';
    default:
      return 'primary';
  }
}

/**
 * Field Mapping Row Component
 * Displays a single field mapping with source field, optional modifier, and target field
 * Requirements: 3.1, 3.2
 */
export function FieldMappingRow({
  mapping,
  inputFields,
  outputFields,
  availableModifiers,
  onChange,
  onDelete,
  onModifierSelect,
}: FieldMappingRowProps) {
  const flatInputFields = useMemo(() => flattenFields(inputFields), [inputFields]);
  const flatOutputFields = useMemo(() => flattenFields(outputFields), [outputFields]);

  // Get the selected modifier info
  const selectedModifier = useMemo(
    () => availableModifiers.find((m) => m.id === mapping.modifierFunctionId),
    [availableModifiers, mapping.modifierFunctionId]
  );

  // Get source field type
  const sourceFieldType = useMemo(() => {
    const field = flatInputFields.find((f) => f.path === mapping.sourceFieldPath);
    return field?.type || 'unknown';
  }, [flatInputFields, mapping.sourceFieldPath]);

  // Get output type (after modifier if applied)
  const outputType = useMemo(() => {
    if (selectedModifier) {
      return selectedModifier.outputType;
    }
    return sourceFieldType;
  }, [selectedModifier, sourceFieldType]);

  const handleSourceChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...mapping,
        sourceFieldPath: event.target.value,
      });
    },
    [mapping, onChange]
  );

  const handleTargetChange = useCallback(
    (event: { target: { value: string } }) => {
      onChange({
        ...mapping,
        targetFieldPath: event.target.value,
      });
    },
    [mapping, onChange]
  );

  const handleModifierChange = useCallback(
    (event: { target: { value: string } }) => {
      const modifierId = event.target.value || undefined;
      onModifierSelect(modifierId);
    },
    [onModifierSelect]
  );

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
        {/* Source Field Selector */}
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Source Field</InputLabel>
          <Select
            value={mapping.sourceFieldPath}
            label="Source Field"
            onChange={handleSourceChange}
          >
            {flatInputFields.map((field) => (
              <MenuItem key={field.path} value={field.path}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <Typography variant="body2">{field.path}</Typography>
                  <Chip
                    label={field.type}
                    size="small"
                    color={getTypeColor(field.type)}
                    sx={{ ml: 1, height: 20 }}
                  />
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Source Type Display */}
        {mapping.sourceFieldPath && (
          <Chip
            label={sourceFieldType}
            size="small"
            color={getTypeColor(sourceFieldType)}
            variant="outlined"
          />
        )}

        {/* Modifier Selector */}
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Modifier (Optional)</InputLabel>
          <Select
            value={mapping.modifierFunctionId || ''}
            label="Modifier (Optional)"
            onChange={handleModifierChange}
          >
            <MenuItem value="">
              <em>None</em>
            </MenuItem>
            {availableModifiers.map((modifier) => (
              <MenuItem key={modifier.id} value={modifier.id}>
                <Box>
                  <Typography variant="body2">{modifier.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {modifier.inputType} → {modifier.outputType}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Arrow indicator */}
        <ArrowForwardIcon color="action" />

        {/* Output Type Display (after modifier) */}
        {mapping.sourceFieldPath && (
          <Chip
            label={outputType}
            size="small"
            color={getTypeColor(outputType)}
            variant={selectedModifier ? 'filled' : 'outlined'}
          />
        )}

        {/* Target Field Selector */}
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel>Target Field</InputLabel>
          <Select
            value={mapping.targetFieldPath}
            label="Target Field"
            onChange={handleTargetChange}
          >
            {flatOutputFields.map((field) => (
              <MenuItem key={field.path} value={field.path}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                  <Typography variant="body2">{field.path}</Typography>
                  <Chip
                    label={field.type}
                    size="small"
                    color={getTypeColor(field.type)}
                    sx={{ ml: 1, height: 20 }}
                  />
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Delete Button */}
        <IconButton
          size="small"
          onClick={onDelete}
          color="error"
          aria-label="delete mapping"
          sx={{ ml: 'auto' }}
        >
          <DeleteIcon />
        </IconButton>
      </Stack>

      {/* Modifier Description */}
      {selectedModifier && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mt: 1, ml: 1 }}
        >
          {selectedModifier.description}
        </Typography>
      )}
    </Paper>
  );
}

export default FieldMappingRow;
