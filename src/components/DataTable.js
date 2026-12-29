import { esc } from '../utils.js?v=46a065a8b77b';

/**
 * Genel tablo bileşeni.
 * columns: [{ key, label, render?: (row) => htmlString }]
 * Hücre içeriği `render` ile gelmiyorsa otomatik kaçışlanır (esc).
 */
export function DataTable({ columns, rows, caption = '' }) {
  const head = columns.map((c) => `<th scope="col">${esc(c.label)}</th>`).join('');
  const body = rows
    .map((row) => `<tr>${columns.map((c) => `<td>${c.render ? c.render(row) : esc(row[c.key])}</td>`).join('')}</tr>`)
    .join('');
  return `
    <div class="table-wrap">
      <table class="table">
        ${caption ? `<caption class="sr-only">${esc(caption)}</caption>` : ''}
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}
