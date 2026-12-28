import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findings, stops } from './zap.mjs';

const report = (pluginid, alert, riskcode) => ({ site: [{ '@name': 'x', alerts: [{ pluginid, alert, riskcode, count: '1', instances: [{ method: 'GET', uri: 'http://x/' }] }] }] });
const stopped = (...a) => findings(report(...a)).some(stops);
test('a serious finding stops the pipeline', () => { assert.equal(stopped('40018', 'SQL Injection', '3'), true); assert.equal(stopped('10038', 'CSP not set', '2'), true); });
test('a small one does not', () => assert.equal(stopped('10096', 'Timestamp', '1'), false));
test('only the known part of a rule is let through', () => { assert.equal(stopped('10055', 'CSP: script-src unsafe-inline', '2'), false); assert.equal(stopped('10055', 'CSP: Wildcard Directive', '2'), true); });
test('a report without a site finds nothing', () => assert.deepEqual(findings({}), []));
