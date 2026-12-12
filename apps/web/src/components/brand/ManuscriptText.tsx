import React from 'react';

/**
 * Minimal, safe rendering of Markdown as a manuscript: headings, paragraphs, bullet lists,
 * **bold**, *italics*, `code` and [[wikilinks]]. No HTML is ever injected.
 * How a [[link]] looks and behaves is left to the caller.
 */
export const ManuscriptText: React.FC<{
  text: string;
  renderLink: (target: string, label: string, key: string) => React.ReactNode;
  className?: string;
}> = ({ text, renderLink, className = 'text-[17px]' }) => {
  const renderInline = (line: string, key: string) =>
    line.split(/(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g).map((part, i) => {
      const k = `${key}-${i}`;
      if (part.startsWith('[[') && part.endsWith(']]')) {
        const [target, alias] = part.slice(2, -2).split('|').map(x => x.trim());
        return <React.Fragment key={k}>{renderLink(target, alias || target, k)}</React.Fragment>;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={k} className="text-ink font-semibold">{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={k} className="font-mono text-[0.85em] text-knowledge-lavender">{part.slice(1, -1)}</code>;
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={k}>{part.slice(1, -1)}</em>;
      return <React.Fragment key={k}>{part}</React.Fragment>;
    });

  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    const n = out.length;
    if (para.length) {
      out.push(<p key={`p${n}`}>{para.map((l, i) => <React.Fragment key={i}>{i > 0 && <br />}{renderInline(l, `p${n}-${i}`)}</React.Fragment>)}</p>);
      para = [];
    }
    if (list.length) {
      out.push(
        <ul key={`u${n}`} className="space-y-1.5 pl-1">
          {list.map((l, i) => (
            <li key={i} className="flex gap-2"><span className="text-gold-ancient mt-[1px]" aria-hidden="true">·</span><span>{renderInline(l, `u${n}-${i}`)}</span></li>
          ))}
        </ul>
      );
      list = [];
    }
  };

  text.split('\n').forEach((raw) => {
    const line = raw.replace(/\s+$/, '');
    const heading = line.match(/^(#{1,4})\s+(.*)/);
    const bullet = line.match(/^\s*[-*]\s+(.*)/);
    if (!line.trim()) { flush(); return; }
    if (heading) {
      flush();
      const level = heading[1].length;
      const n = out.length;
      out.push(level === 1
        ? <h3 key={`h${n}`} className="font-display text-[1.35em] tracking-wide text-gold-light pt-1">{renderInline(heading[2], `h${n}`)}</h3>
        : <h4 key={`h${n}`} className="chamber-eyebrow pt-3">{renderInline(heading[2], `h${n}`)}</h4>);
      return;
    }
    if (bullet) {
      if (para.length) { const keep = list; list = []; flush(); list = keep; }
      list.push(bullet[1]);
      return;
    }
    if (list.length) flush();
    para.push(line);
  });
  flush();

  return <div className={`editorial leading-[1.65] text-ink/90 space-y-3 ${className}`}>{out}</div>;
};
