import { useState, useCallback, useEffect } from 'react';
import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Paper,
} from '@mui/material';
import {
  Code as CodeIcon,
  ViewList as ViewListIcon,
} from '@mui/icons-material';
import type { Schema } from '@rule-engine/shared';
import { JsonSchemaEditor } from './JsonSchemaEditor';
import { VisualSchemaBuilder } from './VisualSchemaBuilder';

export type SchemaEditorMode = 'json' | 'visual';

interface SchemaEditorProps {
  schema: Schema | null;
  onChange: (schema: Schema | null, isValid: boolean) => void;
  initialMode?: SchemaEditorMode;
}

/**
 * Schema Editor Component
 * Provides both JSON and visual editing modes with seamless state sync
 * Requirements: 1.1 - JSON editor and drag-drop field builder options
 */
export function SchemaEditor({
  schema,
  onChange,
  initialMode = 'visual',
}: SchemaEditorProps) {
  const [mode, setMode] = useState<SchemaEditorMode>(initialMode);
  const [currentSchema, setCurrentSchema] = useState<Schema | null>(schema);
  const [isValid, setIsValid] = useState(true);

  // Sync with external schema changes
  useEffect(() => {
    setCurrentSchema(schema);
  }, [schema]);

  const handleModeChange = useCallback(
    (_event: React.MouseEvent<HTMLElement>, newMode: SchemaEditorMode | null) => {
      if (newMode !== null) {
        setMode(newMode);
      }
    },
    []
  );

  const handleSchemaChange = useCallback(
    (newSchema: Schema | null, valid: boolean) => {
      setCurrentSchema(newSchema);
      setIsValid(valid);
      onChange(newSchema, valid);
    },
    [onChange]
  );

  return (
    <Paper
      elevation={0}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        overflow: 'hidden',
      }}
    >
      {/* Header with mode toggle */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          p: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.default',
        }}
      >
        <Typography variant="subtitle1" fontWeight="medium">
          Schema Editor
        </Typography>

        <ToggleButtonGroup
          value={mode}
          exclusive
          onChange={handleModeChange}
          size="small"
          aria-label="editor mode"
        >
          <ToggleButton value="visual" aria-label="visual mode">
            <ViewListIcon sx={{ mr: 0.5, fontSize: '1.1rem' }} />
            Visual
          </ToggleButton>
          <ToggleButton value="json" aria-label="json mode">
            <CodeIcon sx={{ mr: 0.5, fontSize: '1.1rem' }} />
            JSON
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Editor content */}
      <Box sx={{ flex: 1, p: 2, overflow: 'auto' }}>
        {mode === 'json' ? (
          <JsonSchemaEditor
            schema={currentSchema}
            onChange={handleSchemaChange}
          />
        ) : (
          <VisualSchemaBuilder
            schema={currentSchema}
            onChange={handleSchemaChange}
          />
        )}
      </Box>

      {/* Status bar */}
      <Box
        sx={{
          p: 1,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: isValid ? 'success.light' : 'error.light',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Typography
          variant="caption"
          sx={{
            color: isValid ? 'success.contrastText' : 'error.contrastText',
            fontWeight: 'medium',
          }}
        >
          {isValid ? 'Schema is valid' : 'Schema has validation errors'}
        </Typography>
      </Box>
    </Paper>
  );
}

export default SchemaEditor;
