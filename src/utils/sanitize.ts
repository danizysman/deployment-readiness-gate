import type { WorkflowInput } from '../types/readiness.ts';

const MARKDOWN_HTML_ESCAPE_MAP: Record<string, string> = {
  '\\': '\\\\',
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '\\`',
  '|': '\\|',
  '[': '\\[',
  ']': '\\]',
  '*': '\\*',
  '_': '\\_',
  '~': '\\~',
  '#': '\\#',
  $: '\\$',
};

const MARKDOWN_HTML_ESCAPE_PATTERN = /[\\&<>"'`|[\]*_~#$]/g;

function isLineBreakCode(code: number): boolean {
  return (
    code === 0x09 ||
    code === 0x0a ||
    code === 0x0d ||
    code === 0x2028 ||
    code === 0x2029
  );
}

function isControlCode(code: number): boolean {
  return (
    code <= 0x1f ||
    (code >= 0x7f && code <= 0x9f) ||
    code === 0x061c ||
    code === 0x200e ||
    code === 0x200f ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069)
  );
}

/**
 * Strips ASCII/Unicode control, bidi format/override, and line/paragraph separator characters,
 * normalizing line breaks and tabs into single spaces.
 */
export function stripControlChars(value: string): string {
  let out = '';
  let pendingSpace = false;

  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (isLineBreakCode(code)) {
      if (out.length > 0) {
        pendingSpace = true;
      }
      continue;
    }
    if (isControlCode(code)) {
      continue;
    }
    if (pendingSpace) {
      out += ' ';
      pendingSpace = false;
    }
    out += value.charAt(i);
  }

  return out.trim();
}

/**
 * Sanitizes a user-entered string before interpolating into Markdown exports or print views
 * by stripping control characters, escaping HTML/Markdown/LaTeX vectors, and breaking GFM autolinks.
 */
export function sanitizeMarkdownText(value: string): string {
  const cleaned = stripControlChars(value);
  const escaped = cleaned.replace(
    MARKDOWN_HTML_ESCAPE_PATTERN,
    (ch) => MARKDOWN_HTML_ESCAPE_MAP[ch] ?? ch,
  );
  return escaped
    .replace(/:\/\//g, '&#58;//')
    .replace(/@/g, '&#64;')
    .replace(/\bwww\./gi, (match) => `${match.slice(0, 3)}&#46;`);
}

/**
 * Sanitizes plain text for safe DOM attributes, React print summaries, and metadata labels.
 */
export function sanitizePlainText(value: string, maxLength = 200): string {
  return stripControlChars(value).replace(/\s+/g, ' ').slice(0, maxLength);
}

/**
 * Produces a safe, lowercase slug suitable for exported .md filenames.
 */
export function sanitizeFilename(value: string): string {
  const slug = stripControlChars(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'deployment-readiness-brief';
}

export interface SanitizedWorkflowTextFields {
  title: string;
  executiveOwnerRole: string;
  targetMetricName: string;
  baselineMetricValue: string;
  targetMetricValue: string;
}

/**
 * Sanitizes all user-entered string fields on WorkflowInput for Markdown export.
 */
export function sanitizeWorkflowStringsForMarkdown(
  input: Pick<
    WorkflowInput,
    | 'title'
    | 'executiveOwnerRole'
    | 'targetMetricName'
    | 'baselineMetricValue'
    | 'targetMetricValue'
  >,
): SanitizedWorkflowTextFields {
  return {
    title: sanitizeMarkdownText(input.title),
    executiveOwnerRole: sanitizeMarkdownText(input.executiveOwnerRole),
    targetMetricName: sanitizeMarkdownText(input.targetMetricName),
    baselineMetricValue: sanitizeMarkdownText(input.baselineMetricValue),
    targetMetricValue: sanitizeMarkdownText(input.targetMetricValue),
  };
}
