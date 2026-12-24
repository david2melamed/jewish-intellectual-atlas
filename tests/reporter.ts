import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { mkdirSync, writeFileSync } from 'node:fs';

interface Row { test: string; status: string; ms: number; details: string[]; error?: string }

/** Writes qa-artifacts/report.json: pass or fail for each project and gate. A gate is the `describe` block. */
export default class GateReporter implements Reporter {
  private rows = new Map<string, Row & { project: string; gate: string }>();

  onTestEnd(test: TestCase, result: TestResult) {
    const [, project, , gate, ...rest] = test.titlePath();
    this.rows.set(test.id, {
      project,
      gate: rest.length ? gate : 'ungrouped',
      test: rest.length ? rest.join(' / ') : gate,
      status: result.status,
      ms: result.duration,
      details: result.annotations.map((a) => `${a.type}: ${a.description ?? ''}`),
      error: result.error?.message?.replace(/\u001b\[\d+m/g, '').slice(0, 1200),
    });
  }

  onEnd(result: FullResult) {
    const projects: Record<string, Record<string, { pass: boolean; passed: number; failed: number; skipped: number; tests: Row[] }>> = {};
    for (const { project, gate, ...row } of this.rows.values()) {
      const g = ((projects[project] ??= {})[gate] ??= { pass: true, passed: 0, failed: 0, skipped: 0, tests: [] });
      g.tests.push(row);
      if (row.status === 'passed') g.passed++;
      else if (row.status === 'skipped') g.skipped++;
      else (g.failed++, (g.pass = false));
    }
    mkdirSync('qa-artifacts', { recursive: true });
    writeFileSync('qa-artifacts/report.json', JSON.stringify({ status: result.status, finished: new Date().toISOString(), durationMs: Math.round(result.duration), projects }, null, 2));
    console.log('');
    for (const [project, gates] of Object.entries(projects))
      for (const [gate, g] of Object.entries(gates)) console.log(`${g.pass ? 'PASS' : 'FAIL'}  ${project.padEnd(15)} ${gate.padEnd(28)} ${g.passed} passed, ${g.failed} failed${g.skipped ? `, ${g.skipped} not applicable` : ''}`);
  }
}
