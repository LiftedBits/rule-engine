import {
  getAvailableModifiers,
  getModifier,
  hasModifier,
  dateFormatModifier,
  sumArrayModifier,
  toStringModifier,
  toNumberModifier,
  concatenateModifier,
} from './modifiers';

describe('Modifier Registry', () => {
  describe('getAvailableModifiers', () => {
    it('should return all registered modifiers', () => {
      const modifiers = getAvailableModifiers();
      expect(modifiers.length).toBeGreaterThanOrEqual(5);
      const ids = modifiers.map(m => m.id);
      expect(ids).toContain('dateFormat');
      expect(ids).toContain('sumArray');
      expect(ids).toContain('toString');
      expect(ids).toContain('toNumber');
      expect(ids).toContain('concatenate');
    });
  });

  describe('getModifier', () => {
    it('should return modifier by id', () => {
      const modifier = getModifier('dateFormat');
      expect(modifier).toBeDefined();
      expect(modifier?.id).toBe('dateFormat');
    });

    it('should return undefined for unknown id', () => {
      const modifier = getModifier('unknown');
      expect(modifier).toBeUndefined();
    });
  });

  describe('hasModifier', () => {
    it('should return true for existing modifier', () => {
      expect(hasModifier('dateFormat')).toBe(true);
    });

    it('should return false for non-existing modifier', () => {
      expect(hasModifier('unknown')).toBe(false);
    });
  });
});

describe('dateFormat Modifier', () => {
  it('should format date string to YYYY-MM-DD', () => {
    const result = dateFormatModifier.execute('2024-03-15T10:30:00Z', { format: 'YYYY-MM-DD' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('2024-03-15');
    }
  });

  it('should format date string to MM/DD/YYYY', () => {
    const result = dateFormatModifier.execute('2024-03-15T10:30:00Z', { format: 'MM/DD/YYYY' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('03/15/2024');
    }
  });

  it('should handle timestamp input', () => {
    const timestamp = new Date('2024-03-15T10:30:00Z').getTime();
    const result = dateFormatModifier.execute(timestamp, { format: 'YYYY-MM-DD' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('2024-03-15');
    }
  });

  it('should return error for missing format parameter', () => {
    const result = dateFormatModifier.execute('2024-03-15', {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Missing required parameter');
    }
  });

  it('should return error for invalid date', () => {
    const result = dateFormatModifier.execute('not-a-date', { format: 'YYYY-MM-DD' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Invalid date');
    }
  });

  it('should return error for null input', () => {
    const result = dateFormatModifier.execute(null, { format: 'YYYY-MM-DD' });
    expect(result.success).toBe(false);
  });
});

describe('sumArray Modifier', () => {
  it('should sum array of numbers', () => {
    const result = sumArrayModifier.execute([1, 2, 3, 4, 5], {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(15);
    }
  });

  it('should sum field from array of objects', () => {
    const data = [
      { price: 10 },
      { price: 20 },
      { price: 30 },
    ];
    const result = sumArrayModifier.execute(data, { fieldPath: 'price' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(60);
    }
  });

  it('should handle nested field path', () => {
    const data = [
      { item: { price: 10 } },
      { item: { price: 20 } },
    ];
    const result = sumArrayModifier.execute(data, { fieldPath: 'item.price' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(30);
    }
  });

  it('should return error for non-array input', () => {
    const result = sumArrayModifier.execute('not-an-array', {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Expected array');
    }
  });

  it('should return error for non-numeric values', () => {
    const result = sumArrayModifier.execute(['a', 'b'], {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('not a number');
    }
  });

  it('should return 0 for empty array', () => {
    const result = sumArrayModifier.execute([], {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(0);
    }
  });
});

describe('toString Modifier', () => {
  it('should convert number to string', () => {
    const result = toStringModifier.execute(42, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('42');
    }
  });

  it('should convert boolean to string', () => {
    const result = toStringModifier.execute(true, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('true');
    }
  });

  it('should convert object to JSON string', () => {
    const result = toStringModifier.execute({ a: 1 }, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('{"a":1}');
    }
  });

  it('should handle null', () => {
    const result = toStringModifier.execute(null, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('null');
    }
  });

  it('should handle undefined', () => {
    const result = toStringModifier.execute(undefined, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('undefined');
    }
  });
});

describe('toNumber Modifier', () => {
  it('should convert string to number', () => {
    const result = toNumberModifier.execute('42', {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(42);
    }
  });

  it('should convert decimal string to number', () => {
    const result = toNumberModifier.execute('3.14', {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(3.14);
    }
  });

  it('should pass through number input', () => {
    const result = toNumberModifier.execute(42, {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe(42);
    }
  });

  it('should return error for non-numeric string', () => {
    const result = toNumberModifier.execute('not-a-number', {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Cannot convert');
    }
  });

  it('should return error for null input', () => {
    const result = toNumberModifier.execute(null, {});
    expect(result.success).toBe(false);
  });
});

describe('concatenate Modifier', () => {
  it('should concatenate with prefix', () => {
    const result = concatenateModifier.execute('world', { prefix: 'hello ' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('hello world');
    }
  });

  it('should concatenate with suffix', () => {
    const result = concatenateModifier.execute('hello', { suffix: ' world' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('hello world');
    }
  });

  it('should concatenate with prefix and suffix', () => {
    const result = concatenateModifier.execute('middle', { prefix: 'start', suffix: 'end' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('startmiddleend');
    }
  });

  it('should use separator', () => {
    const result = concatenateModifier.execute('middle', { prefix: 'start', suffix: 'end', separator: '-' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('start-middle-end');
    }
  });

  it('should return input unchanged with no params', () => {
    const result = concatenateModifier.execute('hello', {});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.value).toBe('hello');
    }
  });

  it('should return error for non-string input', () => {
    const result = concatenateModifier.execute(42, { prefix: 'test' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('Expected string');
    }
  });

  it('should return error for null input', () => {
    const result = concatenateModifier.execute(null, {});
    expect(result.success).toBe(false);
  });
});

describe('Modifier Interface Conformance', () => {
  const modifiers = getAvailableModifiers();

  it.each(modifiers.map(m => [m.id, m]))('modifier %s has all required fields', (_, modifier) => {
    expect(modifier.id).toBeDefined();
    expect(typeof modifier.id).toBe('string');
    expect(modifier.name).toBeDefined();
    expect(typeof modifier.name).toBe('string');
    expect(modifier.description).toBeDefined();
    expect(typeof modifier.description).toBe('string');
    expect(modifier.inputType).toBeDefined();
    expect(['string', 'number', 'boolean', 'object', 'array']).toContain(modifier.inputType);
    expect(modifier.outputType).toBeDefined();
    expect(['string', 'number', 'boolean', 'object', 'array']).toContain(modifier.outputType);
    expect(Array.isArray(modifier.parameters)).toBe(true);
    expect(typeof modifier.execute).toBe('function');
  });
});
