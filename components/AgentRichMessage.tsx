import React from 'react';
import {
  CruseComponent,
  CruseFormComponent,
  CruseFormFieldSchema,
  CrusePresentation,
} from '../services/agentService';

interface AgentRichMessageProps {
  text: string;
  turnId?: string;
  presentation?: CrusePresentation | null;
  isBusy?: boolean;
  submittedActionIds?: Record<string, boolean>;
  onActionClick?: (turnId: string, componentId: string, label: string) => void;
  onFormSubmit?: (
    turnId: string,
    componentId: string,
    values: Record<string, unknown>,
    label: string
  ) => void;
  onChoiceSelect?: (choiceText: string) => void;
}

const CODE_FENCE_RE = /^\s*```/;
const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.+)$/;
const LIST_ITEM_RE = /^\s*(?:([-*])|\d+[.)])\s+(.+)$/;
const TABLE_SEP_RE = /^:?-{3,}:?$/;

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

function isTableHeaderAt(lines: string[], index: number): { columns: string[] } | null {
  if (index + 1 >= lines.length) return null;
  const headerLine = lines[index];
  const sepLine = lines[index + 1];
  if (!headerLine?.includes('|') || !sepLine?.includes('|')) return null;
  const columns = splitTableCells(headerLine);
  const separators = splitTableCells(sepLine);
  if (
    columns.length > 0 &&
    columns.length === separators.length &&
    separators.every((sep) => TABLE_SEP_RE.test(sep))
  ) {
    return { columns };
  }
  return null;
}

export const MarkdownBlock: React.FC<{ markdown: string }> = ({ markdown }) => {
  const lines = String(markdown || '').split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (CODE_FENCE_RE.test(line)) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !CODE_FENCE_RE.test(lines[i])) {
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

    const tableHeader = isTableHeaderAt(lines, i);
    if (tableHeader) {
      const { columns } = tableHeader;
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

    const heading = line.match(HEADING_RE);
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

    const listMatch = line.match(LIST_ITEM_RE);
    if (listMatch) {
      const isOrdered = !listMatch[1];
      const items: string[] = [];
      while (i < lines.length) {
        const nextMatch = lines[i].match(LIST_ITEM_RE);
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
    while (i < lines.length) {
      const cur = lines[i];
      const isBlockStart =
        !cur.trim() ||
        CODE_FENCE_RE.test(cur) ||
        HEADING_RE.test(cur) ||
        LIST_ITEM_RE.test(cur) ||
        isTableHeaderAt(lines, i) !== null;

      if (isBlockStart && paraLines.length > 0) {
        break;
      }
      paraLines.push(cur);
      i += 1;
      if (isBlockStart) {
        break;
      }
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

function initialFormValue(field: CruseFormFieldSchema): string | number | boolean {
  if (field.type === 'boolean') {
    return typeof field.default === 'boolean' ? field.default : false;
  }
  if (field.type === 'number' || field.type === 'integer') {
    return typeof field.default === 'number' ? field.default : '';
  }
  if (field.default !== undefined && field.default !== null) {
    return String(field.default);
  }
  if (Array.isArray(field.enum) && field.enum.length > 0) {
    return String(field.enum[0]);
  }
  return '';
}

const CruseFormWidget: React.FC<{
  component: CruseFormComponent;
  turnId?: string;
  isBusy?: boolean;
  isSubmitted: boolean;
  onFormSubmit?: (
    turnId: string,
    componentId: string,
    values: Record<string, unknown>,
    label: string
  ) => void;
  onChoiceSelect?: (choiceText: string) => void;
}> = ({ component, turnId, isBusy, isSubmitted, onFormSubmit, onChoiceSelect }) => {
  const properties = component.schema?.properties || {};
  const requiredSet = new Set(component.schema?.required || []);

  const [values, setValues] = React.useState<Record<string, string | number | boolean>>(() => {
    const init: Record<string, string | number | boolean> = {};
    for (const [key, field] of Object.entries(properties)) {
      init[key] = initialFormValue(field);
    }
    return init;
  });

  const submitLabel = component.submit?.label || component.submitLabel || 'Submit';
  const hasActions = Boolean(component.submit?.actions?.length);
  const blocked = Boolean(isBusy || isSubmitted || (hasActions && !turnId));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (blocked) return;

    const coerced: Record<string, unknown> = {};
    for (const [key, field] of Object.entries(properties)) {
      const raw = values[key];
      if (field.type === 'boolean') {
        coerced[key] = Boolean(raw);
      } else if (field.type === 'number' || field.type === 'integer') {
        if (raw !== '' && raw !== undefined) {
          const parsed = Number(raw);
          coerced[key] = field.type === 'integer' ? Math.trunc(parsed) : parsed;
        }
      } else if (raw !== '' && raw !== undefined) {
        coerced[key] = String(raw);
      }
    }

    if (hasActions && turnId && onFormSubmit) {
      onFormSubmit(turnId, component.id, coerced, submitLabel);
    } else if (onChoiceSelect) {
      const summary = Object.entries(coerced)
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(', ');
      onChoiceSelect(summary || submitLabel);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-2.5 rounded border border-current/30 bg-[var(--paper-card)] space-y-2 text-xs"
    >
      {component.title && <div className="font-bold">{component.title}</div>}
      {Object.entries(properties).map(([key, field]) => {
        const inputId = `cruse-form-${component.id}-${key}`;
        const labelText = field.title || key;
        const isRequired = requiredSet.has(key);

        if (field.type === 'boolean') {
          return (
            <label key={key} htmlFor={inputId} className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                id={inputId}
                type="checkbox"
                checked={Boolean(values[key])}
                onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.checked }))}
              />
              <span>{labelText}</span>
            </label>
          );
        }

        if (Array.isArray(field.enum) && field.enum.length > 0) {
          return (
            <div key={key} className="space-y-1">
              <label htmlFor={inputId} className="block font-bold">
                {labelText}
              </label>
              <select
                id={inputId}
                required={isRequired}
                value={String(values[key] ?? '')}
                onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
                className="input-handwritten text-xs py-1 px-2"
              >
                {field.enum.map((opt, idx) => (
                  <option key={idx} value={String(opt)}>
                    {String(opt)}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        const inputType = field.type === 'number' || field.type === 'integer' ? 'number' : 'text';
        return (
          <div key={key} className="space-y-1">
            <label htmlFor={inputId} className="block font-bold">
              {labelText}
            </label>
            <input
              id={inputId}
              type={inputType}
              step={field.type === 'integer' ? 1 : undefined}
              required={isRequired}
              placeholder={field.description}
              value={String(values[key] ?? '')}
              onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
              className="input-handwritten text-xs py-1 px-2"
            />
          </div>
        );
      })}
      <button
        type="submit"
        aria-disabled={blocked}
        className={`btn-handwritten text-xs py-1 px-3 ${blocked ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isSubmitted ? `${submitLabel} ✓` : submitLabel}
      </button>
    </form>
  );
};

