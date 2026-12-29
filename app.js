'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const icons = {
    upload: 'M12 15V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
    download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.01',
    sliders: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
    filter: 'M3 5h18M6 12h12M9 19h6',
    edit: 'm15 5 4 4M4 16 16 4q2-2 4 0t0 4L8 20l-5 1Z',
    left: 'm15 6-6 6 6 6',
    right: 'm9 6 6 6-6 6',
    close: 'M6 6l12 12M6 18 18 6',
    shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM9 12l2 2 4-4',
    valid: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
    missing: 'M9 3h6m4 0q2 0 2 2m0 4v6m0 4q0 2-2 2m-4 0H9m-4 0q-2 0-2-2m0-4V9m0-4q0-2 2-2',
    number: 'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
    duplicate: 'M8 10q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2ZM15 4q0-1-2-1H5q-2 0-2 2v8q0 2 1 2'
  };
  const labels = { valid: 'Valid', missing: 'Missing value', number: 'Invalid number', duplicate: 'Duplicate key' };
  const pageSize = 10;
  const modal = $('modal');
  let csv, rules, records, validCount, view, page, highlight, fileName;
  let importSession = 0;

  function make(tag, className = '', text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('icon');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }

  function button(text, className, action) {
    const el = make('button', className, text);
    el.type = 'button';
    el.onclick = action;
    return el;
  }

  function select(options, current, label) {
    const el = make('select');
    el.setAttribute('aria-label', label);
    for (const [value, text] of options) el.add(new Option(text, value));
    el.value = current;
    return el;
  }

  function load(text, name, delimiter) {
    csv = Rowcheck.parse(text, delimiter);
    rules = Rowcheck.defaults(csv.headers);
    fileName = name || 'warehouse_stock.csv';
    $('filename').textContent = fileName;
    $('filename').title = fileName;
    $('sample').hidden = Boolean(name);
    $('metadata').textContent = [
      csv.rows.length + (csv.rows.length === 1 ? ' row' : ' rows'),
      csv.headers.length + (csv.headers.length === 1 ? ' column' : ' columns'),
      Rowcheck.delimiters[csv.separator] + ' delimiter'
    ].join('   ·   ');
    resetFilters();
    check();
    setView(validCount === records.length ? 'all' : 'issues');
  }

  function resetFilters() {
    $('kind').value = '';
    $('query').value = '';
    highlight = null;
    page = 0;
  }

  function setView(next, kind = '') {
    resetFilters();
    view = next;
    $('kind').value = kind;
    renderTable();
  }

  function check() {
    records = Rowcheck.validate(csv.rows, rules);
    validCount = records.filter(r => !r.issues.length).length;
    $('export').disabled = !validCount;
    $('export').title = validCount ? 'Export all valid records as CSV' : 'No valid rows to export';
    $('total').replaceChildren(make('strong', '', String(validCount)), ' of ' + records.length +
      (records.length === 1 ? ' row valid' : ' rows valid'));
    const legend = $('legend');
    legend.replaceChildren();
    for (const [kind, label] of Object.entries(labels)) {
      const count = kind === 'valid' ? validCount :
        records.filter(row => row.issues.some(issue => issue.kind === kind)).length;
      const item = button('', 'legend-item ' + kind, () => {
        if (kind === 'valid') setView('valid');
        else setView('issues', kind);
      });
      item.append(make('span', 'dot'), label, make('b', '', count));
      item.disabled = count === 0;
      legend.append(item);
    }
    renderMap();
  }

  function renderMap() {
    const map = $('map');
    map.replaceChildren();
    const size = Math.min(48, records.length);
    for (let i = 0; i < size; i++) {
      const start = Math.floor(i * records.length / size);
      const group = records.slice(start, Math.floor((i + 1) * records.length / size));
      const target = group.find(row => row.issues.length) || group[0];
      const kind = target.issues[0]?.kind || 'valid';
      const block = button('', kind, () => {
        resetFilters();
        view = 'all';
        page = Math.floor(records.indexOf(target) / pageSize);
        highlight = target.line;
        renderTable();
        const selected = $('body').querySelector('.selected');
        selected.querySelector('button').focus({ preventScroll: true });
        selected.scrollIntoView({ block: 'nearest' });
      });
      block.title = group.length === 1 ? 'Line ' + target.line + ' · ' + labels[kind] :
        'Lines ' + group[0].line + '–' + group.at(-1).line + ' · ' +
        group.filter(row => row.issues.length).length + ' flagged';
      block.setAttribute('aria-label', block.title);
      block.tabIndex = i ? -1 : 0;
      block.onkeydown = event => {
        const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: size - 1 }[event.key];
        if (next === undefined || !map.children[next]) return;
        event.preventDefault();
        block.tabIndex = -1;
        map.children[next].tabIndex = 0;
        map.children[next].focus();
      };
      map.append(block);
    }
    map.style.setProperty('--blocks', size);
    map.style.setProperty('--compact', size > 24 ? Math.ceil(size / 2) : size);
  }

  function renderTable() {
    const tabs = $('views');
    const focus = document.activeElement;
    const activeIndex = [...tabs.children].indexOf(focus);
    tabs.replaceChildren();
    for (const [id, label, count] of [
      ['issues', 'Needs review', records.length - validCount],
      ['all', 'All rows', records.length],
      ['valid', 'Valid', validCount]
    ]) {
      const tab = button(label, 'tab', () => setView(id));
      tab.append(make('span', '', count));
      tab.setAttribute('aria-pressed', view === id);
      tabs.append(tab);
    }
    if (activeIndex >= 0) tabs.children[activeIndex].focus();
    $('kind').options[0].text = view === 'issues' ? 'All issues' : 'Filter by issue';
    const kind = $('kind').value;
    const term = $('query').value.trim().toLowerCase();
    const items = records.filter(row =>
      (view === 'all' || (view === 'valid' ? !row.issues.length : row.issues.length > 0)) &&
      (!kind || row.issues.some(issue => issue.kind === kind)) &&
      (!term || row.cells.some(cell => cell.toLowerCase().includes(term)))
    );
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    page = Math.min(page, pages - 1);
    const start = page * pageSize;
    const end = Math.min(start + pageSize, items.length);
    $('range').textContent = (end ? (start + 1) + '–' + end + ' of ' : '') + items.length +
      (items.length === 1 ? ' row' : ' rows');
    $('page').textContent = (page + 1) + ' / ' + pages;
    $('prev').disabled = page === 0;
    $('next').disabled = page === pages - 1;
    $('empty').hidden = !!items.length;
    const clear = view === 'issues' && validCount === records.length;
    $('empty').querySelector('h2').textContent = clear ? 'All rows are valid' : 'No matching rows';
    $('empty').querySelector('p').textContent = clear ? 'Your CSV is ready to export.' : 'Try a different search or filter.';
    const head = make('tr');
    head.append(make('th', 'line', 'Line'));
    csv.headers.forEach((name, column) => {
      const cell = make('th', rules.columns[column].type === 'text' ? '' : 'numeric', name);
      cell.title = name;
      head.append(cell);
    });
    head.append(make('th', 'status', 'Status'), make('th', 'action', 'Edit'));
    $('head').replaceChildren(head);
    $('body').replaceChildren(...items.slice(start, end).map(renderRow));
  }

  function renderRow(row) {
    const tr = make('tr', row.line === highlight ? 'selected' : '');
    tr.append(make('td', 'line', row.line));
    row.cells.forEach((value, column) => {
      const issue = row.issues.find(item => item.column === column);
      const cell = make('td', 'cell' + (rules.columns[column].type === 'text' ? '' : ' numeric'));
      cell.dataset.label = csv.headers[column];
      const content = make('span', issue ? 'flag ' + issue.kind : '',
        value.trim() ? value : issue ? 'Empty' : '—');
      content.title = issue ? issue.message : value;
      cell.append(content);
      tr.append(cell);
    });
    const status = make('td', 'status');
    const kind = $('kind').value || row.issues[0]?.kind || 'valid';
    const badge = make('span', 'badge ' + kind, labels[kind]);
    badge.prepend(icon(kind));
    status.append(badge);
    if (row.issues.length > 1) status.append(' +' + (row.issues.length - 1));
    status.title = row.issues.map(issue => csv.headers[issue.column] + ' · ' + issue.message).join('\n');
    const edit = button('', 'small', () => openEditor(row));
    edit.append(icon('edit'));
    edit.title = 'Edit line ' + row.line;
    edit.setAttribute('aria-label', edit.title);
    const action = make('td', 'action');
    action.append(edit);
    tr.append(status, action);
    return tr;
  }

  function showDialog(title, submit, onSubmit, template) {
    $('title').textContent = title;
    $('confirm').textContent = submit;
    $('confirm').disabled = false;
    $('cancel').hidden = !onSubmit;
    $('error').hidden = true;
    $('content').replaceChildren();
    if (template) {
      $('content').append($(template + '-template').content.cloneNode(true));
      $('content').querySelectorAll('[data-icon]').forEach(el => el.prepend(icon(el.dataset.icon)));
    }
    $('form').onsubmit = event => {
      event.preventDefault();
      if (onSubmit) onSubmit();
      else modal.close();
    };
    modal.showModal();
    $('content').scrollTop = 0;
  }

  function openEditor(row) {
    const inputs = [];
    showDialog('Edit line ' + row.line, 'Save changes', () => {
      const original = csv.rows.find(r => r.line === row.line);
      original.cells = inputs.map(el => el.value);
      modal.close();
      check();
      renderTable();
    });
    $('content').append(make('p', '', 'Saving rechecks the entire file. Source line numbers stay the same.'));
    row.cells.forEach((value, column) => {
      const label = make('label', 'field', csv.headers[column]);
      const input = make('textarea');
      input.value = value;
      input.maxLength = Rowcheck.limits.field;
      input.rows = value.includes('\n') || value.length > 50 ? 3 : 1;
      input.spellcheck = false;
      label.append(input);
      for (const issue of row.issues.filter(issue => issue.column === column)) {
        input.setAttribute('aria-invalid', 'true');
        label.append(make('small', 'hint ' + issue.kind, issue.message));
      }
      inputs.push(input);
      $('content').append(label);
    });
    inputs[row.issues[0]?.column ?? 0].focus();
  }

  function openRules() {
    const fields = [];
    const key = select([[-1, 'No unique key'], ...csv.headers.entries()], rules.key, 'Unique key');
    showDialog('Validation rules', 'Apply rules', () => {
      rules = {
        key: Number(key.value),
        columns: fields.map(({ required, type }) => ({ required: required.checked, type: type.value }))
      };
      modal.close();
      check();
      setView(validCount === records.length ? 'all' : 'issues');
    });
    const label = make('label', 'field', 'Unique key');
    label.append(key);
    $('content').append(label, make('p', '', 'Keys are required and case-sensitive. Spaces at the edges are ignored. Every row sharing a key is flagged.'));
    const head = make('div', 'rule-row rule-head');
    for (const title of ['Column', 'Required', 'Format']) head.append(make('span', '', title));
    $('content').append(head);
    csv.headers.forEach((name, index) => {
      const row = make('div', 'rule-row');
      const required = make('input');
      required.type = 'checkbox';
      required.setAttribute('aria-label', 'Require ' + name);
      const type = select(Object.entries(Rowcheck.types), rules.columns[index].type, 'Format for ' + name);
      fields.push({ required, type, original: rules.columns[index].required });
      required.onchange = () => { fields[index].original = required.checked; };
      row.append(make('span', '', name), required, type);
      $('content').append(row);
    });
    key.onchange = () => fields.forEach((field, index) => {
      field.required.disabled = index === Number(key.value);
      field.required.checked = field.required.disabled || field.original;
    });
    key.onchange();
  }

  function showError(message) {
    $('error').textContent = message;
    $('error').hidden = false;
  }

  function openImport() {
    const session = ++importSession;
    let file, paste = false;
    showDialog('Import CSV', 'Check rows', async () => {
      if (!paste && !file) return showError('Choose a file first, or switch to Paste data.');
      if (!paste && file.size > Rowcheck.limits.bytes) return showError('Choose a file up to 2 MiB.');
      $('confirm').disabled = true;
      const delimiter = $('delimiter').value;
      const name = paste ? 'pasted_data.csv' : file.name;
      try {
        const text = paste ? $('paste').value :
          new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        if (session !== importSession || !modal.open) return;
        load(text, name, delimiter === 'tab' ? '\t' : delimiter);
        modal.close();
      } catch (error) {
        if (session !== importSession) return;
        showError(error instanceof TypeError ? 'Unable to decode this file. Save it as UTF-8.' : error.message);
        $('confirm').disabled = false;
      }
    }, 'import');
    function switchMode(usePaste) {
      paste = usePaste;
      $('from-text').setAttribute('aria-pressed', paste);
      $('from-file').setAttribute('aria-pressed', !paste);
      $('paste').hidden = !paste;
      $('drop').hidden = paste;
      $('error').hidden = true;
      if (paste) $('paste').focus();
    }
    function choose(next) {
      file = next;
      $('chosen').textContent = file?.name || 'Choose a file or drop it here';
      $('error').hidden = true;
    }
    $('from-text').onclick = () => switchMode(true);
    $('from-file').onclick = () => switchMode(false);
    $('file').onchange = event => choose(event.target.files[0]);
    $('drop').ondragover = event => {
      event.preventDefault();
      $('drop').classList.add('over');
    };
    $('drop').ondragleave = () => $('drop').classList.remove('over');
    $('drop').ondrop = event => {
      event.preventDefault();
      $('drop').classList.remove('over');
      choose(event.dataTransfer.files[0]);
    };
    $('restore').onclick = () => {
      ++importSession;
      load(sampleCSV);
      modal.close();
    };
  }

  function download() {
    const data = Rowcheck.exportValid(csv.headers, records);
    const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' }));
    const link = make('a');
    link.href = url;
    link.download = fileName.replace(/\.(csv|tsv|txt)$/i, '') + '-valid.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  document.querySelectorAll('[data-icon]').forEach(el => el.prepend(icon(el.dataset.icon)));
  $('guide').onclick = () => showDialog('Quick guide', 'Got it', null, 'guide');
  $('import').onclick = openImport;
  $('export').onclick = download;
  $('rules').onclick = openRules;
  $('close').onclick = $('cancel').onclick = () => modal.close();
  modal.onclose = () => { ++importSession; };
  $('reset').onclick = () => setView('all');
  $('prev').onclick = () => { page--; renderTable(); };
  $('next').onclick = () => { page++; renderTable(); };
  $('kind').onchange = () => {
    view = 'issues';
    page = 0;
    renderTable();
  };
  $('query').oninput = () => { page = 0; renderTable(); };
  load(sampleCSV);
})();
