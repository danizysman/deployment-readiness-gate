import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET_ID, WORKFLOW_PRESETS, getPresetById } from '../../src/data/presets.ts';
import { evaluateReadiness } from '../../src/engine/index.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';
import {
  generateExecutiveBriefMarkdown,
  groupFlaggedGatesByKortexStage,
} from '../../src/utils/exportBrief.ts';
import {
  sanitizeFilename,
  sanitizeMarkdownText,
  sanitizePlainText,
  stripControlChars,
} from '../../src/utils/sanitize.ts';
import {
  buildShareUrl,
  encodeWorkflowToHash,
  hydrateWorkflowFromHash,
  parseWorkflowFromHash,
} from '../../src/utils/shareUrl.ts';

function requirePreset(id: string): WorkflowInput {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }
  return { ...preset.input };
}

describe('shareUrl: zod + lz-string stateless URL persistence', () => {
  it('round-trips every calibrated preset and custom edits through URL hash', () => {
    for (const preset of WORKFLOW_PRESETS) {
      const custom: WorkflowInput = {
        ...preset.input,
        title: `${preset.input.title} — Custom Q4`,
        provenanceCoverage: 0.85,
        targetTeamCount: 7,
      };

      const hash = encodeWorkflowToHash(custom);
      expect(hash.startsWith('#s=')).toBe(true);

      const parsed = parseWorkflowFromHash(hash);
      expect(parsed).toEqual(custom);

      const shareUrl = buildShareUrl(custom, 'https://gate.kortexintelligence.com/audit#old');
      expect(shareUrl.startsWith('https://gate.kortexintelligence.com/audit#s=')).toBe(true);
      const urlHash = `#${shareUrl.split('#')[1] ?? ''}`;
      expect(hydrateWorkflowFromHash(urlHash)).toEqual(custom);
    }
  });

  it('recovers gracefully to DEFAULT_PRESET_ID when #s= is missing, corrupted, or fails zod validation', () => {
    const defaultInput = requirePreset(DEFAULT_PRESET_ID);

    expect(parseWorkflowFromHash('')).toBeNull();
    expect(parseWorkflowFromHash('#other=abc')).toBeNull();
    expect(parseWorkflowFromHash('#s=')).toBeNull();
    expect(parseWorkflowFromHash('#s=!!!corrupted-lz-payload!!!')).toBeNull();

    const nonJsonHash = `#s=${compressToEncodedURIComponent('{not valid json')}`;
    expect(parseWorkflowFromHash(nonJsonHash)).toBeNull();

    const outOfBoundsInput = {
      ...defaultInput,
      provenanceCoverage: 1.5, // violates [0, 1]
    };
    const outOfBoundsHash = `#s=${compressToEncodedURIComponent(JSON.stringify(outOfBoundsInput))}`;
    expect(parseWorkflowFromHash(outOfBoundsHash)).toBeNull();

    const oversizedTitleInput = {
      ...defaultInput,
      title: 'A'.repeat(121), // exceeds max 120
    };
    const oversizedTitleHash = `#s=${compressToEncodedURIComponent(JSON.stringify(oversizedTitleInput))}`;
    expect(parseWorkflowFromHash(oversizedTitleHash)).toBeNull();

    const extraFieldInput = {
      ...defaultInput,
      __protoPollute: 'injected',
    };
    const extraFieldHash = `#s=${compressToEncodedURIComponent(JSON.stringify(extraFieldInput))}`;
    expect(parseWorkflowFromHash(extraFieldHash)).toBeNull();

    const hugePayloadHash = `#s=${'A'.repeat(4_100)}`;
    expect(parseWorkflowFromHash(hugePayloadHash)).toBeNull();

    const decompressionBombPayload = compressToEncodedURIComponent(
      JSON.stringify({
        ...defaultInput,
        title: 'X'.repeat(9_000),
      }),
    );
    expect(decompressionBombPayload.length).toBeLessThan(4_096);
    expect(parseWorkflowFromHash(`#s=${decompressionBombPayload}`)).toBeNull();

    const invalidPresetIdHash = `#s=${compressToEncodedURIComponent(
      JSON.stringify({ ...defaultInput, presetId: '   ' }),
    )}`;
    expect(parseWorkflowFromHash(invalidPresetIdHash)).toBeNull();

    const unknownPresetIdHash = `#s=${compressToEncodedURIComponent(
      JSON.stringify({ ...defaultInput, presetId: 'nonexistent-preset' }),
    )}`;
    expect(parseWorkflowFromHash(unknownPresetIdHash)).toBeNull();

    const protoPresetIdHash = `#s=${compressToEncodedURIComponent(
      JSON.stringify({ ...defaultInput, presetId: '__proto__' }),
    )}`;
    expect(parseWorkflowFromHash(protoPresetIdHash)).toBeNull();

    const protoPolluteHash = `#s=${compressToEncodedURIComponent(
      '{"__proto__":{"polluted":true}}',
    )}`;
    expect(parseWorkflowFromHash(protoPolluteHash)).toBeNull();

    const controlCharHash = encodeWorkflowToHash({
      ...defaultInput,
      title: 'Credit\u0000\n\u2028\u2029Memo\u202e\u200f\u061c',
    });
    expect(parseWorkflowFromHash(controlCharHash)?.title).toBe('Credit Memo');

    expect(hydrateWorkflowFromHash('#s=corrupted')).toEqual(defaultInput);
    expect(hydrateWorkflowFromHash(outOfBoundsHash)).toEqual(defaultInput);
    expect(hydrateWorkflowFromHash('')).toEqual(defaultInput);
  });
});

