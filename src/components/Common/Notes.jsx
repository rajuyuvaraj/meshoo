import React, { useState, useEffect, useRef, useCallback } from 'react';
import { dataService } from '../../services/dataService';

const STATUS = {
  loading: 'Loading',
  idle: 'Saves by itself as you type',
  typing: 'Saving',
  saved: 'Saved',
};

/** Free-text notes that save themselves shortly after typing stops. */
export default function Notes() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('loading'); // plus 'load-failed' and 'save-failed'
  const latest = useRef('');
  const saved = useRef(null); // null until loaded, so an unloaded note is never overwritten
  const saving = useRef(false);
  const timer = useRef();

  const load = useCallback(async () => {
    try {
      const notes = await dataService.getNotes();
      if (saved.current !== null && (saving.current || latest.current !== saved.current)) return; // typed meanwhile
      saved.current = notes;
      latest.current = notes;
      setText(notes);
      setStatus(s => (s === 'saved' ? s : 'idle'));
    } catch (err) {
      console.warn('Failed to load notes:', err);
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
      console.warn('Failed to save notes:', err);
      setStatus('save-failed');
    } finally {
      saving.current = false;
    }
  }, []);

  useEffect(() => {
    load();
    // Save when leaving the page, and pick up notes written on another device when coming back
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

  const handleChange = e => {
    latest.current = e.target.value;
    setText(e.target.value);
    setStatus('typing');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 800);
  };

  const failed = status.endsWith('-failed');

  return (
    <section className="panel tally">
      <div className="tally-head">
        <div>
          <h2 className="panel-title" id="notes-title">Notes</h2>
          <p className="panel-sub" role="status">
            {status === 'load-failed' ? 'Could not load your notes' : status === 'save-failed' ? 'Not saved yet' : STATUS[status]}
          </p>
        </div>
        {failed && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={status === 'load-failed' ? load : save}>Try again</button>
        )}
      </div>
      <textarea
        className="form-input notes-input"
        aria-labelledby="notes-title"
        placeholder="Type anything"
        value={text}
        disabled={status === 'loading' || status === 'load-failed'}
        onChange={handleChange}
        onBlur={save}
      />
    </section>
  );
}
