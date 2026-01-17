import { useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Stack,
} from '@mui/material';
import {
  ArrowForward as ArrowForwardIcon,
  Transform as TransformIcon,
} from '@mui/icons-material';
import type { Schema, FieldDefinition, FieldMapping } from '@rule-engine/shared';
import type { ModifierFunctionInfo } from '../../store/modifiersSlice';

interface SchemaFlowVisualizationProps {
  inputSchema: Schema;
  outputSchema: Schema;
  flowingSchema: FieldDefinition[];
  mappings: FieldMapping[];
  availableModifiers: ModifierFunctionInfo[];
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
 * Flatten fields to get all paths with their types
 */
function flattenFieldsWithTypes(
  fields: FieldDefinition[],
  prefix: string = ''
): { path: string; type: string; originalType?: string }[] {
  const result: { path: string; type: string; originalType?: string }[] = [];

  for (const field of fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    result.push({ path, type: field.type });

    if (field.type === 'object' && field.children) {
      result.push(...flattenFieldsWithTypes(field.children, path));
    }

    if (field.type === 'array' && field.items) {
      const itemPath = `${path}[*]`;
      result.push({ path: itemPath, type: field.items.type });

      if (field.items.type === 'object' && field.items.children) {
        result.push(...flattenFieldsWithTypes(field.items.children, itemPath));
      }
    }
  }

  return result;
}


/**
 * Schema Flow Visualization Component
 * Shows how field types change after modifiers are applied
 * Requirements: 3.7
 */
export function SchemaFlowVisualization({
  inputSchema,
  outputSchema,
  flowingSchema,
  mappings,
  availableModifiers,
}: SchemaFlowVisualizationProps) {
  // Get original input fields
  const originalInputFields = useMemo(
    () => flattenFieldsWithTypes(inputSchema.fields),
    [inputSchema.fields]
  );

  // Get flowing fields (after modifiers)
  const flowingFields = useMemo(
    () => flattenFieldsWithTypes(flowingSchema),
    [flowingSchema]
  );

  // Get output fields
  const outputFields = useMemo(
    () => flattenFieldsWithTypes(outputSchema.fields),
    [outputSchema.fields]
  );

  // Build transformation info for each mapping
  const transformations = useMemo(() => {
    return mappings
      .filter((m) => m.modifierFunctionId)
      .map((mapping) => {
        const modifier = availableModifiers.find((mod) => mod.id === mapping.modifierFunctionId);
        const sourcePaths = mapping.sourceFieldPaths || [];
        const firstSourcePath = sourcePaths[0] || '';
        const originalField = originalInputFields.find((f) => f.path === firstSourcePath);
        return {
          sourcePaths,
          targetPath: mapping.targetFieldPath,
          modifierName: modifier?.name || 'Unknown',
          originalType: originalField?.type || 'unknown',
          newType: modifier?.outputType || 'unknown',
        };
      });
  }, [mappings, availableModifiers, originalInputFields]);

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        bgcolor: 'background.default',
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 2 }}>
        Schema Flow
      </Typography>

      <Box sx={{ display: 'flex', gap: 3, alignItems: 'flex-start', overflowX: 'auto' }}>
        {/* Input Schema */}
        <SchemaColumn
          title="Input Schema"
          schemaName={inputSchema.name}
          fields={originalInputFields}
        />

        {/* Transformations */}
        {transformations.length > 0 && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', pt: 4 }}>
              <ArrowForwardIcon color="action" />
            </Box>

            <TransformationsColumn transformations={transformations} />

            <Box sx={{ display: 'flex', alignItems: 'center', pt: 4 }}>
              <ArrowForwardIcon color="action" />
            </Box>

            {/* Flowing Schema (after transformations) */}
            <SchemaColumn
              title="After Modifiers"
              schemaName="Flowing"
              fields={flowingFields}
              highlightChanges={originalInputFields}
            />
          </>
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', pt: 4 }}>
          <ArrowForwardIcon color="action" />
        </Box>

        {/* Output Schema */}
        <SchemaColumn
          title="Output Schema"
          schemaName={outputSchema.name}
          fields={outputFields}
        />
      </Box>
    </Paper>
  );
}

interface SchemaColumnProps {
  title: string;
  schemaName: string;
  fields: { path: string; type: string }[];
  highlightChanges?: { path: string; type: string }[];
}

/**
 * Schema Column Component
 * Displays a list of fields with their types
 */
function SchemaColumn({ title, schemaName, fields, highlightChanges }: SchemaColumnProps) {
  return (
    <Box sx={{ minWidth: 180 }}>
      <Typography variant="caption" color="text.secondary">
        {title}
      </Typography>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        {schemaName}
      </Typography>
      <Stack spacing={0.5}>
        {fields.slice(0, 10).map((field) => {
          // Check if type changed from original
          const originalField = highlightChanges?.find((f) => f.path === field.path);
          const typeChanged = originalField && originalField.type !== field.type;

          return (
            <Box
              key={field.path}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                py: 0.25,
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  fontFamily: 'monospace',
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={field.path}
              >
                {field.path}
              </Typography>
              <Chip
                label={field.type}
                size="small"
                color={getTypeColor(field.type)}
                variant={typeChanged ? 'filled' : 'outlined'}
                sx={{ height: 18, fontSize: '0.65rem' }}
              />
            </Box>
          );
        })}
        {fields.length > 10 && (
          <Typography variant="caption" color="text.secondary">
            +{fields.length - 10} more fields
          </Typography>
        )}
      </Stack>
    </Box>
  );
}

interface TransformationsColumnProps {
  transformations: {
    sourcePaths: string[];
    targetPath: string;
    modifierName: string;
    originalType: string;
    newType: string;
  }[];
}

/**
 * Transformations Column Component
 * Shows the modifiers being applied
 */
function TransformationsColumn({ transformations }: TransformationsColumnProps) {
  return (
    <Box sx={{ minWidth: 160 }}>
      <Typography variant="caption" color="text.secondary">
        Transformations
      </Typography>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        Modifiers
      </Typography>
      <Stack spacing={1}>
        {transformations.map((t, index) => (
          <Paper
            key={index}
            elevation={0}
            sx={{
              p: 1,
              border: 1,
              borderColor: 'primary.light',
              borderRadius: 1,
              bgcolor: 'primary.50',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
              <TransformIcon sx={{ fontSize: 14 }} color="primary" />
              <Typography variant="caption" fontWeight="medium">
                {t.modifierName}
              </Typography>
            </Box>
            <Typography
              variant="caption"
              sx={{ fontFamily: 'monospace', display: 'block' }}
              color="text.secondary"
            >
              {t.sourcePaths.length > 1
                ? `${t.sourcePaths.length} fields`
                : t.sourcePaths[0] || '(none)'}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}>
              <Chip
                label={t.originalType}
                size="small"
                color={getTypeColor(t.originalType)}
                variant="outlined"
                sx={{ height: 16, fontSize: '0.6rem' }}
              />
              <ArrowForwardIcon sx={{ fontSize: 12 }} color="action" />
              <Chip
                label={t.newType}
                size="small"
                color={getTypeColor(t.newType)}
                variant="filled"
                sx={{ height: 16, fontSize: '0.6rem' }}
              />
            </Box>
          </Paper>
        ))}
      </Stack>
    </Box>
  );
}

export default SchemaFlowVisualization;
