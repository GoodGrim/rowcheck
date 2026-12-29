'use strict';

const Rowcheck = (() => {
  const limits = { bytes: 2 * 1024 * 1024, rows: 10000, columns: 48, field: 4096 };
  const delimiters = { ',': 'Comma', ';': 'Semicolon', '\t': 'Tab', '|': 'Pipe' };
  const types = {
    text: 'Text',
    whole: 'Whole number ≥ 0',
    price: 'Decimal ≥ 0',
    decimal: 'Signed decimal'
  };

  function detectDelimiter(source) {
    const counts = new Map(Object.keys(delimiters).map(key => [key, 0]));
    let quoted = false;
    for (const char of source) {
      if (char === '"') quoted = !quoted;
      if (quoted) continue;
      if (char === '\n') break;
      if (counts.has(char)) counts.set(char, counts.get(char) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }

  function parse(source, delimiter = 'auto') {
    if (new TextEncoder().encode(source).length > limits.bytes)
      throw new Error('Choose a file or paste a sample up to 2 MiB.');
    if (source.includes('\0')) throw new Error('Use plain UTF-8 text without null characters.');
    const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const text = normalized.replace(/^\n+/, '');
    if (!text) throw new Error('Add a header and at least one data row.');
    const separator = delimiter === 'auto' ? detectDelimiter(text) : delimiter;
    if (!Object.hasOwn(delimiters, separator)) throw new Error('Unsupported delimiter.');

    const rows = [];
    let headers;
    let line = 1 + normalized.length - text.length;
    let start = line;
    let fields = [];
    let value = '';
    let quoted = false;
    let closed = false;

    function endField() {
      if (fields.length >= limits.columns) throw new Error('Use at most 48 columns.');
      if (value.length > limits.field) throw new Error('Line ' + start + ': a field exceeds 4,096 characters.');
      fields.push(value);
      value = '';
      closed = false;
    }

    function endRow() {
      if (!headers) {
        headers = fields.map(s => s.trim());
        if (headers.includes('')) throw new Error('Give every column a name.');
        if (new Set(headers.map(s => s.toLowerCase())).size !== headers.length)
          throw new Error('Column names must be unique. Check the header.');
      } else {
        if (fields.length !== headers.length)
          throw new Error('Line ' + start + ': expected ' + headers.length + ' fields, found ' + fields.length + '. Check the delimiter and quotes.');
        if (rows.length >= limits.rows) throw new Error('Use at most 10,000 data rows.');
        rows.push({ line: start, cells: fields });
      }
      fields = [];
    }

    // Only a delimiter, a record ending or EOF may follow a closing quote.
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          value += '"';
          i++;
        } else if (char === '"') {
          quoted = false;
          closed = true;
        } else {
          value += char;
          if (char === '\n') line++;
        }
      } else if (char === separator) endField();
      else if (char === '\n') {
        if (fields.length || value || closed) {
          endField();
          endRow();
        }
        start = ++line;
      } else if (closed) throw new Error('Line ' + line + ': unexpected text after a closing quote.');
      else if (char === '"') {
        if (value) throw new Error('Line ' + line + ': unexpected quote. Quote the entire field.');
        quoted = true;
      } else value += char;
    }
    if (quoted) throw new Error('Line ' + start + ': missing a closing quote.');
    if (fields.length || value || closed) {
      endField();
      endRow();
    }
    if (!rows.length) throw new Error('Add at least one data row below the header.');
    return { headers, rows, separator };
  }

  function defaults(headers) {
    return {
      key: headers.findIndex(s => /^(sku|id)$/i.test(s)),
      columns: headers.map(name => ({
        required: true,
        type: /^(qty|quantity|stock|count)$/i.test(name) ? 'whole' :
          /^(unit[ _-]?)?(price|cost)$/i.test(name) ? 'price' : 'text'
      }))
    };
  }

  const patterns = {
    whole: /^\d+$/,
    price: /^\d+(?:\.\d+)?$/,
    decimal: /^[+-]?\d+(?:\.\d+)?$/
  };

  function validate(rows, { key, columns }) {
    const groups = new Map();
    if (key >= 0) {
      for (const row of rows) {
        const id = row.cells[key].trim();
        if (!id) continue;
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(row.line);
      }
    }
    return rows.map(row => {
      const issues = [];
      row.cells.forEach((raw, column) => {
        const value = raw.trim();
        const rule = columns[column];
        if (!value) {
          if (rule.required || column === key)
            issues.push({ column, kind: 'missing', message: 'Enter a value for this required field.' });
          return;
        }
        if (rule.type !== 'text' && !patterns[rule.type].test(value))
          issues.push({ column, kind: 'number', message: {
            whole: 'Use only digits, like 0 or 24.',
            price: 'Use a nonnegative number, like 12.50.',
            decimal: 'Use a number, like 12 or -3.50.'
          }[rule.type] });
        if (column === key && groups.get(value).length > 1) {
          const lines = groups.get(value);
          const other = lines[0] === row.line ? lines[1] : lines[0];
          issues.push({ column, kind: 'duplicate', message: 'This key also appears on line ' + other +
            (lines.length > 2 ? ' and ' + (lines.length - 2) + ' more' : '') + '. Use a unique value.' });
        }
      });
      return { ...row, issues };
    });
  }

  // Check the first meaningful character even after control or format marks.
  function protect(value) {
    return /^(?:[\t\r\n]|[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠])/u.test(value) ? "'" + value : value;
  }

  function exportValid(headers, checked) {
    const valid = checked.filter(row => !row.issues.length);
    if (!valid.length) throw new Error('Resolve at least one row before exporting.');
    const record = cells => cells.map(value => '"' + protect(value).replaceAll('"', '""') + '"').join(',');
    return '\uFEFF' + [record(headers), ...valid.map(row => record(row.cells))].join('\r\n') + '\r\n';
  }

  return { parse, defaults, validate, exportValid, limits, delimiters, types };
})();

if (typeof module !== 'undefined') module.exports = Rowcheck;
