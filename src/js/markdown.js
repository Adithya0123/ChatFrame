/**
 * Lightweight markdown-to-HTML renderer for assistant responses.
 * Output is passed through DOMPurify before DOM insertion.
 */

export function renderMarkdown(text) {
  const codeBlocks = [];
  text = text.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const escaped = code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const label = lang ? `<div class="code-lang">${lang}</div>` : '';
    codeBlocks.push(`${label}<pre><code>${escaped}</code></pre>`);
    return `\x00CODE${codeBlocks.length - 1}\x00`;
  });

  text = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');

  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/_([^_\n]+)_/g, '<em>$1</em>');

  const lines = text.split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^### /.test(line)) { out.push(`<h3>${line.slice(4)}</h3>`); i++; continue; }
    if (/^## /.test(line))  { out.push(`<h2>${line.slice(3)}</h2>`); i++; continue; }
    if (/^# /.test(line))   { out.push(`<h1>${line.slice(2)}</h1>`); i++; continue; }
    if (/^(---+|\*\*\*+|___+)\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    if (/^\|/.test(line)) {
      const tableLines = [];
      while (i < lines.length && /^\|/.test(lines[i])) {
        tableLines.push(lines[i]);
        i++;
      }
      const sepIdx = tableLines.findIndex(l => /^\|[\s\-:|]+\|/.test(l));
      let html = '<table>';
      tableLines.forEach((tl, ti) => {
        if (/^\|[\s\-:|]+\|/.test(tl)) return;
        const cells = tl.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const tag = sepIdx > 0 && ti < sepIdx ? 'th' : 'td';
        html += '<tr>' + cells.map(c => `<${tag}>${c}</${tag}>`).join('') + '</tr>';
      });
      html += '</table>';
      out.push(html);
      continue;
    }

    if (/^[-*+] /.test(line)) {
      let html = '<ul>';
      while (i < lines.length && /^[-*+] /.test(lines[i])) {
        html += `<li>${lines[i].replace(/^[-*+] /, '')}</li>`;
        i++;
      }
      html += '</ul>';
      out.push(html);
      continue;
    }

    if (/^\d+\. /.test(line)) {
      let html = '<ol>';
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        html += `<li>${lines[i].replace(/^\d+\. /, '')}</li>`;
        i++;
      }
      html += '</ol>';
      out.push(html);
      continue;
    }

    if (/^&gt; /.test(line)) {
      let html = '<blockquote>';
      while (i < lines.length && /^&gt; /.test(lines[i])) {
        html += lines[i].replace(/^&gt; /, '') + '<br>';
        i++;
      }
      html += '</blockquote>';
      out.push(html);
      continue;
    }

    if (line.trim() === '') { out.push('<br>'); i++; continue; }

    out.push(line);
    i++;
  }

  let result = out.join('\n');
  result = result.replace(/\x00CODE(\d+)\x00/g, (_, idx) => codeBlocks[parseInt(idx, 10)]);
  result = result.replace(/(<br>\s*){3,}/g, '<br><br>');
  result = result.replace(/(<\/(?:h[1-6]|ul|ol|table|blockquote|pre|hr)>)\s*<br>/g, '$1');
  result = result.replace(/<br>\s*(<(?:h[1-6]|ul|ol|table|blockquote|pre|hr))/g, '$1');

  return result;
}