function renderCruseComponent(
  component: CruseComponent,
  turnId: string | undefined,
  isBusy: boolean | undefined,
  submittedActionIds: Record<string, boolean> | undefined,
  onActionClick?: (turnId: string, componentId: string, label: string) => void,
  onFormSubmit?: (
    turnId: string,
    componentId: string,
    values: Record<string, unknown>,
    label: string
  ) => void,
  onChoiceSelect?: (choiceText: string) => void
): React.ReactNode {
  if (component.kind === 'report') {
    const report = component as { id: string; kind: 'report'; markdown: string };
    return (
      <div key={report.id} className="p-2 rounded border border-current/25 bg-[var(--paper-card)]">
        <MarkdownBlock markdown={report.markdown} />
      </div>
    );
  }

  if (component.kind === 'table') {
    const tbl = component as {
      id: string;
      kind: 'table';
      columns: string[];
      rows: Array<Array<string | number | boolean | null>>;
    };
    return (
      <div key={tbl.id} className="overflow-x-auto border border-current/30 rounded bg-[var(--paper-card)]">
        <table className="w-full text-xs border-collapse text-left">
          <thead>
            <tr className="bg-[var(--wash-a)]">
              {tbl.columns.map((col, idx) => (
                <th key={idx} scope="col" className="p-1.5 font-bold border-b border-current/30">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tbl.rows.map((row, rIdx) => (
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
    const info = component as {
      id: string;
      kind: 'info';
      fields: Record<string, string | number | boolean | null>;
    };
    return (
      <dl
        key={info.id}
        className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 p-2 rounded border border-current/25 bg-[var(--paper-card)] text-xs"
      >
        {Object.entries(info.fields).map(([label, value]) => (
          <React.Fragment key={label}>
            <dt className="font-bold text-[var(--ink-soft)]">{label}:</dt>
            <dd className="break-words">{value === null || value === undefined ? '—' : String(value)}</dd>
          </React.Fragment>
        ))}
      </dl>
    );
  }

  if (component.kind === 'action') {
    const act = component as { id: string; kind: 'action'; label?: string };
    const label = act.label || 'Run Action';
    const submissionKey = turnId ? `${turnId}:${act.id}` : act.id;
    const isSubmitted = Boolean(submittedActionIds?.[submissionKey]);
    const blocked = Boolean(!turnId || isBusy || isSubmitted);
    return (
      <div key={act.id} className="pt-1">
        <button
          type="button"
          aria-disabled={blocked}
          onClick={() => {
            if (blocked || !turnId) return;
            onActionClick?.(turnId, act.id, label);
          }}
          className={`btn-handwritten text-xs py-1.5 px-3 ${blocked ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {isSubmitted ? `${label} ✓` : label}
        </button>
      </div>
    );
  }

  if (component.kind === 'form') {
    const form = component as CruseFormComponent;
    const submissionKey = turnId ? `${turnId}:${form.id}` : form.id;
    return (
      <CruseFormWidget
        key={form.id}
        component={form}
        turnId={turnId}
        isBusy={isBusy}
        isSubmitted={Boolean(submittedActionIds?.[submissionKey])}
        onFormSubmit={onFormSubmit}
        onChoiceSelect={onChoiceSelect}
      />
    );
  }

  if (component.kind === 'choice') {
    const choice = component as {
      id: string;
      kind: 'choice';
      options: Array<{ label?: string; value?: string }>;
    };
    const blocked = Boolean(isBusy);
    return (
      <div key={choice.id} className="flex flex-wrap gap-1.5 pt-1">
        {choice.options.map((opt, idx) => {
          const text = opt.label || opt.value || `Option ${idx + 1}`;
          return (
            <button
              key={idx}
              type="button"
              aria-disabled={blocked}
              onClick={() => {
                if (blocked) return;
                onChoiceSelect?.(text);
              }}
              className={`hand text-xs font-bold px-2.5 py-1 border border-current rounded bg-[var(--wash-c)] hover:opacity-80 ${
                blocked ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>
    );
  }

  if (component.kind === 'confirm') {
    const conf = component as {
      id: string;
      kind: 'confirm';
      confirmText: string;
      confirmLabel?: string;
    };
    const blocked = Boolean(isBusy);
    return (
      <div key={conf.id} className="p-2 rounded border border-current/25 bg-[var(--wash-b)] text-xs space-y-1.5">
        <div>{conf.confirmText}</div>
        <button
          type="button"
          aria-disabled={blocked}
          onClick={() => {
            if (blocked) return;
            onChoiceSelect?.(conf.confirmLabel || 'Confirmed');
          }}
          className={`btn-handwritten text-xs py-1 px-3 ${blocked ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          {conf.confirmLabel || 'Confirm'}
        </button>
      </div>
    );
  }

  return (
    <div
      key={component.id}
      className="p-2 rounded border border-dashed border-current/40 bg-[var(--paper)] text-xs text-[var(--ink-soft)]"
    >
      This reply included an unsupported &ldquo;{component.kind}&rdquo; widget. Ask the agent to present it as text or a table.
    </div>
  );
}

export const AgentRichMessage: React.FC<AgentRichMessageProps> = ({
  text,
  turnId,
  presentation,
  isBusy,
  submittedActionIds,
  onActionClick,
  onFormSubmit,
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
              onFormSubmit,
              onChoiceSelect
            )
          )}
        </div>
      )}
    </div>
  );
};
