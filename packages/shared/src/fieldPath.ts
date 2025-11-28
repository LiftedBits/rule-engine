/**
 * Field path resolution utilities
 * Resolves field values from JSON payloads using dot notation and array index access
 * Requirements: 2.6
 */

/**
 * Parses a field path string into an array of path segments
 * Handles both dot notation (user.address.city) and array index access (items[0].price)
 * 
 * @param path The field path string to parse
 * @returns Array of path segments (strings for properties, numbers for array indices)
 */
export function parseFieldPath(path: string): (string | number)[] {
  if (!path || typeof path !== 'string') {
    return [];
  }

  const segments: (string | number)[] = [];
  let current = '';
  let i = 0;

  while (i < path.length) {
    const char = path[i];

    if (char === '.') {
      // Dot separator - push current segment if not empty
      if (current) {
        segments.push(current);
        current = '';
      }
      i++;
    } else if (char === '[') {
      // Array index start - push current segment if not empty
      if (current) {
        segments.push(current);
        current = '';
      }
      
      // Find the closing bracket
      const closeBracket = path.indexOf(']', i);
      if (closeBracket === -1) {
        // Malformed path - treat rest as literal
        current = path.slice(i);
        break;
      }
      
      // Extract the index
      const indexStr = path.slice(i + 1, closeBracket);
      const index = parseInt(indexStr, 10);
      
      if (!isNaN(index) && index >= 0) {
        segments.push(index);
      } else {
        // Non-numeric or negative index - treat as property name
        segments.push(indexStr);
      }
      
      i = closeBracket + 1;
    } else {
      // Regular character - add to current segment
      current += char;
      i++;
    }
  }

  // Push final segment if not empty
  if (current) {
    segments.push(current);
  }

  return segments;
}

/**
 * Resolves a field value from a JSON payload using a field path
 * 
 * @param payload The JSON payload to resolve the value from
 * @param path The field path (dot notation with optional array indices)
 * @returns The resolved value, or undefined if the path doesn't exist
 */
export function resolveFieldPath(
  payload: unknown,
  path: string
): unknown {
  if (payload === null || payload === undefined) {
    return undefined;
  }

  if (!path || typeof path !== 'string') {
    return undefined;
  }

  const segments = parseFieldPath(path);
  
  if (segments.length === 0) {
    return undefined;
  }

  let current: unknown = payload;

  for (const segment of segments) {
    // Handle null/undefined intermediate values safely
    if (current === null || current === undefined) {
      return undefined;
    }

    if (typeof segment === 'number') {
      // Array index access
      if (!Array.isArray(current)) {
        return undefined;
      }
      current = current[segment];
    } else {
      // Property access
      if (typeof current !== 'object' || current === null) {
        return undefined;
      }
      current = (current as Record<string, unknown>)[segment];
    }
  }

  return current;
}

/**
 * Checks if a field path exists in a payload (value is not undefined)
 * Note: A path to an explicit null value returns true
 * 
 * @param payload The JSON payload to check
 * @param path The field path to check
 * @returns true if the path exists (even if value is null)
 */
export function fieldPathExists(
  payload: unknown,
  path: string
): boolean {
  if (payload === null || payload === undefined) {
    return false;
  }

  if (!path || typeof path !== 'string') {
    return false;
  }

  const segments = parseFieldPath(path);
  
  if (segments.length === 0) {
    return false;
  }

  let current: unknown = payload;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const isLastSegment = i === segments.length - 1;

    // Handle null/undefined intermediate values
    if (current === null || current === undefined) {
      return false;
    }

    if (typeof segment === 'number') {
      // Array index access
      if (!Array.isArray(current)) {
        return false;
      }
      if (segment < 0 || segment >= current.length) {
        return false;
      }
      current = current[segment];
    } else {
      // Property access
      if (typeof current !== 'object' || current === null) {
        return false;
      }
      const obj = current as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(obj, segment)) {
        return false;
      }
      current = obj[segment];
    }
  }

  return true;
}
