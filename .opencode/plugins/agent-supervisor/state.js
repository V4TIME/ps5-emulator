function cloneJSON(value) {
  return JSON.parse(JSON.stringify(value));
}

function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}

const providers = {
  'seat-1': 'xingchi3', 'seat-2': 'keyruo', 'seat-3': 'omniai', 'seat-4': 'openminds2',
  'seat-5': 'xingchi', 'seat-6': 'xingchi2', 'seat-7': 'xingchi4',
};

function validateSeats({ seats, requiredResultJoins: joins }) {
  if (!seats.length && !joins.length) return;
  if (seats.length !== 7 || new Set(seats.map(s => s.id)).size !== 7 ||
      joins.length !== 7 || new Set(joins).size !== 7) throw new Error('invalid seven-seat join');
  for (const seat of seats) {
    if (!Object.hasOwn(providers, seat.id) || !joins.includes(seat.id) ||
        seat.model !== `${providers[seat.id]}/gpt-6.3-astra#max` || seat.weight !== 1 ||
        seat.role !== 'analysis' || !seat.scope) throw new Error('invalid analysis seat');
  }
}

export function validateBoard(board) {
  validateSeats(board);
  return freezeDeep(cloneJSON(board));
}

export function initialState(board) {
  return freezeDeep({
    planID: board.planID,
    runID: board.runID,
    revision: 0,
    analysis: { status: board.seats.length ? 'pending' : 'complete', results: {} },
    tasks: Object.fromEntries(board.tasks.map(task => [task.id, {
      phase: 'queued', status: 'pending', reviewResults: {},
    }])),
  });
}

function transition(state, key) {
  const effects = key ? [{ type: 'persist-state', id: `${state.planID}:${state.runID}:${key}` }] : [];
  return freezeDeep({ state, effects });
}

export function reduceSupervisor(state, event) {
  if (event?.type === 'load') {
    if (state) return transition(cloneJSON(state));
    return transition(initialState(event.board, event.migration), 'seed');
  }
  if (event?.type === 'analysis-result') {
    const next = cloneJSON(state);
    const { results } = next.analysis;
    const { seatID, sessionID, reportID, outcome, disposition } = event.result;
    if (next.analysis.status !== 'pending' || !Object.hasOwn(providers, seatID) || results[seatID]) {
      return transition(next);
    }
    results[seatID] = { sessionID, reportID, outcome, disposition };
    if (Object.keys(results).length === 7) next.analysis.status = 'complete';
    next.revision++;
    return transition(next, seatID);
  }
  throw new Error('unsupported supervisor event');
}

export function nextAssignments(state, board) {
  if (state.analysis.status !== 'complete') {
    return freezeDeep(board.requiredResultJoins.filter(id => !state.analysis.results[id]).map(seatID => {
      const { model, role, scope } = board.seats.find(seat => seat.id === seatID);
      return { seatID, model, role, scope };
    }));
  }
  const task = board.tasks.find(candidate => state.tasks[candidate.id].status !== 'complete');
  return task ? freezeDeep([{ taskID: task.id, role: 'writer' }]) : freezeDeep([]);
}