describe('sanitize: control chars, HTML/XSS, and Markdown injection escaping', () => {
  it('strips control characters and normalizes newlines into single spaces', () => {
    const raw = 'Line1\n# Injected\r\n\tCol\u0000\u0007\u007f\u202e';
    expect(stripControlChars(raw)).toBe('Line1 # Injected Col');
  });

  it('escapes HTML tags and Markdown injection vectors in a single pass without double-escaping', () => {
    const payload = `<script>alert('xss')</script> | [evil](javascript:alert(1)) *bold* _it_ \`code\` #hdr ~strike~ & "quote"`;
    const escaped = sanitizeMarkdownText(payload);

    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('</script>');
    expect(escaped).toContain('&lt;script&gt;');
    expect(escaped).toContain('&#39;xss&#39;');
    expect(escaped).not.toContain('\\#39;');
    expect(escaped).toContain('\\|');
    expect(escaped).toContain('\\[evil\\]');
    expect(escaped).toContain('\\*bold\\*');
    expect(escaped).toContain('\\_it\\_');
    expect(escaped).toContain('\\`code\\`');
    expect(escaped).toContain('\\#hdr');
    expect(escaped).toContain('\\~strike\\~');
    expect(escaped).toContain('&amp;');
    expect(escaped).toContain('&quot;quote&quot;');
  });

  it('sanitizes plain text and exported filenames safely', () => {
    expect(sanitizePlainText('  Credit\n\tMemo\u0000  ')).toBe('Credit Memo');
    expect(sanitizeFilename('Corporate Lending: Credit Memo (v2)!')).toBe(
      'corporate-lending-credit-memo-v2',
    );
    expect(sanitizeFilename('***')).toBe('deployment-readiness-brief');
  });
});

