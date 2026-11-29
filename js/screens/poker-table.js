// Table de cash game à 6. Disposition inspirée des salles en ligne ; tous les dessins sont originaux.
import { PokerTable, BB, SB, BUY_IN } from '../poker-engine.js';
import { advice, positionOf, handClass, clampRaise, POSITIONS, OPEN, facingRaise } from '../poker-strategy.js';
import { botAction, BOTS } from '../poker-bots.js';
import { evaluate, describe } from '../poker-hand.js';
import { state, save, addAnswer } from '../store.js';
import { h, header, cardEl, keys } from '../ui.js';
import { handGrid } from './poker.js';
import { VERSION } from '../version.js';

// Délai de réflexion d'un adversaire, en millisecondes.
const SPEEDS = [[1500, '🐢 Lent'], [850, '🃏 Normal'], [350, '🐇 Rapide'], [0, '⚡ Direct']];
const SVG = 'http://www.w3.org/2000/svg';
// Places à l'écran (en %), dans le sens de parole en partant du héros. [x, y]
const PLACES = {
  // La place du bas est calée sur le bord inférieur, celle du haut sur le bord supérieur.
  tall: [[50, 99], [14, 60], [14, 31], [50, 1], [86, 31], [86, 60]],
  wide: [[50, 99], [13, 70], [13, 26], [50, 1], [87, 26], [87, 70]],
};

// La table reste en mémoire quand on change d'écran.
let table = null;
const ME = 0;
const money = (n) => n.toLocaleString('fr-FR');

function newTable() {
  const stack = state.poker.stack > 0 ? state.poker.stack : BUY_IN;
  return new PokerTable([{ name: 'Toi', stack, avatar: '#f6c453' }, ...BOTS.map((b) => ({ ...b }))]);
}

/** Piste en forme de stade : rebord bleu, bandes rouges et blanches aux deux extrémités. */
function track(tall) {
  const [w, h2] = tall ? [300, 470] : [640, 340];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h2}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'track');
  svg.setAttribute('aria-hidden', 'true');
  const pad = 20, r = (Math.min(w, h2) - pad * 2) / 2;
  const ends = tall
    ? [`M ${pad} ${pad + r} A ${r} ${r} 0 0 1 ${w - pad} ${pad + r}`, `M ${w - pad} ${h2 - pad - r} A ${r} ${r} 0 0 1 ${pad} ${h2 - pad - r}`]
    : [`M ${pad + r} ${h2 - pad} A ${r} ${r} 0 0 1 ${pad + r} ${pad}`, `M ${w - pad - r} ${pad} A ${r} ${r} 0 0 1 ${w - pad - r} ${h2 - pad}`];
  const rect = (extra) => `<rect x="${pad}" y="${pad}" width="${w - pad * 2}" height="${h2 - pad * 2}" rx="${r}" ${extra}/>`;
  svg.innerHTML = `<defs><radialGradient id="pfelt" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#1b2b45"/><stop offset=".7" stop-color="#0d1628"/><stop offset="1" stop-color="#080e1b"/></radialGradient></defs>`
    + rect('fill="none" stroke="#000" stroke-opacity=".45" stroke-width="34"')
    + rect('fill="url(#pfelt)" stroke="#1767c9" stroke-width="24"')
    + ends.map((d) => `<path d="${d}" fill="none" stroke="#e8edf5" stroke-width="24"/><path d="${d}" fill="none" stroke="#d6283c" stroke-width="24" stroke-dasharray="22 22"/>`).join('')
    + `<rect x="${pad + 12}" y="${pad + 12}" width="${w - pad * 2 - 24}" height="${h2 - pad * 2 - 24}" rx="${r - 12}" fill="none" stroke="#6fb2ff" stroke-opacity=".55" stroke-width="2"/>`
    + `<rect x="${pad - 12}" y="${pad - 12}" width="${w - pad * 2 + 24}" height="${h2 - pad * 2 + 24}" rx="${r + 12}" fill="none" stroke="#0b3f7e" stroke-width="3"/>`;
  return svg;
}

