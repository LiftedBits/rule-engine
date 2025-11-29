import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Stack,
  Typography,
  Paper,
  Divider,
  Alert,
} from '@mui/material';
import { Add as AddIcon } from '@mui/icons-material';
import type { Schema, Mapper, FieldMapping, FieldDefinition } from '@rule-engine/shared';
import type { ModifierFunctionInfo } from '../../store/modifiersSlice';
import { FieldMappingRow } from './FieldMappingRow';
import { ModifierSelector } from './ModifierSelector';
import { SchemaFlowVisualization } from './SchemaFlowVisualization';

interface MapperEditorProps {
  mapper: Mapper;
  inputSchema: Schema;
  outputSchema: Schema;
  availableModifiers: ModifierFunctionInfo[];
  pathFromRoot?: string[];
  onChange: (mapper: Mapper) => void;
}

/**
 * Mapper Editor Component
 * Allows configuring field mappings between input and output schemas
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.7
 */
export function MapperEditor({
  mapper,
  inputSchema,
  outputSchema,
  availableModifiers,
  pathFromRoot = [],
  onChange,
}: MapperEditorProps) {
  // Track which mapping is being configured for modifier params
  const [selectedMappingIndex, setSelectedMappingIndex] = useState<number | null>(null);

  // Get the selected mapping for modifier configuration
  const selectedMapping = useMemo(
    () => (selectedMappingIndex !== null ? mapper.mappings[selectedMappingIndex] : null),
    [mapper.mappings, selectedMappingIndex]
  );

  // Get the modifier for the selected mapping
  const selectedModifier = useMemo(
    () =>
      selectedMapping?.modifierFunctionId
        ? availableModifiers.find((m) => m.id === selectedMapping.modifierFunctionId)
        : null,
    [availableModifiers, selectedMapping]
  );


  // Compute the flowing schema after applying modifiers
  const flowingSchema = useMemo((): FieldDefinition[] => {
    // Deep clone input schema fields to avoid mutating read-only state
    const result: FieldDefinition[] = JSON.parse(JSON.stringify(inputSchema.fields));

    // Apply modifier output types to affected fields
    for (const mapping of mapper.mappings) {
      if (mapping.modifierFunctionId) {
        const modifier = availableModifiers.find((m) => m.id === mapping.modifierFunctionId);
        if (modifier) {
          // Find and update the field type in the flowing schema
          updateFieldType(result, mapping.sourceFieldPath, modifier.outputType);
        }
      }
    }

    return result;
  }, [inputSchema.fields, mapper.mappings, availableModifiers]);

  const handleAddMapping = useCallback(() => {
    const newMapping: FieldMapping = {
      sourceFieldPath: '',
      targetFieldPath: '',
    };
    onChange({
      ...mapper,
      mappings: [...mapper.mappings, newMapping],
    });
  }, [mapper, onChange]);

  const handleMappingChange = useCallback(
    (index: number, updatedMapping: FieldMapping) => {
      const newMappings = [...mapper.mappings];
      newMappings[index] = updatedMapping;
      onChange({
        ...mapper,
        mappings: newMappings,
      });
    },
    [mapper, onChange]
  );

  const handleDeleteMapping = useCallback(
    (index: number) => {
      const newMappings = mapper.mappings.filter((_, i) => i !== index);
      onChange({
        ...mapper,
        mappings: newMappings,
      });
      if (selectedMappingIndex === index) {
        setSelectedMappingIndex(null);
      } else if (selectedMappingIndex !== null && selectedMappingIndex > index) {
        setSelectedMappingIndex(selectedMappingIndex - 1);
      }
    },
    [mapper, onChange, selectedMappingIndex]
  );

  const handleModifierSelect = useCallback(
    (index: number, modifierId: string | undefined) => {
      const newMappings = [...mapper.mappings];
      newMappings[index] = {
        ...newMappings[index],
        modifierFunctionId: modifierId,
        modifierParams: modifierId ? {} : undefined,
      };
      onChange({
        ...mapper,
        mappings: newMappings,
      });

      // Open modifier params panel if a modifier is selected
      if (modifierId) {
        setSelectedMappingIndex(index);
      } else {
        setSelectedMappingIndex(null);
      }
    },
    [mapper, onChange]
  );

  const handleModifierParamsChange = useCallback(
    (params: Record<string, unknown>) => {
      if (selectedMappingIndex === null) return;

      const newMappings = [...mapper.mappings];
      newMappings[selectedMappingIndex] = {
        ...newMappings[selectedMappingIndex],
        modifierParams: params,
      };
      onChange({
        ...mapper,
        mappings: newMappings,
      });
    },
    [mapper, onChange, selectedMappingIndex]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">Field Mappings</Typography>
        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={handleAddMapping}
          size="small"
        >
          Add Mapping
        </Button>
      </Box>

      {/* Path from root indicator */}
      {pathFromRoot.length > 0 && (
        <Alert severity="info" sx={{ py: 0.5 }}>
          <Typography variant="caption">
            Path from root: {pathFromRoot.join(' → ')}
          </Typography>
        </Alert>
      )}

      {/* Schema Flow Visualization */}
      <SchemaFlowVisualization
        inputSchema={inputSchema}
        outputSchema={outputSchema}
        flowingSchema={flowingSchema}
        mappings={mapper.mappings}
        availableModifiers={availableModifiers}
      />

      <Divider />

      {/* Mappings List */}
      <Stack spacing={2}>
        {mapper.mappings.length === 0 ? (
          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: 'center',
              border: 1,
              borderColor: 'divider',
              borderStyle: 'dashed',
            }}
          >
            <Typography color="text.secondary">
              No field mappings configured. Click "Add Mapping" to create one.
            </Typography>
          </Paper>
        ) : (
          mapper.mappings.map((mapping, index) => (
            <Box
              key={index}
              onClick={() => setSelectedMappingIndex(index)}
              sx={{
                cursor: 'pointer',
                borderRadius: 1,
                outline: selectedMappingIndex === index ? 2 : 0,
                outlineColor: 'primary.main',
                outlineOffset: 2,
              }}
            >
              <FieldMappingRow
                mapping={mapping}
                inputFields={inputSchema.fields}
                outputFields={outputSchema.fields}
                availableModifiers={availableModifiers}
                onChange={(updated) => handleMappingChange(index, updated)}
                onDelete={() => handleDeleteMapping(index)}
                onModifierSelect={(modifierId) => handleModifierSelect(index, modifierId)}
              />
            </Box>
          ))
        )}
      </Stack>

      {/* Modifier Parameters Panel */}
      {selectedMapping && selectedModifier && (
        <>
          <Divider />
          <ModifierSelector
            modifier={selectedModifier}
            params={selectedMapping.modifierParams || {}}
            onChange={handleModifierParamsChange}
          />
        </>
      )}
    </Box>
  );
}

/**
 * Helper to update field type in a nested field structure
 */
function updateFieldType(
  fields: FieldDefinition[],
  path: string,
  newType: FieldDefinition['type']
): void {
  const parts = path.split('.');
  let current = fields;

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    // Handle array notation
    const fieldName = part.replace(/\[\*\]$/, '');
    const field = current.find((f) => f.name === fieldName);

    if (!field) return;

    if (i === parts.length - 1) {
      // Update the type of the target field
      field.type = newType;
    } else {
      // Navigate deeper
      if (field.type === 'object' && field.children) {
        current = field.children;
      } else if (field.type === 'array' && field.items?.children) {
        current = field.items.children;
      } else {
        return;
      }
    }
  }
}

export default MapperEditor;
