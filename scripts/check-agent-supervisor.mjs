import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const { validateBoard, initialState, reduceSupervisor, nextAssignments } = await import(
  '../.opencode/plugins/agent-supervisor/state.js'
).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') assert.fail('missing load transition: no initial supervisor state or persist intent');
  throw error;
});

function minimal() {
  return {
    planID: 'sample', runID: 'sample-1', plan: 'reviews/sample.md',
    maxWritersPerWorktree: 1, maxParallelReadOnlySeats: 7, maxFixRounds: 5,
    maxWriterContinuations: 2, maxSeatContinuations: 2, escalationModel: null,
    verificationActions: [{ id: 'syntax', argv: ['node', '--check', 'scripts/sample.mjs'] }],
    seats: [], requiredResultJoins: [],
    tasks: [{ id: 'task-1', dependsOn: [],
      brief: '.superpowers/sdd/sample/task-1-brief.md', report: '.superpowers/sdd/sample/task-1-report.md',
      writeScope: ['scripts/sample.mjs', '.superpowers/sdd/sample/task-1-report.md'], verification: ['syntax'] }],
  };
}

function minimalBoardInitializesImmutableState() {
  const board = minimal();
  const event = { type: 'load', board: validateBoard(board, root), migration: null };
  const result = reduceSupervisor(undefined, event);
  const { state, effects } = result;
  assert.equal(state.tasks['task-1'].phase, 'queued');
  assert.deepEqual(state, initialState(event.board, event.migration));
  assert.deepEqual(effects, [{ type: 'persist-state', id: 'sample:sample-1:seed' }]);
  assert.deepEqual(result, JSON.parse(JSON.stringify(result)));
  assert.deepEqual(reduceSupervisor(undefined, event), result);
  assert.deepEqual(reduceSupervisor(state, event), { state, effects: [] });
  assert.throws(() => { state.tasks['task-1'].phase = 'complete'; }, TypeError);
  assert.throws(() => effects.push({}), TypeError);
  board.tasks[0].id = 'changed';
  assert.equal(event.board.tasks[0].id, 'task-1');
  assert.deepEqual(nextAssignments(state, event.board), [{ taskID: 'task-1', role: 'writer' }]);
}

const fixtures = { minimalBoardInitializesImmutableState };
const selected = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(fixtures);
let failures = 0;
for (const name of selected) {
  try {
    assert.ok(Object.hasOwn(fixtures, name), 'unknown fixture');
    await fixtures[name]();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}`, error);
  }
}
console.log(`${selected.length - failures}/${selected.length} supervisor fixtures passed`);
if (failures) process.exitCode = 1;