export function pokerTableScreen(root) {
  const prefs = state.poker;
  if (!table) table = newTable();
  const media = window.matchMedia('(min-width: 760px)');
  let timer;
  let tip = null;          // conseil calculé pour la décision en cours
  let aided = false;       // le conseil a été consulté avant d'agir
  let note = null;         // retour du coach
  let raiseTo = 0;
  let sheet = null;
  let shownBoard = table.board.length;
  const body = h('div.poker');
  const overlay = h('div');

  const myTurn = () => table.phase === 'playing' && table.toAct === ME;
  const persist = () => { prefs.stack = table.seats[ME].stack; save(); };

  function schedule() {
    clearTimeout(timer);
    if (table.phase !== 'playing') return;
    if (table.toAct === ME) {
      if (!tip) {
        tip = advice(table);
        const legal = table.legal();
        raiseTo = tip.amount ?? (legal.raise ? clampRaise(legal, table.currentBet ? table.currentBet * 3 : table.pot * 0.66) : 0);
        render();
      }
      return;
    }
    const step = () => {
      const move = botAction(table, table.seats[table.toAct]);
      table.act(move.type, move.amount);
      finishIfDone();
      render();
      schedule();
    };
    timer = setTimeout(step, prefs.speed);
  }

  function finishIfDone() {
    if (table.phase !== 'done' || table.counted === table.handNumber) return;
    table.counted = table.handNumber;
    prefs.hands++;
    prefs.net += table.result.net[ME];
    persist();
  }

  function deal() {
    if (table.phase === 'playing') return;
    const broke = table.seats[ME].stack <= 0;
    note = broke ? { ok: true, text: `Tu n’avais plus de jetons : tu te recaves avec ${money(BUY_IN)}.` } : null;
    tip = null;
    aided = false;
    shownBoard = 0;
    table.startHand();
    persist();
    finishIfDone();
    render();
    schedule();
  }

  function act(type) {
    if (!myTurn() || !tip) return;
    const legal = table.legal();
    if (type === 'call' && legal.check) type = 'check';
    const amount = type === 'raise' ? clampRaise(legal, raiseTo) : undefined;
    if (type === 'fold' && !legal.fold) type = 'check';
    // Parole et suivre sont la même intention : « payer ce qu'il faut, sans plus ».
    const family = (a) => (a === 'check' ? 'call' : a);
    const ok = tip.accept.map(family).includes(family(type));
    const expected = tip;
    if (!table.act(type, amount)) return;
    if (!aided) {
      prefs.decisions++;
      if (ok) prefs.good++;
      addAnswer(ok);
    }
    const verb = { fold: 'passer', check: 'faire parole', call: 'suivre', raise: 'miser ou relancer' };
    note = prefs.coach ? { ok, text: `${ok ? '✓ Bonne décision.' : `✗ Le repère disait plutôt : ${verb[expected.action]}.`} ${expected.why}${aided ? ' (Aide consultée : non compté.)' : ''}` } : null;
    tip = null;
    aided = false;
    persist();
    finishIfDone();
    render();
    schedule();
  }

  // ---- Panneaux ----
  function close() { sheet = null; overlay.replaceChildren(); }
  function open(title, content) {
    const el = h('div.sheet', { role: 'dialog', 'aria-label': title }, h('div.sheet-box',
      h('div.row.between', h('b', title), h('button.btn.close', { onclick: close, 'aria-label': 'Fermer' }, '✕')), content));
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    overlay.replaceChildren(el);
    sheet = el;
  }
  function openHelp() {
    if (!myTurn() || !tip) { open('Aide', h('p', 'Le conseil est disponible quand c’est à toi de parler.')); return; }
    aided = true;
    const me = table.seats[ME];
    const words = { fold: 'Passer', check: 'Faire parole', call: 'Suivre', raise: `Miser ou relancer à ${money(tip.amount || raiseTo)}` };
    const extra = [];
    if (table.street === 'preflop') {
      const cls = handClass(me.cards);
      const pos = positionOf(table, ME);
      if (!table.raises && OPEN[pos]) extra.push(h('h3', POSITIONS[pos].name), handGrid((x) => (OPEN[pos].has(x) ? 'raise' : 'fold'), cls));
      else if (table.raises === 1) extra.push(h('h3', 'Face à une relance'), handGrid((x) => facingRaise(x, pos === 'BB'), cls));
    }
    open('Conseil du coach', h('div', h('p', h('b', words[tip.action])), h('p', tip.why),
      h('p.warn', 'Repère pour débuter : le calcul après le flop suppose des mains adverses au hasard, ce qui est optimiste face à quelqu’un qui mise.'), ...extra));
  }

  // ---- Affichage ----
  const bigCard = (card, i, fresh) => {
    const el = cardEl(card || { r: '', s: '' }, { hidden: !card });
    if (fresh) { el.classList.add('deal-in'); el.style.animationDelay = `${i * 0.12}s`; }
    return el;
  };

  function seatEl(index, place) {
    const s = table.seats[index];
    const view = table.view(ME)[index];
    const playing = table.phase !== 'idle';
    const active = table.phase === 'playing' && table.toAct === index;
    const winner = table.phase === 'done' && table.result.won[index] > 0;
    const handName = table.phase === 'done' && table.result.showdown && !s.folded ? table.result.names[index]
      : index === ME && playing && !s.folded && table.board.length ? describe(evaluate([...s.cards, ...table.board])) : '';
    const mine = index === ME;
    return h(`div.pseat${mine ? '.me' : ''}${index === 3 && table.seats.length === 6 ? '.top' : ''}${active ? '.turn' : ''}${s.folded && playing ? '.folded' : ''}${winner ? '.winner' : ''}`,
      { style: `left:${place[0]}%;top:${place[1]}%` },
      playing && view.cards.length && !(s.folded && !mine) ? h('div.hole.four', view.cards.map((c) => bigCard(c))) : null,
      h('div.plate',
        h('span.avatar', { style: `--a:${s.avatar}` }, s.name[0]),
        h('span.pname', s.name),
        h('b.pstack', winner ? `+${money(table.result.won[index])}` : money(s.stack))),
      s.last && playing ? h('span.pact', s.last) : mine && playing ? h('span.pact.ghost', positionOf(table, ME)) : null,
      handName && (mine || table.phase === 'done') ? h('span.phand', handName) : null,
      playing && table.button === index ? h('span.dbtn', 'D') : null);
  }

  function betEl(index, place) {
    const s = table.seats[index];
    if (table.phase !== 'playing' || !s.bet) return null;
    // La mise est posée entre le joueur et le centre de la table.
    // Les places du bas et du haut sont calées sur les bords : leur mise part plus loin vers le centre.
    const [x, y] = index === 0 ? [50, 67] : index === 3 ? [50, 27] : [place[0] + (50 - place[0]) * 0.46, place[1] + (46 - place[1]) * 0.3];
    return h('div.pbet', { style: `left:${x}%;top:${y}%` }, h('i'), money(s.bet));
  }

  function center() {
    const playing = table.phase !== 'idle';
    const collected = table.pot - table.seats.reduce((n, s) => n + s.bet, 0);
    const fresh = table.board.length - shownBoard;
    const board = table.board.map((c, i) => bigCard(c, i - shownBoard, fresh > 0 && i >= shownBoard));
    let outcome = null;
    if (table.phase === 'done') {
      outcome = h('div.outcome', table.result.pots.map((pot, i) => h('div',
        `${table.result.pots.length > 1 ? (i ? `Pot annexe ${i} : ` : 'Pot principal : ') : ''}${pot.winners.map((w) => table.seats[w].name).join(' et ')} ${pot.winners.length > 1 ? 'partagent' : table.seats[pot.winners[0]].name === 'Toi' ? 'gagnes' : 'gagne'} ${money(pot.amount)}${pot.name ? ` · ${pot.name}` : ''}`)));
    }
    return h('div.pcenter',
      h('div.ptotal', playing && table.phase === 'playing' ? `Pot total : ${money(table.pot)}` : ''),
      h('div.board.four', board),
      collected > 0 && table.phase === 'playing' ? h('div.ppot', h('i'), `Pot : ${money(collected)}`) : null,
      outcome,
      table.phase === 'idle' ? h('div.plabel', `No-Limit Hold’em · ${SB}/${BB} · jetons fictifs`) : null);
  }

  function controls() {
    if (table.phase !== 'playing') {
      return [h('button.btn.primary.wide', { onclick: deal }, table.handNumber ? 'Main suivante' : 'Distribuer', h('kbd', 'Espace'))];
    }
    if (!myTurn() || !tip) {
      const who = table.seats[table.toAct].name;
      return [h('p.center.waiting', `${who} réfléchit…`)];
    }
    const legal = table.legal();
    const rows = [];
    let raiseButton = null;
    if (legal.raise) {
      const { min, max } = legal.raise;
      raiseTo = clampRaise(legal, raiseTo);
      const label = () => (raiseTo >= max ? `Tapis ${money(raiseTo)}` : `${table.currentBet ? 'Relancer à' : 'Miser'} ${money(raiseTo)}`);
      const text = h('b', label());
      const slider = h('input', { type: 'range', min, max, step: 1, value: raiseTo, 'aria-label': 'Montant de la relance',
        oninput: (e) => { raiseTo = Number(e.target.value); text.textContent = label(); } });
      const set = (v) => { raiseTo = clampRaise(legal, v); slider.value = raiseTo; text.textContent = label(); };
      const toCall = table.currentBet - table.seats[ME].bet;
      const potSized = (f) => table.currentBet + (table.pot + toCall) * f;
      const presets = table.street === 'preflop' && !table.raises
        ? [['Min', min], ['2,5 BB', BB * 2.5], ['3 BB', BB * 3], ['Pot', potSized(1)], ['Tapis', max]]
        : [['Min', min], ['½ pot', potSized(0.5)], ['⅔ pot', potSized(0.66)], ['Pot', potSized(1)], ['Tapis', max]];
      rows.push(h('div.presets', presets.map(([name, v]) => h('button', { onclick: () => set(v) }, name))), slider);
      raiseButton = h('button.pbtn.raise', { onclick: () => act('raise') }, text, h('kbd', 'R'));
      controls.bump = (d) => set(raiseTo + d * BB);
    } else controls.bump = null;
    rows.push(h('div.pbtns',
      h('button.pbtn.fold', { onclick: () => act('fold'), disabled: !legal.fold }, h('b', 'Passer'), h('kbd', 'P')),
      h('button.pbtn.call', { onclick: () => act('call') }, h('b', legal.check ? 'Parole' : legal.call >= table.seats[ME].stack ? `Tapis ${money(legal.call)}` : `Suivre ${money(legal.call)}`), h('kbd', 'S')),
      raiseButton));
    return rows;
  }

  function render() {
    const tall = !media.matches;
    const places = tall ? PLACES.tall : PLACES.wide;
    const felt = h(`div.ptable${tall ? '.tall' : '.wide'}`, track(tall), center(),
      table.seats.map((_, i) => seatEl(i, places[i])),
      table.seats.map((_, i) => betEl(i, places[i])));
    shownBoard = table.board.length;
    const speed = h('select.speed', { 'aria-label': 'Vitesse des adversaires', onchange: (e) => { prefs.speed = Number(e.target.value); e.target.blur(); save(); schedule(); } },
      SPEEDS.map(([ms, name]) => h('option', { value: ms, selected: ms === prefs.speed }, name)));
    body.replaceChildren(
      h('div.tools.second',
        speed,
        h('label', h('input', { type: 'checkbox', checked: prefs.coach, onchange: (e) => { prefs.coach = e.target.checked; note = null; save(); render(); } }), ' Coach'),
        h('button.link', { onclick: openHelp }, '💡 Aide'),
        h('span.pstats', prefs.hands ? `Bilan ${prefs.net >= 0 ? '+' : '−'}${money(Math.abs(prefs.net))}` : '')),
      felt,
      h(`div.coach${note ? (note.ok ? '.good' : '.bad') : ''}`, { 'aria-live': 'polite' }, note ? note.text : ''),
      h('div.actions.pactions', controls()));
  }

  const unbind = keys((k) => {
    if (sheet) return k === 'Escape' ? close : null;
    if (table.phase !== 'playing') return k === ' ' || k === 'Enter' ? deal : null;
    if (k === 'p') return () => act('fold');
    if (k === 's') return () => act('call');
    if (k === 'r') return () => act('raise');
    if (k === 'ArrowUp' && controls.bump) return () => controls.bump(1);
    if (k === 'ArrowDown' && controls.bump) return () => controls.bump(-1);
    return null;
  });
  const reflow = () => render();
  media.addEventListener('change', reflow);
  render();
  root.append(header('Cash game', '#/poker'), body,
    h('p.rules', `6 joueurs · blindes ${SB}/${BB} · cave de ${money(BUY_IN)} · adversaires simulés · jetons fictifs · v${VERSION}.`), overlay);
  schedule();
  return () => { clearTimeout(timer); media.removeEventListener('change', reflow); unbind(); };
}
