import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { formatTasks, parseTasks } from '../../utils/tasks';

const STATUS = {
  loading: 'Loading',
  idle: 'Saves by itself',
  typing: 'Saving',
  saved: 'Saved',
};

/** To-do list that saves itself shortly after each change. */
export default function TodoList() {
  const [tasks, setTasks] = useState([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('loading'); // plus 'load-failed' and 'save-failed'
  const latest = useRef('');
  const saved = useRef(null); // null until loaded, so an unloaded list is never overwritten
  const saving = useRef(false);
  const timer = useRef();

  const load = useCallback(async () => {
    try {
      const notes = await dataService.getNotes();
      if (saved.current !== null && (saving.current || latest.current !== saved.current)) return; // typed meanwhile
      saved.current = notes;
      latest.current = notes;
      setTasks(parseTasks(notes));
      setStatus(s => (s === 'saved' ? s : 'idle'));
    } catch (err) {
      console.warn('Failed to load tasks:', err);
      if (saved.current === null) setStatus('load-failed');
    }
  }, []);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current || saved.current === null) return;
    saving.current = true;
    try {
      while (latest.current !== saved.current) {
        const notes = latest.current;
        await dataService.saveNotes(notes);
        saved.current = notes;
        setStatus('saved');
      }
    } catch (err) {
      console.warn('Failed to save tasks:', err);
      setStatus('save-failed');
    } finally {
      saving.current = false;
    }
  }, []);

  useEffect(() => {
    load();
    // Save when leaving the page, and pick up changes made on another device when coming back
    const onVisibility = () => {
      if (document.hidden) save();
      else if (latest.current === saved.current) load();
    };
    const onLeave = e => {
      if (saved.current !== null && latest.current !== saved.current) e.preventDefault();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onLeave);
      save();
    };
  }, [load, save]);

  const change = next => {
    latest.current = formatTasks(next);
    setTasks(next);
    setStatus('typing');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  };

  const edit = (index, changes) => change(tasks.map((t, i) => (i === index ? { ...t, ...changes } : t)));

  // Also runs on leaving the box, so a typed task is not lost if Add is never pressed
  const addTask = e => {
    e.preventDefault();
    if (!draft.trim()) return;
    change([...tasks, { text: draft.trim(), done: false }]);
    setDraft('');
  };

  const locked = status === 'loading' || status === 'load-failed';
  const failed = status.endsWith('-failed');

  return (
    <section className="panel tally">
      <div className="tally-head">
        <div>
          <h2 className="panel-title" id="todo-title">To-do list</h2>
          <p className="panel-sub" role="status">
            {status === 'load-failed' ? 'Could not load your tasks' : status === 'save-failed' ? 'Not saved yet' : STATUS[status]}
          </p>
        </div>
        {failed && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={status === 'load-failed' ? load : save}>Try again</button>
        )}
      </div>
      <ul className="todo" aria-labelledby="todo-title">
        {tasks.map((task, i) => (
          <li key={i} className={task.done ? 'is-done' : undefined}>
            <input type="checkbox" checked={task.done} aria-label={`Done: ${task.text}`} onChange={e => edit(i, { done: e.target.checked })} />
            <input type="text" className="todo-text" value={task.text} aria-label="Task" onChange={e => edit(i, { text: e.target.value })} onBlur={save} />
            <button type="button" className="btn-icon" title="Delete task" aria-label={`Delete task: ${task.text}`} onClick={() => change(tasks.filter((_, n) => n !== i))}>
              <Trash2 size={16} strokeWidth={1.5} />
            </button>
          </li>
        ))}
      </ul>
      <form className="todo-add" onSubmit={addTask}>
        <input type="text" className="form-input" placeholder="Add a task" aria-label="New task" value={draft} disabled={locked} onChange={e => setDraft(e.target.value)} onBlur={addTask} />
        <button type="submit" className="btn btn-secondary" disabled={locked}>
          <Plus size={16} strokeWidth={1.5} />
          <span>Add</span>
        </button>
      </form>
    </section>
  );
}
