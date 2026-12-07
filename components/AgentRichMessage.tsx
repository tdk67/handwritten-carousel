import React from 'react';
import { CruseComponent, CrusePresentation } from '../services/agentService';

interface AgentRichMessageProps {
  text: string;
  turnId?: string;
  presentation?: CrusePresentation | null;
  isBusy?: boolean;
  submittedActionIds?: Record<string, boolean>;
  onActionClick?: (turnId: string, componentId: string, label: string) => void;
  onChoiceSelect?: (choiceText: string) => void;
}

function safeHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

function renderInlineMarkdown(line: string, keyPrefix: string): React.ReactNode[] {
  const tokenRe = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[([^\]\n]+)\]\(([^\s)]+)\))/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let tokenIdx = 0;

  for (const match of line.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      parts.push(line.slice(lastIndex, idx));
    }
    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;
    if (match[2] && match[3]) {
      const href = safeHref(match[3]);
      parts.push(
        href ? (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold text-[var(--paint-a)]"
          >
            {match[2]}
          </a>
        ) : (
          <span key={key}>{match[2]}</span>
        )
      );
    } else if (token.startsWith('`')) {
      parts.push(
        <code key={key} className="px-1 py-0.5 rounded bg-[var(--paper)] font-mono text-xs border border-current/20">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      parts.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else {
      parts.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

export const MarkdownBlock: React.FC<{ markdown: string }> = ({ markdown }) => {
  const lines = String(markdown || '').split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^\s*```/.test(line)) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      nodes.push(
        <pre key={`code-${blockKey++}`} className="p-2 rounded bg-[var(--paper)] border border-current/25 text-xs overflow-x-auto whitespace-pre-wrap my-1.5">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (line.includes('|') && i + 1 < lines.length && lines[i + 1]?.includes('|')) {
      const columns = splitTableCells(line);
      const separators = splitTableCells(lines[i + 1]);
      if (
        columns.length > 0 &&
        columns.length === separators.length &&
        separators.every((sep) => /^:?-{3,}:?$/.test(sep))
      ) {
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].includes('|')) {
          const row = splitTableCells(lines[i]);
          if (row.length > columns.length) break;
          rows.push([...row, ...Array(columns.length - row.length).fill('')]);
          i += 1;
        }
        nodes.push(
          <div key={`tbl-${blockKey++}`} className="overflow-x-auto my-2 border border-current/30 rounded">
            <table className="w-full text-xs border-collapse text-left">
              <thead>
                <tr className="bg-[var(--wash-a)]">
                  {columns.map((col, cIdx) => (
                    <th key={cIdx} scope="col" className="p-1.5 font-bold border-b border-current/30">
                      {renderInlineMarkdown(col, `th-${blockKey}-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-current/15 last:border-b-0">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="p-1.5 align-top">
                        {renderInlineMarkdown(cell, `td-${blockKey}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = Math.min(heading[1].length + 2, 6);
      const Tag = (`h${level}`) as keyof React.JSX.IntrinsicElements;
      nodes.push(
        <Tag key={`h-${blockKey++}`} className="font-bold text-sm mt-2 mb-1">
          {renderInlineMarkdown(heading[2], `hd-${blockKey}`)}
        </Tag>
      );
      i += 1;
      continue;
    }

    const listMatch = line.match(/^\s*(?:([-*])|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const isOrdered = !listMatch[1];
      const items: string[] = [];
      while (i < lines.length) {
        const nextMatch = lines[i].match(/^\s*(?:([-*])|\d+[.)])\s+(.+)$/);
        if (!nextMatch || Boolean(nextMatch[1]) === isOrdered) break;
        items.push(nextMatch[2]);
        i += 1;
      }
      const ListTag = isOrdered ? 'ol' : 'ul';
      nodes.push(
        <ListTag
          key={`list-${blockKey++}`}
          className={`my-1.5 pl-5 space-y-0.5 ${isOrdered ? 'list-decimal' : 'list-disc'}`}
        >
          {items.map((itemText, idx) => (
            <li key={idx}>{renderInlineMarkdown(itemText, `li-${blockKey}-${idx}`)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^\s{0,3}#{1,6}\s+/.test(lines[i]) &&
      !/^\s*(?:[-*]|\d+[.)])\s+/.test(lines[i])
    ) {
      if (lines[i].includes('|') && i + 1 < lines.length && lines[i + 1]?.includes('|')) {
        const cols = splitTableCells(lines[i]);
        const seps = splitTableCells(lines[i + 1]);
        if (cols.length === seps.length && seps.every((sep) => /^:?-{3,}:?$/.test(sep))) {
          break;
        }
      }
      paraLines.push(lines[i]);
      i += 1;
    }
    nodes.push(
      <p key={`p-${blockKey++}`} className="my-1 first:mt-0 last:mb-0 leading-relaxed">
        {paraLines.map((pLine, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInlineMarkdown(pLine, `pl-${blockKey}-${idx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-1 text-sm break-words">{nodes}</div>;
};

function renderCruseComponent(
  component: CruseComponent,
  turnId: string | undefined,
  isBusy: boolean | undefined,
  submittedActionIds: Record<string, boolean> | undefined,
  onActionClick?: (turnId: string, componentId: string, label: string) => void,
  onChoiceSelect?: (choiceText: string) => void
): React.ReactNode {
  if (component.kind === 'report') {
    return (
      <div key={component.id} className="p-2 rounded border border-current/25 bg-[var(--paper-card)]">
        <MarkdownBlock markdown={component.markdown} />
      </div>
    );
  }

  if (component.kind === 'table') {
    return (
      <div key={component.id} className="overflow-x-auto border border-current/30 rounded bg-[var(--paper-card)]">
        <table className="w-full text-xs border-collapse text-left">
          <thead>
            <tr className="bg-[var(--wash-a)]">
              {component.columns.map((col, idx) => (
                <th key={idx} scope="col" className="p-1.5 font-bold border-b border-current/30">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {component.rows.map((row, rIdx) => (
              <tr key={rIdx} className="border-b border-current/15 last:border-b-0">
                {row.map((val, cIdx) => (
                  <td key={cIdx} className="p-1.5 align-top">
                    {val === null || val === undefined ? '—' : String(val)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (component.kind === 'info') {
    return (
      <dl
        key={component.id}
        className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-2 rounded border border-current/25 bg-[var(--paper-card)] text-xs"
      >
        {Object.entries(component.fields).map(([label, value]) => (
          <React.Fragment key={label}>
            <dt className="font-bold text-[var(--ink-soft)]">{label}:</dt>
            <dd className="break-words">{value === null || value === undefined ? '—' : String(value)}</dd>
          </React.Fragment>
        ))}
      </dl>
    );
  }

  if (component.kind === 'action') {
    const label = component.label || 'Run Action';
    const submissionKey = turnId ? `${turnId}:${component.id}` : component.id;
    const isSubmitted = Boolean(submittedActionIds?.[submissionKey]);
    return (
      <div key={component.id} className="pt-1">
        <button
          type="button"
          disabled={!turnId || isBusy || isSubmitted}
          onClick={() => turnId && onActionClick?.(turnId, component.id, label)}
          className="btn-handwritten text-xs py-1.5 px-3"
        >
          {isSubmitted ? `${label} ✓` : label}
        </button>
      </div>
    );
  }

  if (component.kind === 'choice') {
    return (
      <div key={component.id} className="flex flex-wrap gap-1.5 pt-1">
        {component.options.map((opt, idx) => {
          const text = opt.label || opt.value || `Option ${idx + 1}`;
          return (
            <button
              key={idx}
              type="button"
              disabled={isBusy}
              onClick={() => onChoiceSelect?.(text)}
              className="hand text-xs font-bold px-2.5 py-1 border border-current rounded bg-[var(--wash-c)] hover:opacity-80 disabled:opacity-50"
            >
              {text}
            </button>
          );
        })}
      </div>
    );
  }

  if (component.kind === 'confirm') {
    return (
      <div key={component.id} className="p-2 rounded border border-current/25 bg-[var(--wash-b)] text-xs space-y-1.5">
        <div>{component.confirmText}</div>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onChoiceSelect?.(component.confirmLabel || 'Confirmed')}
          className="btn-handwritten text-xs py-1 px-3"
        >
          {component.confirmLabel || 'Confirm'}
        </button>
      </div>
    );
  }

  return null;
}

export const AgentRichMessage: React.FC<AgentRichMessageProps> = ({
  text,
  turnId,
  presentation,
  isBusy,
  submittedActionIds,
  onActionClick,
  onChoiceSelect,
}) => {
  return (
    <div className="space-y-2">
      {text.trim() ? <MarkdownBlock markdown={text} /> : isBusy ? <span>…</span> : null}
      {presentation?.components && presentation.components.length > 0 && (
        <div className="space-y-2 pt-1 border-t border-dashed border-current/30">
          {presentation.components.map((component) =>
            renderCruseComponent(
              component,
              turnId,
              isBusy,
              submittedActionIds,
              onActionClick,
              onChoiceSelect
            )
          )}
        </div>
      )}
    </div>
  );
};
