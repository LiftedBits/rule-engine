import { useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Alert,
} from '@mui/material';
import type { ConditionGroup, FieldDefinition } from '@rule-engine/shared';
import { ConditionGroupBuilder } from './ConditionGroupBuilder';

interface ConditionBuilderProps {
  conditionGroup: ConditionGroup | undefined;
  availableFields: FieldDefinition[];
  onChange: (conditionGroup: ConditionGroup) => void;
}

/**
 * Generates a unique ID for conditions and groups
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Creates a default condition group if none exists
 */
function createDefaultConditionGroup(): ConditionGroup {
  return {
    id: generateId(),
    operator: 'AND',
    items: [],
  };
}

/**
 * Condition Builder Component
 * Main entry point for building condition groups
 * Uses treeContext to get the correct input schema for field selection
 * Requirements: 2.1, 2.2, 2.3, 2.4
 */
export function ConditionBuilder({
  conditionGroup,
  availableFields,
  onChange,
}: ConditionBuilderProps) {
  // Use provided condition group or create a default one
  const currentGroup = conditionGroup || createDefaultConditionGroup();

  const handleChange = useCallback(
    (updated: ConditionGroup) => {
      onChange(updated);
    },
    [onChange]
  );

  // Show warning if no fields are available
  if (availableFields.length === 0) {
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
        <Typography variant="subtitle1" fontWeight="medium" gutterBottom>
          Condition Builder
        </Typography>
        <Alert severity="info">
          No fields available. Please define an input schema first to create conditions.
        </Alert>
      </Paper>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="subtitle1" fontWeight="medium">
        Condition Builder
      </Typography>

      <Typography variant="body2" color="text.secondary">
        Build conditions to route data through different paths. Combine conditions
        with AND/OR logic and create nested groups for complex expressions.
      </Typography>

      <ConditionGroupBuilder
        conditionGroup={currentGroup}
        availableFields={availableFields}
        onChange={handleChange}
      />
    </Box>
  );
}

export default ConditionBuilder;
