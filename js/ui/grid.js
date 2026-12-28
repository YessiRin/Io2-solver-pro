/**
 * Componente reutilizable de cuadrícula editable estilo Excel:
 * - Pegado directo desde Excel / Google Sheets (Ctrl+V con tabuladores y saltos de línea)
 * - Navegación vertical con Enter y flechas
 * - Exportación compatible con Microsoft Excel (.xls UTF-8) y CSV
 */
(function (global) {
  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderGrid(container, { columns, rows, onChange, onDeleteRow = null, onAddRows = null, rowLabels = null, minWidth = '100%' }) {
    const wrap = document.createElement('div');
    wrap.className = 'excel-wrap';

    const table = document.createElement('table');
    table.className = 'excel-table';
    table.style.minWidth = minWidth;

    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const thIdx = document.createElement('th');
    thIdx.className = 'row-idx';
    thIdx.textContent = rowLabels ? 'Fila' : '#';
    headRow.appendChild(thIdx);

    columns.forEach((col) => {
      const th = document.createElement('th');
      th.textContent = col.label;
      if (col.width) th.style.width = col.width;
      headRow.appendChild(th);
    });

    if (onDeleteRow) {
      const thDel = document.createElement('th');
      thDel.style.width = '38px';
      thDel.textContent = '';
      headRow.appendChild(thDel);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    rows.forEach((row, rIdx) => {
      const tr = document.createElement('tr');
      const tdIdx = document.createElement('td');
      tdIdx.className = 'row-idx';
      tdIdx.textContent = rowLabels ? rowLabels[rIdx] ?? rIdx + 1 : rIdx + 1;
      tr.appendChild(tdIdx);

      columns.forEach((col, cIdx) => {
        const td = document.createElement('td');
        if (col.readonly) {
          td.className = 'cell-readonly';
          const val = typeof col.readonly === 'function' ? col.readonly(row, rIdx) : row[col.key];
          td.textContent = val ?? '';
        } else if (col.type === 'select') {
          const sel = document.createElement('select');
          sel.className = 'cell-select';
          sel.dataset.r = rIdx;
          sel.dataset.c = cIdx;
          (col.options || []).forEach((opt) => {
            const o = document.createElement('option');
            o.value = opt.value ?? opt;
            o.textContent = opt.label ?? opt;
            if (String(row[col.key]) === String(o.value)) o.selected = true;
            sel.appendChild(o);
          });
          sel.addEventListener('change', (e) => {
            row[col.key] = e.target.value;
            if (onChange) onChange(rIdx, col.key, e.target.value);
          });
          td.appendChild(sel);
        } else {
          const inp = document.createElement('input');
          inp.type = col.type === 'number' ? 'number' : 'text';
          if (col.type === 'number') inp.step = col.step || 'any';
          inp.className = 'cell-input' + (col.type === 'number' ? ' cell-num' : '');
          inp.value = row[col.key] ?? '';
          inp.dataset.r = rIdx;
          inp.dataset.c = cIdx;

          inp.addEventListener('input', (e) => {
            const val = col.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value;
            row[col.key] = val;
            if (onChange) onChange(rIdx, col.key, val, false);
          });

          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === 'ArrowDown') {
              e.preventDefault();
              const next = tbody.querySelector(`[data-r="${rIdx + 1}"][data-c="${cIdx}"]`);
              if (next) { next.focus(); if (next.select) next.select(); }
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              const prev = tbody.querySelector(`[data-r="${rIdx - 1}"][data-c="${cIdx}"]`);
              if (prev) { prev.focus(); if (prev.select) prev.select(); }
            }
          });

          // Pegado directo desde Excel (Ctrl+V)
          inp.addEventListener('paste', (e) => {
            const text = (e.clipboardData || window.clipboardData).getData('text');
            if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
            e.preventDefault();
            const pastedRows = text
              .replace(/\r/g, '')
              .split('\n')
              .filter((line) => line.length > 0)
              .map((line) => line.split('\t'));

            if (onAddRows && rIdx + pastedRows.length > rows.length) {
              onAddRows(rIdx + pastedRows.length - rows.length);
            }

            pastedRows.forEach((pRow, dr) => {
              const targetR = rIdx + dr;
              if (targetR >= rows.length) return;
              pRow.forEach((cellText, dc) => {
                const targetC = cIdx + dc;
                if (targetC >= columns.length) return;
                const tCol = columns[targetC];
                if (tCol.readonly) return;
                const cleaned = cellText.trim();
                const parsed = tCol.type === 'number' ? Number(cleaned.replace(/,/g, '')) : cleaned;
                rows[targetR][tCol.key] = tCol.type === 'number' && Number.isNaN(parsed) ? 0 : parsed;
              });
            });

            if (onChange) onChange(-1, null, null, true);
          });

          td.appendChild(inp);
        }
        tr.appendChild(td);
      });

      if (onDeleteRow) {
        const tdDel = document.createElement('td');
        tdDel.style.textAlign = 'center';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-danger btn-sm';
        btn.textContent = '×';
        btn.title = 'Eliminar fila';
        btn.addEventListener('click', () => onDeleteRow(rIdx));
        tdDel.appendChild(btn);
        tr.appendChild(tdDel);
      }

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrap.appendChild(table);
    container.innerHTML = '';
    container.appendChild(wrap);
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportSectionsToExcel(filename, sections) {
    const bodyHtml = sections
      .map((sec) => {
        const headers = sec.headers.map((h) => `<th style="background:#dcfce7;font-weight:bold;border:1px solid #94a3b8;padding:4px 8px;">${escHtml(h)}</th>`).join('');
        const rowsHtml = sec.rows
          .map((r) => `<tr>${r.map((cell) => `<td style="border:1px solid #cbd5e1;padding:4px 8px;">${escHtml(cell)}</td>`).join('')}</tr>`)
          .join('');
        return `<h3 style="font-family:Arial,sans-serif;color:#14532d;">${escHtml(sec.title)}</h3>
          <table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;margin-bottom:16px;">
            <thead><tr>${headers}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>`;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8" /></head>
<body>${bodyHtml}</body></html>`;

    downloadFile(filename.endsWith('.xls') ? filename : `${filename}.xls`, '\uFEFF' + html, 'application/vnd.ms-excel;charset=utf-8;');
  }

  global.IO2Grid = { renderGrid, downloadFile, exportSectionsToExcel, escHtml };
})(window);
