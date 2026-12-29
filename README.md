# Rowcheck

Rowcheck is a local CSV reviewer for small imports. Find missing values, invalid numbers and duplicate keys, fix records in place, then download the rows that pass your rules.

**Open [rowcheck.html](./rowcheck.html) in a modern browser.** Download the file first if you're viewing it on GitHub. It runs offline without a server, an account or a package install. The included warehouse inventory is fictional.

## Try a stock review

1. Start with the sample. **42 of 48 rows** pass. Each colored block represents a row in file order. Select a block to jump to it, or select a label below the map to filter the table.
2. Choose **Duplicate key**. The hinges on line 20 and the hinge pins on line 37 both use `WH-1019`. Use the pencil on line 37, change its SKU to `WH-1036` and save. Both rows now pass.
3. Choose **Needs review**. Enter bin `A-05` on line 6 and quantity `10` on line 13. Set the unit prices on lines 29 and 44 to `3.95` and `4.50` respectively.
4. Select **Export valid rows**. The download contains all 48 records in their original order. You can also export earlier to omit unresolved records. Search, pagination and filters never limit the export.

## Check your own file

Use **Import CSV** to open or drop a UTF-8 file, or paste delimited text. The first nonempty record supplies the column names. Automatic detection counts commas, semicolons, tabs and pipes outside quotes in the header, in that order for ties. Pick a delimiter manually if the header is ambiguous.

Open **Validation rules** to review the defaults before exporting.

- Every column starts as required. Make individual columns optional to allow blanks.
- The first column named `SKU` or `ID` becomes the unique key, if present. Choose any other column or turn off uniqueness. Keys must be present. Comparisons ignore surrounding whitespace and preserve case and leading zeros. All copies of a duplicate are flagged.
- `Qty`, `Quantity`, `Stock` and `Count` start as nonnegative whole numbers. `Price`, `Cost` and their unit variants such as `unit_price` start as nonnegative decimals. Header matching ignores case. Other columns start as text.
- Numeric checks validate spelling. Use digits and a decimal point with digits on both sides for fractions. The signed decimal rule also permits a leading plus or minus. Currency symbols, grouping separators and exponents fail. There are no range or precision checks.

The map shows up to 48 blocks. For larger inputs, each block shows the first issue in a group, or green if the whole group passes. Use the left and right arrows to move between blocks. Counts below the map include each row once per issue category, so a row can contribute to more than one count. The editor explains every flagged field.

## File handling and limits

- Maximum input size is 2 MiB, with 10,000 data rows, 48 columns and 4,096 UTF-16 code units per field. Processing happens in memory on the browser's main thread.
- Use double quotes for fields containing the delimiter or line breaks. Write a literal quote twice inside a quoted field. Blank physical lines outside quoted fields are skipped. Malformed quotes, uneven rows and blank or repeated column names stop the import. The previous review stays available.
- Source lines start at 1 and include the header, skipped lines and multiline fields. Edits preserve the original line references. Header names are trimmed. Line endings inside fields become LF.
- Data stays in the current tab. Rowcheck has no network calls, analytics or persistent storage. Reloading or importing another file discards the current edits and rules. The original file is never overwritten.

## Spreadsheet export

The download is comma-separated UTF-8 with a byte order mark, CRLF record endings and every field quoted. Embedded quotes are doubled. Rowcheck prefixes a single apostrophe to potential formula starters in headers and cells, including `=`, `+`, `-` and `@` after whitespace or invisible control marks, their full-width variants, and initial tabs or line breaks.

This precaution also changes signed numbers and may show a visible apostrophe. CSV cannot specify spreadsheet cell types. For untrusted input, use the spreadsheet's import dialog, select comma as the delimiter and import columns as text. Check identifiers and signed values before using them elsewhere.

## Develop and test

Use Node.js 22 or newer. All commands run from this directory with no third-party dependencies.

```sh
node --test checker.test.js
node build.mjs
```

Open `index.html` directly to work on the source version. The build inlines `styles.css`, `checker.js`, `sample.js` and `app.js` into `rowcheck.html` using normalized line endings and no timestamps. Run it again after editing the sources.

The tests cover the sample walkthrough, parser boundaries, physical line numbers, numeric formats, duplicate groups, revalidation and guarded CSV export.

## Project note

This is a personal portfolio project. AI assistance was used for the interface, implementation, tests and documentation.
