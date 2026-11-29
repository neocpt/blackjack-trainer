// Tutoriel pas à pas pour débutants, puis lexique.
import { h, header, cardsEl } from '../ui.js';

const c = (...list) => cardsEl(list.map((x) => ({ r: x.slice(0, -1), s: x.slice(-1) })), { small: true });
const hand = (label, ...list) => h('div.example', c(...list), h('small', label));

const STEPS = [
  ['Le but', () => [
    h('p', 'Tu joues ', h('b', 'seul contre le croupier'), '. Il faut finir plus près de 21 que lui, sans jamais dépasser.'),
    h('p', 'Dépasser 21, c’est « sauter » : tu perds tout de suite.')]],
  ['La valeur des cartes', () => [
    h('p', 'De 2 à 10 : la valeur écrite. J, Q et K (les figures) valent 10.'),
    hand('7 + K = 17', '7♠', 'K♥'),
    h('p', 'L’As vaut 11, ou 1 si 11 te faisait dépasser 21.')]],
  ['Main dure ou souple', () => [
    hand('As + 6 = 17 « souple » : l’As compte 11', 'A♠', '6♦'),
    h('p', 'Main ', h('b', 'souple'), ' : tu peux tirer sans risque de sauter, l’As repassera à 1 si besoin.'),
    hand('As + 6 + 9 = 16 « dur » : l’As compte 1', 'A♠', '6♦', '9♣'),
    h('p', 'Main ', h('b', 'dure'), ' : pas d’As compté 11.')]],
  ['Une manche', () => [
    h('p', 'Tu mises, puis tu reçois 2 cartes. Tu vois une carte du croupier.'),
    hand('Le croupier montre un 6', '6♣'),
    hand('Toi : 10 + 2 = 12', '10♥', '2♠'),
    h('p', 'Tu joues en premier. Ensuite le croupier tire jusqu’à avoir au moins 17 : il n’a aucun choix.')]],
  ['Tes choix', () => [
    h('ul',
      h('li', h('b', 'Tirer'), ' : prendre une carte.'),
      h('li', h('b', 'Rester'), ' : t’arrêter là.'),
      h('li', h('b', 'Doubler'), ' : doubler ta mise et recevoir une seule carte.'),
      h('li', h('b', 'Séparer'), ' : avec deux cartes de même valeur, en faire deux mains (avec une seconde mise).'),
      h('li', h('b', 'Abandonner'), ' (si le casino le permet) : récupérer la moitié de ta mise.')),
    h('p', 'Un ', h('b', 'blackjack'), ' (As + carte à 10 dès le départ) paie 3 contre 2.')]],
  ['Le tableau', () => [
    h('p', 'Pour chaque main, il existe un coup qui perd le moins à long terme : la ', h('b', 'stratégie de base'), '.'),
    h('p', 'On la lit dans un tableau : la ligne est ta main, la colonne la carte visible du croupier. T = tirer, R = rester, D = doubler, S = séparer.'),
    h('p', 'Elle réduit l’avantage du casino sans le supprimer. C’est ce que tu vas apprendre ici.')]],
];

const GLOSSARY = [
  ['Sabot', 'La boîte contenant les paquets mélangés (souvent 6).'],
  ['Carte de coupe', 'Repère placé dans le sabot : quand on l’atteint, on mélange à nouveau.'],
  ['Carte cachée', 'Seconde carte du croupier, face contre table (règle américaine). En France et en Europe, il la tire souvent après les joueurs.'],
  ['17 souple (S17 / H17)', 'As + 6. S17 : le croupier reste. H17 : il tire.'],
  ['Assurance', 'Pari à part quand le croupier montre un As : la moitié de ta mise, payé 2 contre 1 s’il a un blackjack. Perdant sauf à un compte élevé.'],
  ['Compte courant', 'Total des +1 et −1 des cartes vues depuis le dernier mélange.'],
  ['Compte vrai', 'Compte courant divisé par le nombre de paquets restants.'],
  ['Déviation / indice', 'À partir d’un certain compte vrai (l’indice), le meilleur coup n’est plus celui du tableau.'],
  ['Unité', 'Ta mise de base. Les mises s’expriment en multiples de cette unité.'],
  ['Pari 2+1 (21+3)', 'Pari annexe sur tes deux cartes et la première du croupier : couleur, tierce, brelan ou tierce flush. Il coûte cher à long terme.'],
];

export function rulesScreen(root) {
  let i = 0;
  const card = h('div.panel');
  const draw = () => {
    const [title, content] = STEPS[i];
    const last = i === STEPS.length - 1;
    card.replaceChildren(
      h('small', `Étape ${i + 1} / ${STEPS.length}`), h('h2', title), ...content(),
      h('div.row',
        i ? h('button.btn', { onclick: () => { i--; draw(); } }, 'Précédent') : '',
        last ? h('a.btn.primary', { href: '#/strategy/s1' }, 'Passer au niveau 1')
          : h('button.btn.primary', { onclick: () => { i++; draw(); } }, 'Suivant')));
  };
  draw();
  root.append(header('Règles et lexique', '#/blackjack'), card,
    h('div.panel', h('h2', 'Lexique'), h('dl', GLOSSARY.map(([t, d]) => [h('dt', t), h('dd', d)]))),
    h('div.panel', h('h2', 'Avant d’imaginer le vrai casino'),
      h('ul',
        h('li', 'Même bien appliqué, le comptage donne au mieux un avantage très faible, de l’ordre de 1 %.'),
        h('li', 'Les écarts sont énormes : on peut perdre longtemps en jouant parfaitement, et perdre tout son argent.'),
        h('li', 'Les machines qui mélangent en continu rendent le comptage inutile.'),
        h('li', 'Un casino peut repérer un compteur et lui refuser de jouer. Tout appareil d’aide est interdit.')),
      h('p.rules', 'Joueurs Info Service : 09 74 75 13 13.')),
    h('p.rules', 'Les règles varient d’un casino à l’autre : choisis les tiennes dans ', h('a', { href: '#/settings' }, 'les réglages'), '.'));
}
