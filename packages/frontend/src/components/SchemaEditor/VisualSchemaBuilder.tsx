import { useState, useCallback } from 'react';
import {
  Box,
  TextField,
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
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  DragIndicator as DragIcon,
} from '@mui/icons-material';
import type { Schema, FieldDefinition, FieldType } from '@rule-engine/shared';

interface VisualSchemaBuilderProps {
  schema: Schema | null;
  onChange: (schema: Schema | null, isValid: boolean) => void;
}

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'string', label: 'String' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'object', label: 'Object' },
  { value: 'array', label: 'Array' },
];

/**
 * Creates a new empty field definition
 */
function createEmptyField(): FieldDefinition {
  return {
    name: '',
    type: 'string',
    required: false,
  };
}

interface FieldEditorProps {
  field: FieldDefinition;
  path: number[];
  onUpdate: (path: number[], field: FieldDefinition) => void;
  onDelete: (path: number[]) => void;
  onMove: (fromPath: number[], toPath: number[]) => void;
  depth: number;
}

/**
 * Single field editor component with support for nested fields
 */
function FieldEditor({
  field,
  path,
  onUpdate,
  onDelete,
  onMove,
  depth,
}: FieldEditorProps) {
  const [expanded, setExpanded] = useState(true);
  const [dragOver, setDragOver] = useState(false);

  const handleNameChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate(path, { ...field, name: event.target.value });
    },
    [field, path, onUpdate]
  );

  const handleTypeChange = useCallback(
    (event: { target: { value: string } }) => {
      const newType = event.target.value as FieldType;
      const updatedField: FieldDefinition = {
        ...field,
        type: newType,
      };

      // Add children array for object type
      if (newType === 'object' && !field.children) {
        updatedField.children = [createEmptyField()];
      } else if (newType !== 'object') {
        delete updatedField.children;
      }

      // Add items for array type
      if (newType === 'array' && !field.items) {
        updatedField.items = { name: 'item', type: 'string' };
      } else if (newType !== 'array') {
        delete updatedField.items;
      }

      onUpdate(path, updatedField);
    },
    [field, path, onUpdate]
  );

  const handleRequiredChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onUpdate(path, { ...field, required: event.target.checked });
    },
    [field, path, onUpdate]
  );

  const handleAddChild = useCallback(() => {
    if (field.type === 'object') {
      const newChildren = [...(field.children || []), createEmptyField()];
      onUpdate(path, { ...field, children: newChildren });
    }
  }, [field, path, onUpdate]);

  const handleChildUpdate = useCallback(
    (childPath: number[], updatedChild: FieldDefinition) => {
      onUpdate(childPath, updatedChild);
    },
    [onUpdate]
  );

  const handleChildDelete = useCallback(
    (childPath: number[]) => {
      onDelete(childPath);
    },
    [onDelete]
  );

  const handleItemsUpdate = useCallback(
    (_itemPath: number[], updatedItems: FieldDefinition) => {
      onUpdate(path, { ...field, items: updatedItems });
    },
    [field, path, onUpdate]
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      e.dataTransfer.setData('text/plain', JSON.stringify(path));
      e.dataTransfer.effectAllowed = 'move';
    },
    [path]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const fromPath = JSON.parse(e.dataTransfer.getData('text/plain')) as number[];
      if (JSON.stringify(fromPath) !== JSON.stringify(path)) {
        onMove(fromPath, path);
      }
    },
    [path, onMove]
  );

  const hasNestedContent = field.type === 'object' || field.type === 'array';

  return (
    <Paper
      elevation={depth === 0 ? 1 : 0}
      sx={{
        p: 1.5,
        mb: 1,
        ml: depth > 0 ? 2 : 0,
        borderLeft: depth > 0 ? 2 : 0,
        borderColor: 'primary.light',
        bgcolor: dragOver ? 'action.hover' : 'background.paper',
      }}
      draggable
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <DragIcon
          sx={{ cursor: 'grab', color: 'text.secondary', fontSize: '1.2rem' }}
        />

        <TextField
          size="small"
          label="Field Name"
          value={field.name}
          onChange={handleNameChange}
          sx={{ flex: 1, minWidth: 120 }}
        />

        <FormControl size="small" sx={{ minWidth: 100 }}>
          <InputLabel>Type</InputLabel>
          <Select
            value={field.type}
            label="Type"
            onChange={handleTypeChange}
          >
            {FIELD_TYPES.map((ft) => (
              <MenuItem key={ft.value} value={ft.value}>
                {ft.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControlLabel
          control={
            <Checkbox
              size="small"
              checked={field.required || false}
              onChange={handleRequiredChange}
            />
          }
          label="Required"
          sx={{ mr: 0 }}
        />

        {hasNestedContent && (
          <IconButton
            size="small"
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? 'collapse' : 'expand'}
          >
            {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        )}

        <IconButton
          size="small"
          onClick={() => onDelete(path)}
          color="error"
          aria-label="delete field"
        >
          <DeleteIcon />
        </IconButton>
      </Stack>

      {/* Object children */}
      {field.type === 'object' && (
        <Collapse in={expanded}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
              Child Fields:
            </Typography>
            {field.children?.map((child, index) => (
              <FieldEditor
                key={`${path.join('-')}-${index}`}
                field={child}
                path={[...path, index]}
                onUpdate={handleChildUpdate}
                onDelete={handleChildDelete}
                onMove={onMove}
                depth={depth + 1}
              />
            ))}
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={handleAddChild}
              sx={{ ml: 2, mt: 1 }}
            >
              Add Child Field
            </Button>
          </Box>
        </Collapse>
      )}

      {/* Array items schema */}
      {field.type === 'array' && field.items && (
        <Collapse in={expanded}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
              Array Item Schema:
            </Typography>
            <FieldEditor
              field={field.items}
              path={[...path, -1]} // Use -1 to indicate items
              onUpdate={handleItemsUpdate}
              onDelete={() => {}} // Can't delete items schema
              onMove={() => {}} // Can't move items schema
              depth={depth + 1}
            />
          </Box>
        </Collapse>
      )}
    </Paper>
  );
}

/**
 * Visual Schema Builder Component
 * Provides a drag-drop interface for building schemas visually
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */
export function VisualSchemaBuilder({ schema, onChange }: VisualSchemaBuilderProps) {
  const [localSchema, setLocalSchema] = useState<Schema>(() => ({
    id: schema?.id || '',
    name: schema?.name || '',
    fields: schema?.fields || [],
  }));

  const updateSchema = useCallback(
    (newSchema: Schema) => {
      setLocalSchema(newSchema);
      // Validate: schema is valid if it has id, name, and all fields have names
      const isValid =
        newSchema.id.trim() !== '' &&
        newSchema.name.trim() !== '' &&
        validateFields(newSchema.fields);
      onChange(newSchema, isValid);
    },
    [onChange]
  );

  const handleIdChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      updateSchema({ ...localSchema, id: event.target.value });
    },
    [localSchema, updateSchema]
  );

  const handleNameChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      updateSchema({ ...localSchema, name: event.target.value });
    },
    [localSchema, updateSchema]
  );

  const handleAddField = useCallback(() => {
    updateSchema({
      ...localSchema,
      fields: [...localSchema.fields, createEmptyField()],
    });
  }, [localSchema, updateSchema]);

  const handleFieldUpdate = useCallback(
    (path: number[], updatedField: FieldDefinition) => {
      const newFields = updateFieldAtPath(localSchema.fields, path, updatedField);
      updateSchema({ ...localSchema, fields: newFields });
    },
    [localSchema, updateSchema]
  );

  const handleFieldDelete = useCallback(
    (path: number[]) => {
      const newFields = deleteFieldAtPath(localSchema.fields, path);
      updateSchema({ ...localSchema, fields: newFields });
    },
    [localSchema, updateSchema]
  );

  const handleFieldMove = useCallback(
    (fromPath: number[], toPath: number[]) => {
      // Only allow moving within the same parent level for simplicity
      if (fromPath.length !== toPath.length) return;
      if (fromPath.length === 0) return;

      const parentPath = fromPath.slice(0, -1);
      const toParentPath = toPath.slice(0, -1);
      if (JSON.stringify(parentPath) !== JSON.stringify(toParentPath)) return;

      const fromIndex = fromPath[fromPath.length - 1];
      const toIndex = toPath[toPath.length - 1];

      const newFields = moveFieldAtPath(localSchema.fields, parentPath, fromIndex, toIndex);
      updateSchema({ ...localSchema, fields: newFields });
    },
    [localSchema, updateSchema]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 2 }}>
      <Stack direction="row" spacing={2}>
        <TextField
          size="small"
          label="Schema ID"
          value={localSchema.id}
          onChange={handleIdChange}
          sx={{ flex: 1 }}
        />
        <TextField
          size="small"
          label="Schema Name"
          value={localSchema.name}
          onChange={handleNameChange}
          sx={{ flex: 1 }}
        />
      </Stack>

      <Box sx={{ flex: 1, overflow: 'auto' }}>
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Fields ({localSchema.fields.length})
        </Typography>

        {localSchema.fields.map((field, index) => (
          <FieldEditor
            key={`root-${index}`}
            field={field}
            path={[index]}
            onUpdate={handleFieldUpdate}
            onDelete={handleFieldDelete}
            onMove={handleFieldMove}
            depth={0}
          />
        ))}

        <Button
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={handleAddField}
          sx={{ mt: 1 }}
        >
          Add Field
        </Button>
      </Box>
    </Box>
  );
}

