import { useCallback } from 'react';
import {
  Box,
  TextField,
  Typography,
  Paper,
  Stack,
  Chip,
  Switch,
  FormControlLabel,
} from '@mui/material';
import type { ModifierFunctionInfo, ParameterInfo } from '../../store/modifiersSlice';

interface ModifierSelectorProps {
  modifier: ModifierFunctionInfo;
  params: Record<string, unknown>;
  onChange: (params: Record<string, unknown>) => void;
}

/**
 * Modifier Selector Component
 * Displays modifier information and renders parameter inputs based on definition
 * Requirements: 3.3, 3.4
 */
export function ModifierSelector({
  modifier,
  params,
  onChange,
}: ModifierSelectorProps) {
  const handleParamChange = useCallback(
    (paramName: string, value: unknown) => {
      onChange({
        ...params,
        [paramName]: value,
      });
    },
    [params, onChange]
  );

  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        border: 1,
        borderColor: 'primary.light',
        borderRadius: 1,
        bgcolor: 'action.hover',
      }}
    >
      <Stack spacing={2}>
        {/* Modifier Header */}
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Typography variant="subtitle1" fontWeight="medium">
              {modifier.name}
            </Typography>
            <Chip
              label={`${modifier.inputType} → ${modifier.outputType}`}
              size="small"
              color="primary"
              variant="outlined"
            />
          </Box>
          <Typography variant="body2" color="text.secondary">
            {modifier.description}
          </Typography>
        </Box>


        {/* Parameters */}
        {modifier.parameters.length > 0 ? (
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Parameters
            </Typography>
            <Stack spacing={1.5}>
              {modifier.parameters.map((param) => (
                <ParameterInput
                  key={param.name}
                  parameter={param}
                  value={params[param.name]}
                  onChange={(value) => handleParamChange(param.name, value)}
                />
              ))}
            </Stack>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary" fontStyle="italic">
            This modifier has no configurable parameters.
          </Typography>
        )}
      </Stack>
    </Paper>
  );
}

interface ParameterInputProps {
  parameter: ParameterInfo;
  value: unknown;
  onChange: (value: unknown) => void;
}

/**
 * Parameter Input Component
 * Renders the appropriate input control based on parameter type
 */
function ParameterInput({ parameter, value, onChange }: ParameterInputProps) {
  const handleStringChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange(event.target.value);
    },
    [onChange]
  );

  const handleNumberChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const numValue = event.target.value === '' ? undefined : Number(event.target.value);
      onChange(numValue);
    },
    [onChange]
  );

  const handleBooleanChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange(event.target.checked);
    },
    [onChange]
  );

  // Get the display value
  const displayValue = value ?? parameter.defaultValue ?? '';

  switch (parameter.type) {
    case 'string':
      return (
        <TextField
          size="small"
          label={parameter.name}
          value={displayValue}
          onChange={handleStringChange}
          required={parameter.required}
          helperText={parameter.description}
          fullWidth
        />
      );

    case 'number':
      return (
        <TextField
          size="small"
          type="number"
          label={parameter.name}
          value={displayValue}
          onChange={handleNumberChange}
          required={parameter.required}
          helperText={parameter.description}
          fullWidth
        />
      );

    case 'boolean':
      return (
        <Box>
          <FormControlLabel
            control={
              <Switch
                checked={Boolean(displayValue)}
                onChange={handleBooleanChange}
              />
            }
            label={parameter.name}
          />
          <Typography variant="caption" color="text.secondary" display="block">
            {parameter.description}
          </Typography>
        </Box>
      );

    default:
      return (
        <TextField
          size="small"
          label={parameter.name}
          value={String(displayValue)}
          onChange={handleStringChange}
          required={parameter.required}
          helperText={parameter.description}
          fullWidth
        />
      );
  }
}

export default ModifierSelector;
