import test from 'node:test';
import assert from 'node:assert/strict';
import { formatTasks, parseTasks } from './tasks.js';

test('old notes become tasks and ticks survive saving', () => {
  const tasks = parseTasks('Pay Ravi 500\n\nनोट ₹');
  assert.deepEqual(tasks, [{ text: 'Pay Ravi 500', done: false }, { text: 'नोट ₹', done: false }]);
  tasks[0].done = true;
  assert.deepEqual(parseTasks(formatTasks([...tasks, { text: ' ', done: false }])), tasks);
});
