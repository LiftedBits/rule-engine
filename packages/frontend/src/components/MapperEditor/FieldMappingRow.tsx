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
  Add as AddIcon,
  Remove as RemoveIcon,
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
 * Modifier-first design: select modifier to determine number of source fields
 */
export function FieldMappingRow({
  mapping,
  inputFields,
  outputFields,
  availableModifiers,
  onChange,
  onDelete,
}: FieldMappingRowProps) {
  const flatInputFields = useMemo(() => flattenFields(inputFields), [inputFields]);
  const flatOutputFields = useMemo(() => flattenFields(outputFields), [outputFields]);

  // Get the selected modifier info
  const selectedModifier = useMemo(
    () => availableModifiers.find((m) => m.id === mapping.modifierFunctionId),
    [availableModifiers, mapping.modifierFunctionId]
  );

  // Determine required source count
  const requiredSourceCount = useMemo(() => {
    if (selectedModifier) {
      return selectedModifier.sourceCount ?? 1;
    }
    return 1; // Default: direct mapping needs 1 source
  }, [selectedModifier]);

  // Get output type (after modifier if applied)
  const outputType = useMemo(() => {
    if (selectedModifier) {
      return selectedModifier.outputType;
    }
    // Use first source field type if no modifier
    const firstSource = mapping.sourceFieldPaths[0];
    if (firstSource) {
      const field = flatInputFields.find((f) => f.path === firstSource);
      return field?.type || 'unknown';
    }
    return 'unknown';
  }, [selectedModifier, mapping.sourceFieldPaths, flatInputFields]);

  const handleModifierChange = useCallback(
    (event: { target: { value: string } }) => {
      const modifierId = event.target.value || undefined;
      const modifier = availableModifiers.find((m) => m.id === modifierId);
      const newSourceCount = modifier?.sourceCount ?? 1;

      // Adjust sourceFieldPaths array to match new source count
      const currentPaths = mapping.sourceFieldPaths;
      let newPaths: string[];

      if (newSourceCount > currentPaths.length) {
        // Add empty slots
        newPaths = [...currentPaths, ...Array(newSourceCount - currentPaths.length).fill('')];
      } else {
        // Trim excess
        newPaths = currentPaths.slice(0, newSourceCount);
      }

      onChange({
        ...mapping,
        sourceFieldPaths: newPaths,
        modifierFunctionId: modifierId,
        modifierParams: modifierId ? {} : undefined,
      });
    },
    [mapping, onChange, availableModifiers]
  );

  const handleSourceChange = useCallback(
    (index: number, value: string) => {
      const newPaths = [...mapping.sourceFieldPaths];
      newPaths[index] = value;
      onChange({
        ...mapping,
        sourceFieldPaths: newPaths,
      });
    },
    [mapping, onChange]
  );

  const handleAddSource = useCallback(() => {
    onChange({
      ...mapping,
      sourceFieldPaths: [...mapping.sourceFieldPaths, ''],
    });
  }, [mapping, onChange]);

  const handleRemoveSource = useCallback(
    (index: number) => {
      if (mapping.sourceFieldPaths.length <= 1) return;
      const newPaths = mapping.sourceFieldPaths.filter((_, i) => i !== index);
      onChange({
        ...mapping,
        sourceFieldPaths: newPaths,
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

  // Check if we can add more sources (only for modifiers that support variable inputs)
  const canAddSource = selectedModifier && (selectedModifier.sourceCount ?? 1) >= 2;
  const canRemoveSource = mapping.sourceFieldPaths.length > requiredSourceCount;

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
      <Stack spacing={2}>
        {/* Row 1: Modifier Selection (Primary) */}
        <Stack direction="row" spacing={2} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Transformation</InputLabel>
            <Select
              value={mapping.modifierFunctionId || ''}
              label="Transformation"
              onChange={handleModifierChange}
            >
              <MenuItem value="">
                <em>Direct Mapping (no transform)</em>
              </MenuItem>
              {availableModifiers.map((modifier) => (
                <MenuItem key={modifier.id} value={modifier.id}>
                  <Box>
                    <Typography variant="body2">{modifier.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {modifier.sourceCount && modifier.sourceCount > 1
                        ? `${modifier.sourceCount} inputs → `
                        : ''}
                      {modifier.inputType} → {modifier.outputType}
                    </Typography>
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {selectedModifier && (
            <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
              {selectedModifier.description}
            </Typography>
          )}

          <IconButton
            size="small"
            onClick={onDelete}
            color="error"
            aria-label="delete mapping"
          >
            <DeleteIcon />
          </IconButton>
        </Stack>

        {/* Row 2: Source Fields → Target Field */}
        <Stack direction="row" spacing={2} alignItems="flex-start">
          {/* Source Fields Section */}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
              Source Field{requiredSourceCount > 1 ? 's' : ''} ({mapping.sourceFieldPaths.length})
            </Typography>
            <Stack spacing={1}>
              {mapping.sourceFieldPaths.map((sourcePath, index) => {
                const sourceField = flatInputFields.find((f) => f.path === sourcePath);
                return (
                  <Stack key={index} direction="row" spacing={1} alignItems="center">
                    <FormControl size="small" sx={{ minWidth: 180, flex: 1 }}>
                      <InputLabel>Source {requiredSourceCount > 1 ? index + 1 : ''}</InputLabel>
                      <Select
                        value={sourcePath}
                        label={`Source ${requiredSourceCount > 1 ? index + 1 : ''}`}
                        onChange={(e) => handleSourceChange(index, e.target.value)}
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

                    {sourceField && (
                      <Chip
                        label={sourceField.type}
                        size="small"
                        color={getTypeColor(sourceField.type)}
                        variant="outlined"
                      />
                    )}

                    {canRemoveSource && (
                      <IconButton
                        size="small"
                        onClick={() => handleRemoveSource(index)}
                        aria-label="remove source"
                      >
                        <RemoveIcon fontSize="small" />
                      </IconButton>
                    )}
                  </Stack>
                );
              })}

              {canAddSource && (
                <IconButton
                  size="small"
                  onClick={handleAddSource}
                  color="primary"
                  aria-label="add source"
                  sx={{ alignSelf: 'flex-start' }}
                >
                  <AddIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          </Box>

          {/* Arrow */}
          <Box sx={{ display: 'flex', alignItems: 'center', pt: 3 }}>
            <ArrowForwardIcon color="action" />
            {selectedModifier && (
              <Chip
                label={outputType}
                size="small"
                color={getTypeColor(outputType)}
                variant="filled"
                sx={{ ml: 1 }}
              />
            )}
          </Box>

          {/* Target Field Section */}
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
              Target Field
            </Typography>
            <FormControl size="small" fullWidth>
              <InputLabel>Target</InputLabel>
              <Select
                value={mapping.targetFieldPath}
                label="Target"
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
          </Box>
        </Stack>
      </Stack>
    </Paper>
  );
}

export default FieldMappingRow;
