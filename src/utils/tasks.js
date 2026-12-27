const DONE = '[x] ';

/** Tasks are kept as plain text, one per line, so notes typed before the to-do list became tasks. */
export function parseTasks(text) {
  return text.split('\n').filter(line => line.trim()).map(line => (
    line.startsWith(DONE) ? { text: line.slice(DONE.length), done: true } : { text: line, done: false }
  ));
}

export function formatTasks(tasks) {
  return tasks.filter(t => t.text.trim()).map(t => (t.done ? DONE : '') + t.text).join('\n');
}
