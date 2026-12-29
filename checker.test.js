'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, defaults, validate, exportValid, limits } = require('./checker.js');
const sample = require('./sample.js');

function check(source, customize = () => {}) {
  const { headers, rows } = parse(source);
  const rules = defaults(headers);
  customize(rules);
  return validate(rows, rules);
}

test('the warehouse walkthrough clears six flagged lines with five edits', () => {
  const { headers, rows } = parse(sample);
  const rules = defaults(headers);
  const flagged = () => validate(rows, rules).filter(row => row.issues.length).map(row => row.line);
  assert.equal(rows.length, 48);
  assert.deepEqual(flagged(), [6, 13, 20, 29, 37, 44]);
  for (const [line, column, value] of [
    [37, 'SKU', 'WH-1036'], [6, 'Bin', 'A-05'], [13, 'Quantity', '10'],
    [29, 'Unit price', '3.95'], [44, 'Unit price', '4.50']
  ]) {
    rows.find(row => row.line === line).cells[headers.indexOf(column)] = value;
  }
  assert.deepEqual(flagged(), []);
  assert.equal(parse(exportValid(headers, validate(rows, rules))).rows.length, 48);
});

test('detects delimiters outside quoted headers and keeps escaped quotes', () => {
  for (const separator of [',', ';', '\t', '|']) {
    const data = parse('"name,,,;;||"' + separator + 'qty\r\n"large ""coil"""' + separator + '0');
    assert.equal(data.separator, separator);
    assert.deepEqual(data.rows[0].cells, ['large "coil"', '0']);
  }
});

test('manual delimiter overrides a tie in the header', () => {
  const data = parse('size, mm;qty\n10;2', ';');
  assert.deepEqual(data.headers, ['size, mm', 'qty']);
  assert.throws(() => parse('a\nb', ':'), /delimiter/);
});

test('BOM, blank lines and embedded newlines preserve physical start lines', () => {
  const data = parse('\uFEFF\r\nid,note\r1,"a\r\nb"\n\n2,\r3,""');
  assert.deepEqual(data.rows, [
    { line: 3, cells: ['1', 'a\nb'] },
    { line: 6, cells: ['2', ''] },
    { line: 7, cells: ['3', ''] }
  ]);
});

test('keeps quoted empty records and whitespace-only values for review', () => {
  assert.deepEqual(check('title\n""\n\n  \n').map(row => row.issues[0].kind), ['missing', 'missing']);
  assert.deepEqual(parse('name,qty\n,').rows[0].cells, ['', '']);
});

test('rejects ambiguous headers, empty input, null bytes and missing data', () => {
  for (const source of ['', '\n', 'a,b\n', 'a,\nx,y', 'SKU, sku \nx,y', 'a\nb\0']) {
    assert.throws(() => parse(source));
  }
});

test('syntax errors identify the source line and do not silently discard fields', () => {
  assert.throws(() => parse('a,b\n1,"2\n3"\n4'), /Line 4: expected 2 fields, found 1/);
  assert.throws(() => parse('a,b\n1,2,'), /Line 2: expected 2 fields, found 3/);
  assert.throws(() => parse('a\n"b\nc'), /Line 2: missing a closing quote/);
  assert.throws(() => parse('a\n"b"c'), /Line 2: unexpected text/);
  assert.throws(() => parse('a\nb"c'), /Line 2: unexpected quote/);
});

test('accepts exact field, row and column limits and rejects one over', () => {
  const columns = size => Array.from({ length: size }, (_, i) => i).join(',');
  const wide = n => columns(n) + '\n' + columns(n);
  assert.equal(parse(wide(48)).headers.length, 48);
  assert.throws(() => parse(wide(49)), /48 columns/);
  assert.equal(parse('a\n' + 'x\n'.repeat(10000)).rows.length, 10000);
  assert.throws(() => parse('a\n' + 'x\n'.repeat(10001)), /10,000/);
  assert.equal(parse('a\n' + 'x'.repeat(4096)).rows.length, 1);
  assert.throws(() => parse('a\n' + 'x'.repeat(4097)), /4,096/);
});

test('measures the input limit in UTF-8 bytes', () => {
  const exact = 'a\n' + ('é'.repeat(2047) + 'x\n').repeat(511) + 'a'.repeat(4094);
  assert.equal(Buffer.byteLength(exact), limits.bytes);
  assert.equal(parse(exact).rows.length, 512);
  assert.throws(() => parse(exact + 'x'), /2 MiB/);
});

test('detects all duplicate participants after trimming, preserving case and leading zeros', () => {
  const rows = check('SKU\n A \nA\na\n01\n1\nA\n""\n""');
  assert.deepEqual(rows.map(row => row.issues[0]?.kind ?? null),
    ['duplicate', 'duplicate', null, null, null, 'duplicate', 'missing', 'missing']);
  assert.match(rows[1].issues[0].message, /line 2 and 1 more/);
});

test('a key stays mandatory when optional fields are allowed', () => {
  const [row] = check('ID,quantity\n,', rules => rules.columns.forEach(col => col.required = false));
  assert.deepEqual(row.issues.map(issue => issue.column), [0]);
});

test('numbers are checked as complete strings and zero is valid', () => {
  const rows = check('Qty,unit_price\n0,0.00\n-1,1e2\n2.3,12x\n1,4..50\n003, 5.25 \n10,NaN\n+,Infinity');
  assert.deepEqual(rows.map(row => row.issues.length), [0, 2, 2, 1, 0, 1, 2]);
});

test('custom formats and keys can be changed or disabled', () => {
  const rows = check('id,offset\nx,-1.25\nx,+2\nx,.5', rules => {
    rules.key = -1;
    rules.columns[1].type = 'decimal';
  });
  assert.deepEqual(rows.map(row => row.issues.length), [0, 0, 1]);
});

test('a key edit resolves both duplicate flags and leaves independent issues intact', () => {
  const { headers, rows } = parse('SKU,quantity\nx,0\nx,abc');
  const rules = defaults(headers);
  assert.deepEqual(validate(rows, rules).map(row => row.issues.length), [1, 2]);
  rows[0].cells[0] = 'y';
  assert.deepEqual(validate(rows, rules).map(row => row.issues.length), [0, 1]);
});

test('export round trip keeps valid rows in order, with quotes and embedded separators', () => {
  const { headers, rows } = parse('id;note\n001;"a,b""c"\n2;\n3;"a\nb"');
  const csv = exportValid(headers, validate(rows, defaults(headers)));
  assert.ok(csv.startsWith('\uFEFF"id","note"\r\n'));
  assert.deepEqual(parse(csv).rows.map(row => row.cells), [rows[0].cells, rows[2].cells]);
  assert.throws(() => exportValid(['a'], check('a\n""')), /Resolve/);
});

test('export guards headers, leading whitespace, control marks and full-width formula starters', () => {
  const risky = ['=1+1', '+2', '-3', '@sum', '  =4', '\ttext', '\nleading', '\u200b@x', '＝5', '＋2', '－3', '＠x'];
  const data = risky.map(value => ({ cells: [value], issues: [] }));
  const output = parse(exportValid(['=header'], data));
  assert.deepEqual(output.headers, ["'=header"]);
  assert.deepEqual(output.rows.map(row => row.cells[0]), risky.map(value => "'" + value));
  assert.equal(data[0].cells[0], '=1+1');
});