/**
 * Validates that all fields have non-empty names recursively
 */
function validateFields(fields: FieldDefinition[]): boolean {
  for (const field of fields) {
    if (!field.name || field.name.trim() === '') {
      return false;
    }
    if (field.type === 'object' && field.children) {
      if (field.children.length === 0 || !validateFields(field.children)) {
        return false;
      }
    }
    if (field.type === 'array' && field.items) {
      if (!field.items.name || field.items.name.trim() === '') {
        return false;
      }
      if (field.items.type === 'object' && field.items.children) {
        if (!validateFields(field.items.children)) {
          return false;
        }
      }
    }
  }
  return true;
}

/**
 * Updates a field at a given path in the fields array
 */
function updateFieldAtPath(
  fields: FieldDefinition[],
  path: number[],
  updatedField: FieldDefinition
): FieldDefinition[] {
  if (path.length === 0) return fields;

  const [index, ...rest] = path;
  const newFields = [...fields];

  if (rest.length === 0) {
    newFields[index] = updatedField;
  } else if (rest[0] === -1) {
    // Update items schema
    newFields[index] = { ...newFields[index], items: updatedField };
  } else {
    // Update nested children
    newFields[index] = {
      ...newFields[index],
      children: updateFieldAtPath(newFields[index].children || [], rest, updatedField),
    };
  }

  return newFields;
}

/**
 * Deletes a field at a given path in the fields array
 */
function deleteFieldAtPath(
  fields: FieldDefinition[],
  path: number[]
): FieldDefinition[] {
  if (path.length === 0) return fields;

  const [index, ...rest] = path;

  if (rest.length === 0) {
    return fields.filter((_, i) => i !== index);
  }

  const newFields = [...fields];
  newFields[index] = {
    ...newFields[index],
    children: deleteFieldAtPath(newFields[index].children || [], rest),
  };

  return newFields;
}

/**
 * Moves a field from one index to another within the same parent
 */
function moveFieldAtPath(
  fields: FieldDefinition[],
  parentPath: number[],
  fromIndex: number,
  toIndex: number
): FieldDefinition[] {
  if (parentPath.length === 0) {
    // Moving at root level
    const newFields = [...fields];
    const [removed] = newFields.splice(fromIndex, 1);
    newFields.splice(toIndex, 0, removed);
    return newFields;
  }

  const [index, ...rest] = parentPath;
  const newFields = [...fields];
  newFields[index] = {
    ...newFields[index],
    children: moveFieldAtPath(newFields[index].children || [], rest, fromIndex, toIndex),
  };

  return newFields;
}

export default VisualSchemaBuilder;
