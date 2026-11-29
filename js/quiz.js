// Moteur de questions commun à tous les exercices à choix.
import { h, keys, stars, fr } from './ui.js';
import { addAnswer, finishLevel } from './store.js';

export const starsFor = (ratio, passRatio, fast) => {
  if (ratio < passRatio) return 0;
  if (ratio === 1) return fast ? 3 : 2;
  return ratio >= Math.max(0.95, passRatio) ? 2 : 1;
};
const needed = (pass, total) => Math.ceil(pass * total - 1e-9);
const seconds = (ms) => `${fr((ms / 1000).toFixed(1))} s`;

/**
 * next() -> { view, choices: [{label, value, key?, disabled?}], cols?, answer, explain(), onAnswer?(ok) }
 * total : nombre de questions (0 = entraînement sans fin).
 */
export function runQuiz(root, { next, total = 0, pass = 0.9, fastMs = 3500, timeLimit = 0, levelId, retry, nextHref, backHref }) {
  let index = 0, good = 0, spent = 0, q, started, locked, timer, delay, buttons = [];
  const counter = h('span'), score = h('span');
  const bar = h('i');
  const clock = h('i');
  const view = h('div.quiz-view');
  const feedback = h('div.feedback', { 'aria-live': 'polite' });
  const choices = h('div.choices');
  const box = h('div.quiz', h('div.quiz-status', counter, score), total ? h('div.bar', bar) : null,
    timeLimit ? h('div.bar.clock', clock) : null, view, choices, feedback);
  root.append(box);

  const updateStatus = (number) => {
    counter.textContent = total ? `Question ${number} / ${total}` : `${index} réponse${index > 1 ? 's' : ''}`;
    score.textContent = `✓ ${good}   ✗ ${index - good}`;
    bar.style.width = total ? `${(index / total) * 100}%` : '0';
  };

  function ask() {
    clearTimeout(delay);
    if (total && index >= total) return end();
    q = next();
    locked = false;
    updateStatus(index + 1);
    view.replaceChildren(q.view);
    feedback.replaceChildren();
    feedback.className = 'feedback';
    buttons = q.choices.map((c) => {
      const b = h('button.btn.choice', { disabled: c.disabled, onclick: () => answer(c.value, b) },
        c.label, c.key ? h('kbd', c.key.toUpperCase()) : null);
      b.dataset.value = String(c.value);
      return b;
    });
    choices.replaceChildren(...buttons);
    choices.style.setProperty('--cols', q.cols || Math.min(buttons.length, 3));
    window.scrollTo(0, 0);
    started = performance.now();
    if (timeLimit) {
      clock.style.transition = 'none';
      clock.style.width = '100%';
      void clock.offsetWidth;
      clock.style.transition = `width ${timeLimit}s linear`;
      clock.style.width = '0';
      timer = setTimeout(() => answer(null), timeLimit * 1000);
    }
  }

  function answer(value, button) {
    if (locked) return;
    locked = true;
    clearTimeout(timer);
    if (timeLimit) { clock.style.width = getComputedStyle(clock).width; clock.style.transition = 'none'; }
    const ok = String(value) === String(q.answer);
    spent += performance.now() - started;
    index++;
    if (ok) good++;
    addAnswer(ok);
    q.onAnswer?.(ok);
    for (const b of buttons) {
      b.disabled = true;
      if (b.dataset.value === String(q.answer)) b.classList.add('right');
    }
    if (!ok) button?.classList.add('wrong');
    updateStatus(index);
    if (ok) {
      feedback.className = 'feedback good';
      feedback.textContent = '✓ Bien joué';
      delay = setTimeout(ask, 650);
    } else {
      feedback.className = 'feedback bad';
      const go = h('button.btn.primary.continue', { onclick: ask }, 'Continuer');
      feedback.replaceChildren(h('strong', value === null ? '⏱ Temps écoulé' : '✗ Raté'), h('div', q.explain()), go);
      go.focus({ preventScroll: true });
      go.scrollIntoView({ block: 'nearest' });
    }
  }

  function end() {
    const ratio = good / total;
    const avg = spent / total;
    const got = starsFor(ratio, pass, avg <= fastMs);
    if (levelId) finishLevel(levelId, ratio, got);
    let tip = null;
    if (levelId && !got) tip = `Il faut au moins ${needed(pass, total)} bonnes réponses pour valider.`;
    else if (levelId && got < 3) tip = `★★★ : sans faute, en moins de ${seconds(fastMs)} par réponse en moyenne.`;
    box.replaceChildren(resultPanel({
      title: got ? 'Niveau réussi !' : levelId ? 'Pas encore…' : 'Série terminée',
      lines: [`${good} / ${total} bonnes réponses (${Math.round(ratio * 100)} %)`, `Temps moyen : ${seconds(avg)}`, tip],
      got: levelId ? got : null, retry, nextHref: got ? nextHref : null, backHref,
    }));
    box.querySelector('.result .primary')?.focus({ preventScroll: true });
  }

  const unbind = keys((k) => {
    if (locked) return k === 'Enter' || k === ' ' ? () => box.querySelector('.continue')?.click() : null;
    const i = q ? q.choices.findIndex((c) => c.key === k) : -1;
    return i >= 0 && !q.choices[i].disabled ? () => buttons[i].click() : null;
  });
  ask();
  return () => { clearTimeout(timer); clearTimeout(delay); unbind(); };
}

export function resultPanel({ title, lines, got, retry, nextHref, backHref }) {
  return h('div.panel.result', h('h2', title),
    got === null || got === undefined ? null : h('div.big', stars(got)),
    lines.filter(Boolean).map((l) => h('p', l)),
    h('div.row',
      nextHref ? h('a.btn.primary', { href: nextHref }, 'Niveau suivant') : null,
      retry ? h(`button.btn${nextHref ? '' : '.primary'}`, { onclick: retry }, 'Recommencer') : null,
      h('a.btn', { href: backHref }, 'Retour')));
}
