// Régressions signalées par les testeurs (coach de la table).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachDecision, DEFAULT_RULES } from '../js/engine.js';

const R = { ...DEFAULT_RULES, hole: 'US' };

const cards = (...r) => r.map((x) => ({ r: x, s: '♠' }));
const can = { double: true, split: true, surrender: false };
const ask = (hand, up, tc, { rules = R, counter = true, perms = can } = {}) =>
  coachDecision(cards(...hand), up, rules, perms, tc, counter).expected;

test('l’abandon n’est jamais écrasé par une déviation', () => {
  const rules = { ...R, surrender: true };
  const perms = { ...can, surrender: true };
  for (const tc of [-3, -1, 0, 2, 6]) {
    assert.equal(ask(['10', '6'], '10', tc, { rules, perms }), 'R');
    assert.equal(ask(['10', '5'], '10', tc, { rules, perms }), 'R');
  }
});

test('aucun indice S17 appliqué en H17', () => {
  assert.equal(ask(['6', '5'], 'A', 0, { rules: { ...R, dealer: 'H17' } }), 'D');
  assert.equal(ask(['10', '6'], '10', 5, { rules: { ...R, dealer: 'H17' } }), 'H');
});

test('sans carte cachée : indices de tirage gardés, doubles contre 10 et As retirés', () => {
  const rules = { ...R, hole: 'ENHC' };
  assert.equal(ask(['6', '5'], 'A', 6, { rules }), 'H');
  assert.equal(ask(['6', '4'], '10', 6, { rules }), 'H');
  assert.equal(ask(['10', '6'], '10', 1, { rules }), 'S');
  assert.equal(ask(['5', '4'], '2', 2, { rules }), 'D');
});

test('5,5 se joue comme un 10 ; une paire séparée ne suit pas l’indice du total', () => {
  assert.equal(ask(['5', '5'], '10', 5), 'D');
  assert.equal(ask(['5', '5'], '10', 2), 'H');
  assert.equal(ask(['8', '8'], '10', 5), 'P');
  assert.equal(ask(['6', '6'], '3', 4), 'P');
});

test('le mode compteur juge sur le compte, le mode tableau sur le tableau', () => {
  assert.equal(ask(['10', '6'], '10', 5), 'S');
  assert.equal(ask(['10', '6'], '10', 5, { counter: false }), 'H');
  assert.equal(ask(['10', '10'], '5', 5), 'P');
  assert.equal(ask(['4', '3', '9'], 'K', 1), 'S');
});
