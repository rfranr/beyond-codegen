import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { context, SpanStatusCode } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { TracerProvider, InMemorySpanExporter, SimpleSpanProcessor, type ReadableSpan } from '@opentelemetry/sdk-trace';
import { Store } from '../src/store.ts';
function checkTrace(spans: ReadableSpan[]) {
  const root = spans.find(s => s.name === 'reservation.execute');
  const child = spans.find(s => s.name === 'snapshot.commit');
  assert.ok(root, 'missing execute span'); assert.ok(child, 'missing persistence span');
  assert.equal(child.parentSpanContext?.spanId, root.spanContext().spanId);
  assert.equal(child.spanContext().traceId, root.spanContext().traceId);
  assert.equal(root.status.code, SpanStatusCode.ERROR);
  assert.equal(child.status.code, SpanStatusCode.ERROR);
  assert.ok(root.events.some(e => e.name === 'exception'));
}
test('OpenTelemetry exposes committed-but-unacknowledged failure; trace assertion detects omitted instrumentation', async () => {
  const manager = new AsyncLocalStorageContextManager().enable();
  context.setGlobalContextManager(manager);
  const exporter = new InMemorySpanExporter();
  const provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
  const dir = await mkdtemp(join(tmpdir(), 'tracing-'));
  try {
    for (const broken of [false, true]) {
      exporter.reset();
      const store = await Store.create(join(dir, `${broken}.json`), 1, provider.getTracer('beyond-codegen'));
      try {
        await assert.rejects(store.execute({ kind: 'reserve', key: 'a', id: 'a', quantity: 1 }, { fault: 'after-commit', omitPersistenceSpan: broken }), /acknowledgement lost/);
        await provider.forceFlush();
        const spans = exporter.getFinishedSpans();
        if (broken) assert.throws(() => checkTrace(spans), /missing persistence span/);
        else {
          checkTrace(spans);
          await mkdir('artifacts', { recursive: true });
          await writeFile('artifacts/trace.json', JSON.stringify(spans.map(s => ({ name: s.name, context: s.spanContext(), parent: s.parentSpanContext, status: s.status, attributes: s.attributes, events: s.events })), null, 2));
        }
      } finally { await store.close(); }
    }
  } finally {
    await provider.shutdown(); context.disable(); manager.disable();
    await rm(dir, { recursive: true, force: true });
  }
});
