export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NOTES = [500, 200, 100, 50, 20, 10];

/** Throw bank notes from one or more elements into another, then nudge the target as they land. */
export function flyNotes(fromEls, target, notesPerSource = 1) {
  if (!target || !fromEls.length || prefersReducedMotion()) return;
  const end = target.getBoundingClientRect();
  const endX = end.left + end.width / 2;
  const endY = end.top + end.height / 2;
  let index = 0;

  fromEls.forEach(source => {
    const box = source.getBoundingClientRect();
    for (let n = 0; n < notesPerSource; n += 1, index += 1) {
      const value = NOTES[index % NOTES.length];
      const note = document.createElement('span');
      note.className = `money note fly-note v${value}`;
      note.textContent = value;
      note.setAttribute('aria-hidden', 'true');
      document.body.append(note);

      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const midX = (x + endX) / 2 + (Math.random() - 0.5) * 360;
      const midY = Math.min(y, endY) - 40 - Math.random() * 120;
      const spin = (Math.random() - 0.5) * 900;
      const flight = note.animate([
        { transform: `translate(${x}px, ${y}px) rotate(0deg) scale(0.4)`, opacity: 0 },
        { transform: `translate(${midX}px, ${midY}px) rotate(${spin / 2}deg) rotateY(180deg) scale(1.7)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${endX}px, ${endY}px) rotate(${spin}deg) rotateY(360deg) scale(0.5)`, opacity: 0.2 },
      ], { duration: 1000 + Math.random() * 350, delay: index * 55, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'both' });
      flight.finished.catch(() => {}).then(() => note.remove());
    }
  });

  target.animate(
    [{ scale: 1 }, { scale: 1.025 }, { scale: 0.995 }, { scale: 1 }],
    { duration: 450, delay: 850 + index * 40, easing: 'ease-out' }
  );
}
