// ============================================
// Modifier Function Types and Registry
// ============================================

import { FieldType } from './types';

/**
 * Definition of a parameter for a modifier function
 */
export interface ParameterDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  description: string;
  defaultValue?: unknown;
}

/**
 * Result of a modifier function execution
 * Either a successful value or an error
 */
export type ModifierResult<T = unknown> = 
  | { success: true; value: T }
  | { success: false; error: string };

/**
 * Definition of a modifier function
 */
export interface ModifierFunctionDefinition {
  id: string;
  name: string;
  description: string;
  inputType: FieldType;
  outputType: FieldType;
  parameters: ParameterDefinition[];
  execute: (value: unknown, params: Record<string, unknown>) => ModifierResult;
}

// ============================================
// Modifier Registry
// ============================================

/**
 * Registry for modifier functions
 * Allows registration and lookup of modifier functions
 */
class ModifierRegistry {
  private modifiers: Map<string, ModifierFunctionDefinition> = new Map();

  /**
   * Register a modifier function
   */
  register(modifier: ModifierFunctionDefinition): void {
    this.modifiers.set(modifier.id, modifier);
  }

  /**
   * Get a modifier function by ID
   */
  get(id: string): ModifierFunctionDefinition | undefined {
    return this.modifiers.get(id);
  }

  /**
   * Get all available modifier functions
   */
  getAll(): ModifierFunctionDefinition[] {
    return Array.from(this.modifiers.values());
  }

  /**
   * Check if a modifier exists
   */
  has(id: string): boolean {
    return this.modifiers.has(id);
  }
}

// Global registry instance
const registry = new ModifierRegistry();

/**
 * Register a modifier function in the global registry
 */
export function registerModifier(modifier: ModifierFunctionDefinition): void {
  registry.register(modifier);
}

/**
 * Get a modifier function by ID from the global registry
 */
export function getModifier(id: string): ModifierFunctionDefinition | undefined {
  return registry.get(id);
}

/**
 * Get all available modifier functions from the global registry
 */
export function getAvailableModifiers(): ModifierFunctionDefinition[] {
  return registry.getAll();
}

/**
 * Check if a modifier exists in the global registry
 */
export function hasModifier(id: string): boolean {
  return registry.has(id);
}


// ============================================
// Core Modifier Functions
// ============================================

/**
 * Helper to validate required parameters
 */
function validateRequiredParams(
  params: Record<string, unknown>,
  required: ParameterDefinition[]
): string | null {
  for (const param of required) {
    if (param.required && (params[param.name] === undefined || params[param.name] === null)) {
      return `Missing required parameter: ${param.name}`;
    }
  }
  return null;
}

/**
 * Helper to validate parameter types
 */
function validateParamType(
  value: unknown,
  expectedType: 'string' | 'number' | 'boolean',
  paramName: string
): string | null {
  if (value === undefined || value === null) {
    return null; // Optional params can be undefined
  }
  const actualType = typeof value;
  if (actualType !== expectedType) {
    return `Parameter '${paramName}' expected type '${expectedType}' but got '${actualType}'`;
  }
  return null;
}

/**
 * dateFormat modifier - Converts a date string or timestamp to a specified format
 */
export const dateFormatModifier: ModifierFunctionDefinition = {
  id: 'dateFormat',
  name: 'Format Date',
  description: 'Converts a date string or timestamp to a specified format',
  inputType: 'string',
  outputType: 'string',
  parameters: [
    {
      name: 'format',
      type: 'string',
      required: true,
      description: 'Output format (e.g., YYYY-MM-DD, MM/DD/YYYY, DD-MM-YYYY)'
    }
  ],
  execute: (value: unknown, params: Record<string, unknown>): ModifierResult => {
    // Validate required params
    const paramError = validateRequiredParams(params, dateFormatModifier.parameters);
    if (paramError) {
      return { success: false, error: paramError };
    }

    // Validate param types
    const typeError = validateParamType(params.format, 'string', 'format');
    if (typeError) {
      return { success: false, error: typeError };
    }

    // Validate input
    if (value === null || value === undefined) {
      return { success: false, error: 'Input value is null or undefined' };
    }

    const format = params.format as string;
    let date: Date;

    if (typeof value === 'string') {
      date = new Date(value);
    } else if (typeof value === 'number') {
      date = new Date(value);
    } else {
      return { success: false, error: `Expected string or number input, got ${typeof value}` };
    }

    if (isNaN(date.getTime())) {
      return { success: false, error: `Invalid date value: ${value}` };
    }

    // Simple format replacement
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    let result = format
      .replace(/YYYY/g, String(year))
      .replace(/MM/g, month)
      .replace(/DD/g, day)
      .replace(/HH/g, hours)
      .replace(/mm/g, minutes)
      .replace(/ss/g, seconds);

    return { success: true, value: result };
  }
};

/**
 * sumArray modifier - Calculates the sum of numeric values in an array
 */