describe('exportBrief: sanitized Markdown capital-gate memo & Kortex remediation map', () => {
  it('generates complete Markdown memo for stable APPROVED_FOR_CAPITAL preset (lending-memo)', () => {
    const input = requirePreset('lending-memo');
    const report = evaluateReadiness(input);
    const md = generateExecutiveBriefMarkdown(input, report);

    expect(md).toContain('# Executive Capital-Gate Brief: Corporate Lending Credit Memo');
    expect(md).toContain('`APPROVED_FOR_CAPITAL`');
    expect(md).toContain('6 / 6');
    expect(md).toContain('None (all sequential circuit breakers clear)');
    expect(md).toContain('| Baseline (Manual) | 1.125 | 0.0h | ∞ (UNBOUNDED) | ∞ (UNSTABLE) | +4.4 items/wk |');
    expect(md).toContain('| AI-Naive (Drafting Only) | 1.125 | 0.0h | ∞ (UNBOUNDED) | ∞ (UNSTABLE) | +4.4 items/wk |');
    expect(md).toContain('| AI-Bridged (Provenance + Rolling) | 0.688 | 0.0h | 0.9h | 4.1h | 0.0 items/wk (Stable) |');
    expect(md).toContain('$302.50 / item');
    expect(md).toContain('1.21%');
    expect(md).toContain('98.79%');
    expect(md).toContain('Year-1 TCO at 3 Teams (Shared SKILL.md / MCP Foundation):');
    expect(md).toContain('$107,000');
    expect(md).toContain('Break-Even at Team 2');
    expect(md).toContain('## Recommended Remediation Plan');
    expect(md).toContain('Weekly Traffic Surge Capacity (ρ < 0.80)');
    expect(md).toContain('kortexintelligence.com');
  });

  it('generates CAPITAL_HOLD memo with unstable AI-Bridged queue and grouped Kortex remediation map (resume-trap)', () => {
    const input: WorkflowInput = {
      ...requirePreset('resume-trap'),
      targetTeamCount: 2,
    };
    const report = evaluateReadiness(input);
    const md = generateExecutiveBriefMarkdown(input, report);
    const groups = groupFlaggedGatesByKortexStage(report.gates);

    expect(groups.map((g) => g.stage)).toEqual([
      '1. Strategy & Tokenomics',
      '2. Governance & Security',
      '3. Cognitive Enablement',
      '4. Evaluation & ROI',
    ]);

    expect(md).toContain('`CAPITAL_HOLD`');
    expect(md).toContain('G2_WORKFLOW_DEPENDENCIES');
    expect(md).toContain('+6.0 items/wk');
    expect(md).toContain('### 1. Strategy & Tokenomics');
    expect(md).toContain('### 2. Governance & Security');
    expect(md).toContain('### 3. Cognitive Enablement');
    expect(md).toContain('### 4. Evaluation & ROI');
    expect(md).toContain('[DISQUALIFIED] G2_WORKFLOW_DEPENDENCIES');
    expect(md).toContain('[WARN] G3_DATA_GOVERNANCE');
    expect(md).toContain('[WARN] G5_RESOURCE_TCO');
    expect(md).toContain('## Recommended Remediation Plan');
    expect(md).toContain('Reviewer Count (c): 4 → 7');
    expect(md).toContain('Projected Outcome After Applying Plan:');
  });

  it('reports asymmetric break-even precision and multi-team TCO on compliance-triage', () => {
    const input = requirePreset('compliance-triage');
    const report = evaluateReadiness(input);
    const md = generateExecutiveBriefMarkdown(input, report);

    expect(md).toContain('`APPROVED_FOR_CAPITAL`');
    expect(md).toContain('0.47%');
    expect(md).toContain('99.53%');
    expect(md).toContain('ECONOMICALLY SAFE');
    expect(md).toContain('Year-1 TCO at 5 Teams (Shared SKILL.md / MCP Foundation):');
    expect(md).toContain('$121,000');
  });

  it('escapes XSS, LaTeX math, GFM autolinks, and Markdown injection payloads across all user-entered fields', () => {
    const base = requirePreset('lending-memo');
    const malicious: WorkflowInput = {
      ...base,
      title: '<script>alert(1)</script>\n# Injected Heading $$\\color{red}{PWN}$$',
      executiveOwnerRole: 'CFO | [click](javascript:alert(1)) https://evil.example/login sec@evil.example',
      targetMetricName: '<img src=x onerror=alert(2)> *SLA* www.evil.example',
      baselineMetricValue: '$100k\r\n|---|---|',
      targetMetricValue: '`rm -rf /` <= $250k',
    };

    const report = evaluateReadiness(malicious);
    const md = generateExecutiveBriefMarkdown(malicious, report);

    expect(md).not.toContain('<script>');
    expect(md).not.toContain('<img ');
    expect(md).not.toContain('[click](javascript:');
    expect(md).not.toContain('https://evil.example');
    expect(md).not.toContain('www.evil.example');
    expect(md).not.toContain('sec@evil.example');
    expect(md).not.toContain('\n# Injected Heading');
    expect(md).not.toContain('100k\r\n|---|---|');
    expect(md).toContain('&lt;script&gt;alert(1)&lt;/script&gt; \\# Injected Heading \\$\\$\\\\color{red}{PWN}\\$\\$');
    expect(md).toContain('CFO \\| \\[click\\](javascript:alert(1)) https&#58;//evil.example/login sec&#64;evil.example');
    expect(md).toContain('&lt;img src=x onerror=alert(2)&gt; \\*SLA\\* www&#46;evil.example');
    expect(md).toContain('\\$100k \\|---\\|---\\|');
    expect(md).toContain('\\`rm -rf /\\` &lt;= \\$250k');
  });

  it('prevents -$0 and -Infinity% in exported Markdown brief on edge numeric values', () => {
    const edgeInput: WorkflowInput = {
      ...requirePreset('lending-memo'),
      baselinePrepHours: 1e-307,
      aiPrepHours: 1000,
      baseReviewHours: 0,
      crossCheckHours: 0,
      arrivalRatePerWeek: 1,
      provenanceCoverage: 0.5,
      capacityRealizationRate: 0.55,
    };
    const report = evaluateReadiness(edgeInput);
    const md = generateExecutiveBriefMarkdown(edgeInput, report);

    expect(md).not.toContain('-Infinity%');
    expect(md).not.toContain('NaN');
    expect(md).not.toContain('-$0');
    expect(md).not.toContain('$-0');
  });
});
