import { useState, useCallback, useEffect } from 'react';
import {
  Box,
  TextField,
  Alert,
  Typography,
} from '@mui/material';
import type { Schema, FieldDefinition } from '@rule-engine/shared';
import { validateSchema } from '@rule-engine/shared';

interface JsonSchemaEditorProps {
  schema: Schema | null;
  onChange: (schema: Schema | null, isValid: boolean) => void;
}

/**
 * Converts a Schema object to a JSON string for editing
 */
function schemaToJson(schema: Schema | null): string {
  if (!schema) {
    return JSON.stringify(
      {
        id: '',
        name: '',
        fields: [],
      },
      null,
      2
    );
  }
  return JSON.stringify(schema, null, 2);
}

/**
 * Parses JSON string and validates it as a Schema
 */
function parseAndValidateJson(
  jsonStr: string
): { schema: Schema | null; errors: string[] } {
  // Try to parse JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    return {
      schema: null,
      errors: [`Invalid JSON: ${(e as Error).message}`],
    };
  }

  // Basic structure check
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      schema: null,
      errors: ['Schema must be a JSON object'],
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Ensure required fields exist with defaults if missing
  const schema: Schema = {
    id: typeof obj.id === 'string' ? obj.id : '',
    name: typeof obj.name === 'string' ? obj.name : '',
    fields: Array.isArray(obj.fields) ? (obj.fields as FieldDefinition[]) : [],
  };

  // Validate using shared validator
  const validation = validateSchema(schema);
  if (!validation.valid) {
    return {
      schema,
      errors: validation.errors.map((e) => `${e.path}: ${e.message}`),
    };
  }

  return { schema, errors: [] };
}

/**
 * JSON Schema Editor Component
 * Provides a text editor with syntax highlighting for editing schemas as JSON
 * Requirements: 1.1 - JSON editor option for schema creation
 */
export function JsonSchemaEditor({ schema, onChange }: JsonSchemaEditorProps) {
  const [jsonText, setJsonText] = useState(() => schemaToJson(schema));
  const [errors, setErrors] = useState<string[]>([]);

  // Update JSON text when schema prop changes externally
  useEffect(() => {
    const newJson = schemaToJson(schema);
    // Only update if the schema is different (avoid cursor jump)
    try {
      const currentParsed = JSON.parse(jsonText);
      const newParsed = JSON.parse(newJson);
      if (JSON.stringify(currentParsed) !== JSON.stringify(newParsed)) {
        setJsonText(newJson);
        setErrors([]);
      }
    } catch {
      // If current JSON is invalid, update it
      setJsonText(newJson);
      setErrors([]);
    }
  }, [schema]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newText = event.target.value;
      setJsonText(newText);

      const { schema: parsedSchema, errors: validationErrors } =
        parseAndValidateJson(newText);
      setErrors(validationErrors);

      onChange(parsedSchema, validationErrors.length === 0);
    },
    [onChange]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 2 }}>
      <Typography variant="subtitle2" color="text.secondary">
        Edit schema as JSON. The schema will be validated automatically.
      </Typography>

      <TextField
        multiline
        fullWidth
        value={jsonText}
        onChange={handleChange}
        placeholder="Enter schema JSON..."
        error={errors.length > 0}
        sx={{
          flex: 1,
          '& .MuiInputBase-root': {
            fontFamily: 'monospace',
            fontSize: '0.875rem',
            alignItems: 'flex-start',
          },
          '& .MuiInputBase-input': {
            overflow: 'auto',
          },
        }}
        slotProps={{
          input: {
            sx: {
              height: '100%',
              alignItems: 'flex-start',
            },
          },
        }}
      />

      {errors.length > 0 && (
        <Alert severity="error" sx={{ maxHeight: 150, overflow: 'auto' }}>
          <Typography variant="subtitle2" gutterBottom>
            Validation Errors:
          </Typography>
          {errors.map((error, index) => (
            <Typography key={index} variant="body2" component="div">
              • {error}
            </Typography>
          ))}
        </Alert>
      )}

      {errors.length === 0 && jsonText.trim() !== '' && (
        <Alert severity="success">Schema is valid</Alert>
      )}
    </Box>
  );
}

export default JsonSchemaEditor;