export const sumArrayModifier: ModifierFunctionDefinition = {
  id: 'sumArray',
  name: 'Sum Array',
  description: 'Calculates the sum of numeric values in an array',
  inputType: 'array',
  outputType: 'number',
  parameters: [
    {
      name: 'fieldPath',
      type: 'string',
      required: false,
      description: 'Path to numeric field in array items (for arrays of objects)'
    }
  ],
  execute: (value: unknown, params: Record<string, unknown>): ModifierResult => {
    // Validate param types
    if (params.fieldPath !== undefined) {
      const typeError = validateParamType(params.fieldPath, 'string', 'fieldPath');
      if (typeError) {
        return { success: false, error: typeError };
      }
    }

    // Validate input is array
    if (!Array.isArray(value)) {
      return { success: false, error: `Expected array input, got ${typeof value}` };
    }

    const fieldPath = params.fieldPath as string | undefined;
    let sum = 0;

    for (let i = 0; i < value.length; i++) {
      let numValue: unknown;

      if (fieldPath) {
        // Extract value from object using field path
        const item = value[i];
        if (typeof item !== 'object' || item === null) {
          return { success: false, error: `Array item at index ${i} is not an object` };
        }
        numValue = getNestedValue(item as Record<string, unknown>, fieldPath);
      } else {
        numValue = value[i];
      }

      if (typeof numValue !== 'number') {
        return { success: false, error: `Value at index ${i} is not a number: ${typeof numValue}` };
      }

      sum += numValue;
    }

    return { success: true, value: sum };
  }
};

/**
 * Helper to get nested value from object using dot notation
 */
function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split('.');
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    if (typeof current !== 'object') {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

/**
 * toString modifier - Converts any value to a string
 */
export const toStringModifier: ModifierFunctionDefinition = {
  id: 'toString',
  name: 'To String',
  description: 'Converts any value to its string representation',
  inputType: 'number', // Primary input type, but handles any
  outputType: 'string',
  parameters: [],
  execute: (value: unknown, _params: Record<string, unknown>): ModifierResult => {
    if (value === null) {
      return { success: true, value: 'null' };
    }
    if (value === undefined) {
      return { success: true, value: 'undefined' };
    }
    if (typeof value === 'object') {
      try {
        return { success: true, value: JSON.stringify(value) };
      } catch {
        return { success: false, error: 'Failed to stringify object value' };
      }
    }
    return { success: true, value: String(value) };
  }
};

/**
 * toNumber modifier - Converts a string to a number
 */
export const toNumberModifier: ModifierFunctionDefinition = {
  id: 'toNumber',
  name: 'To Number',
  description: 'Converts a string value to a number',
  inputType: 'string',
  outputType: 'number',
  parameters: [],
  execute: (value: unknown, _params: Record<string, unknown>): ModifierResult => {
    if (value === null || value === undefined) {
      return { success: false, error: 'Input value is null or undefined' };
    }

    if (typeof value === 'number') {
      return { success: true, value };
    }

    if (typeof value !== 'string') {
      return { success: false, error: `Expected string input, got ${typeof value}` };
    }

    const num = Number(value);
    if (isNaN(num)) {
      return { success: false, error: `Cannot convert '${value}' to a number` };
    }

    return { success: true, value: num };
  }
};

/**
 * concatenate modifier - Concatenates multiple strings
 */
export const concatenateModifier: ModifierFunctionDefinition = {
  id: 'concatenate',
  name: 'Concatenate',
  description: 'Concatenates the input string with a prefix and/or suffix',
  inputType: 'string',
  outputType: 'string',
  parameters: [
    {
      name: 'prefix',
      type: 'string',
      required: false,
      description: 'String to prepend to the input',
      defaultValue: ''
    },
    {
      name: 'suffix',
      type: 'string',
      required: false,
      description: 'String to append to the input',
      defaultValue: ''
    },
    {
      name: 'separator',
      type: 'string',
      required: false,
      description: 'Separator between prefix, input, and suffix',
      defaultValue: ''
    }
  ],
  execute: (value: unknown, params: Record<string, unknown>): ModifierResult => {
    // Validate param types
    for (const param of concatenateModifier.parameters) {
      if (params[param.name] !== undefined) {
        const typeError = validateParamType(params[param.name], param.type, param.name);
        if (typeError) {
          return { success: false, error: typeError };
        }
      }
    }

    if (value === null || value === undefined) {
      return { success: false, error: 'Input value is null or undefined' };
    }

    if (typeof value !== 'string') {
      return { success: false, error: `Expected string input, got ${typeof value}` };
    }

    const prefix = (params.prefix as string) ?? '';
    const suffix = (params.suffix as string) ?? '';
    const separator = (params.separator as string) ?? '';

    const parts: string[] = [];
    if (prefix) parts.push(prefix);
    parts.push(value);
    if (suffix) parts.push(suffix);

    return { success: true, value: parts.join(separator) };
  }
};

// ============================================
// Register Core Modifiers
// ============================================

registerModifier(dateFormatModifier);
registerModifier(sumArrayModifier);
registerModifier(toStringModifier);
registerModifier(toNumberModifier);
registerModifier(concatenateModifier);
