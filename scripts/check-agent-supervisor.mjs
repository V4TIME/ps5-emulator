import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

function sevenSeats() {
  const board = minimal();
  const providers = ['xingchi3', 'keyruo', 'omniai', 'openminds2', 'xingchi', 'xingchi2', 'xingchi4'];
  board.seats = providers.map((provider, i) => ({
    id: `seat-${i + 1}`, model: `${provider}/gpt-6.3-astra#max`, role: 'analysis',
    scope: `surface-${i + 1}`, weight: 1,
  }));
  board.requiredResultJoins = board.seats.map(seat => seat.id);
  return board;
}

function resultEvent(n, overrides = {}) {
  return { type: 'analysis-result', result: {
    seatID: `seat-${n}`, sessionID: `ses_example${n}`, reportID: `report-${n}`,
    outcome: 'PASS', disposition: 'resolved', ...overrides,
  } };
}

function validBoardInitializesSevenSeatsOnce() {
  const input = sevenSeats();
  input.seats.reverse();
  const board = validateBoard(input, root);
  let state = initialState(board);
  const proposals = nextAssignments(state, board);
  assert.equal(proposals.length, 7);
  assert.deepEqual(proposals[0], { seatID: 'seat-1', model: 'xingchi3/gpt-6.3-astra#max',
    role: 'analysis', scope: 'surface-1' });
  const receipts = new Set();
  for (const n of [6, 4, 5, 3, 1, 7, 2]) {
    const event = resultEvent(n);
    const step = reduceSupervisor(state, event);
    assert.equal(step.effects.length, 1);
    assert.equal(step.effects[0].type, 'persist-state');
    receipts.add(step.effects[0].id);
    state = step.state;
    assert.deepEqual(reduceSupervisor(state, event), { state, effects: [] });
    assert.equal(Object.keys(state.analysis.results).length, receipts.size);
    if (n !== 2) assert.ok(nextAssignments(state, board).every(p => p.role === 'analysis' && p.seatID !== event.result.seatID));
  }
  assert.equal(receipts.size, 7);
  assert.equal(state.analysis.status, 'complete');
  assert.deepEqual(nextAssignments(state, board), [{ taskID: 'task-1', role: 'writer' }]);

  for (const mutate of [
    b => b.seats.pop(), b => b.seats.push({ ...b.seats[0], id: 'seat-8' }),
    b => { b.seats[0].model = b.seats[1].model; }, b => { b.seats[1].weight = 2; },
    b => { b.seats[0].role = 'writer'; }, b => { b.seats[0].scope = ''; },
    b => b.requiredResultJoins.pop(), b => { b.requiredResultJoins[0] = 'seat-3'; },
  ]) {
    const invalid = sevenSeats();
    mutate(invalid);
    assert.throws(() => validateBoard(invalid, root), /seat|join/);
  }
}

function consoleBoard() {
  return JSON.parse(readFileSync(resolve(root, '.opencode/agent-supervisor.json'), 'utf8'));
}

function manifestIsDeclarative() {
  assert.throws(() => validateBoard({ ...minimal(), enabled: true }, root), /board/);
  const board = validateBoard(consoleBoard(), root);
  assert.equal(board.plan, 'reviews/console-2.2-plan.md');
  assert.equal(board.escalationModel, null);
  assert.deepEqual(board.tasks.map(task => task.dependsOn), [[], ['task-1'], ['task-1', 'task-2'], ['task-3']]);
  assert.equal(Object.hasOwn(board.tasks[0], 'report'), false);
  for (const task of board.tasks) {
    assert.equal(task.brief, `.superpowers/sdd/console-2.2-plan/${task.id}-brief.md`);
    if (task.id !== 'task-1') {
      assert.equal(task.report, `.superpowers/sdd/console-2.2-plan/${task.id}-report.md`);
      assert.ok(task.writeScope.includes(task.report));
    }
  }
  for (const change of [
    { enabled: true }, { mode: 'dispatch' }, { state: {} }, { maxWritersPerWorktree: 2 },
    { maxParallelReadOnlySeats: 8 }, { maxFixRounds: 6 }, { maxWriterContinuations: 3 },
    { maxSeatContinuations: 3 }, { escalationModel: 'unverified' },
  ]) assert.throws(() => validateBoard({ ...board, ...change }, root), /board/);
  for (const mutate of [
    b => { b.tasks[0].phase = 'complete'; }, b => { b.seats[1].enabled = true; },
    b => { b.tasks[1].verification = ['undeclared']; }, b => b.verificationActions.push(b.verificationActions[0]),
    b => { b.verificationActions[0].argv = ['sh', '-c', 'anything']; },
    b => { b.verificationActions[0].argv = ['cargo', 'test']; },
    b => { b.verificationActions[0].argv = ['node', '--check', '${input}']; },
    b => { b.tasks[0].report = 'invented.md'; }, b => { delete b.tasks[1].report; },
    b => { delete b.migration; }, b => { b.migration.acceptedCommits[1] = 'bad'; },
    b => { b.migration.implementationCommit = 'bad'; }, b => { b.migration.ledger = 'other.md'; },
    b => { b.seats = b.requiredResultJoins = []; },
  ]) {
    const invalid = consoleBoard();
    mutate(invalid);
    assert.throws(() => validateBoard(invalid, root));
  }
}

const fixtures = { minimalBoardInitializesImmutableState, validBoardInitializesSevenSeatsOnce, manifestIsDeclarative };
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
