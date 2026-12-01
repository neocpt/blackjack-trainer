// Tous les niveaux sont décrits ici : en ajouter un = ajouter un objet à la liste.
// Ne jamais changer un `id` existant : la progression des joueurs y est rattachée.
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const ALL_PAIRS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'A'];

export const STRATEGY_LEVELS = [
  { id: 's1', title: 'Les évidences', desc: 'Petites mains et grosses mains', questions: 10,
    cells: [['hard', [8, 17, 18]]],
    tip: ['Avec 8 ou moins, impossible de sauter : <b>tire</b>.', 'Avec 17 ou plus (main dure) : <b>reste</b>.'] },
  { id: 's2', title: 'La zone dangereuse', desc: 'Mains dures de 12 à 16',
    cells: [['hard', range(12, 16)]],
    tip: ['Croupier <b>2 à 6</b> : il est faible, il risque de sauter, tu <b>restes</b>.', 'Croupier <b>7 à As</b> : il est fort, tu <b>tires</b>.', 'Exception : avec <b>12</b>, tu tires aussi contre 2 et 3.'] },
  { id: 's3', title: 'Doubler', desc: '9, 10 et 11',
    cells: [['hard', [9, 10, 11]]],
    tip: ['<b>11</b> : ton meilleur total pour doubler. Sans carte cachée, on tire contre 10 et As.', '<b>10</b> : double contre 2 à 9.', '<b>9</b> : double seulement contre 3 à 6.'] },
  { id: 's4', title: 'Bilan mains dures', desc: 'Tous les totaux sans As',
    cells: [['hard', range(8, 18)]],
    tip: ['Mélange des trois premiers niveaux.'] },
  { id: 's5', title: 'Petites mains souples', desc: 'A,2 à A,6',
    cells: [['soft', range(13, 17)]],
    tip: ['Une main souple contient un As compté 11 : une carte ne peut pas te faire sauter.', 'On ne <b>reste</b> jamais : on tire, ou on double contre un croupier faible.', 'L’escalier : A2/A3 doublent contre 5-6, A4/A5 contre 4-6, A6 contre 3-6.'] },
  { id: 's6', title: 'Grandes mains souples', desc: 'A,7 à A,9',
    cells: [['soft', range(18, 20)]],
    tip: ['<b>A,7</b> est la main piège : elle peut doubler, rester ou tirer selon le croupier.', '<b>A,8</b> et <b>A,9</b> : presque toujours rester.'] },
  { id: 's7', title: 'Paires faciles', desc: 'As, 8, 5 et bûches',
    cells: [['pair', ['5', '8', 'T', 'A']]],
    tip: ['<b>As</b> et <b>8</b> : on sépare. Sans carte cachée, exceptions : As contre As, et 8 contre 10 ou As, où l’on tire.', '<b>10,10</b> : jamais séparer, 20 est excellent.', '<b>5,5</b> : jamais séparer, joue-le comme un 10.'] },
  { id: 's8', title: 'Toutes les paires', desc: '2, 3, 4, 6, 7, 9 et le reste',
    cells: [['pair', ALL_PAIRS]],
    tip: ['2, 3 et 7 : on sépare surtout contre les cartes faibles et le 7.', '<b>9,9</b> : on sépare sauf contre 7, 10 et As.'] },
  { id: 's9', title: 'Le grand mélange', desc: 'Tout le tableau', questions: 30,
    cells: [['hard', range(8, 18)], ['soft', range(13, 20)], ['pair', ALL_PAIRS]],
    tip: ['Tout est mélangé. Vise la précision avant la vitesse.'] },
  { id: 's10', title: 'Maître du tableau', desc: '50 mains, 6 secondes par main', questions: 50, timeLimit: 6, pass: 0.96,
    cells: [['hard', range(9, 17)], ['soft', range(13, 19)], ['pair', ALL_PAIRS]],
    tip: ['L’examen final : 2 erreurs au maximum, et le chrono tourne.'] },
];

export const COUNT_LEVELS = [
  { id: 'c1', type: 'value', title: 'La valeur des cartes', desc: '+1, 0 ou −1', questions: 20,
    tip: ['<b>Pourquoi compter ?</b> Quand il reste beaucoup de 10 et d’As, les cartes à venir favorisent le joueur : le compte te dit quand miser plus.', 'Système <b>Hi-Lo</b>, le plus répandu.', '<b>2, 3, 4, 5, 6</b> → <b>+1</b>', '<b>7, 8, 9</b> → <b>0</b>', '<b>10, J, Q, K, As</b> → <b>−1</b>'] },
  { id: 'c2', type: 'pair', title: 'Par deux', desc: 'Additionner deux cartes d’un coup', questions: 20,
    tip: ['Les joueurs rapides lisent les cartes par paires.', 'Une carte +1 et une carte −1 <b>s’annulent</b> : le total est 0, passe à la suite.'] },
  { id: 'c3', type: 'stream', title: 'Premier compte', desc: '10 cartes, une à une', cards: 10, ms: 1600, group: 1,
    tip: ['Le <b>compte courant</b> part de 0. Ajoute la valeur de chaque carte vue.', 'Ne retiens qu’un seul nombre.'] },
  { id: 'c4', type: 'stream', title: 'Plus vite', desc: '20 cartes', cards: 20, ms: 1100, group: 1,
    tip: ['Ne dis plus « roi, donc moins un » : vois directement la valeur.'] },
  { id: 'c5', type: 'stream', title: 'Les paires qui filent', desc: '26 cartes, deux par deux', cards: 26, ms: 1300, group: 2,
    tip: ['Annule les paires +1/−1 au premier coup d’œil.'] },
  { id: 'c6', type: 'stream', title: 'Le paquet presque entier', desc: '51 cartes, trois par trois', cards: 51, ms: 1200, group: 3,
    tip: ['51 cartes défilent : il en reste une cachée, le compte final n’est donc pas forcément 0.'] },
  { id: 'c7', type: 'decks', title: 'Paquets restants', desc: 'Estimer le sabot à l’œil', questions: 12,
    tip: ['Pour le compte vrai, il faut savoir combien de paquets il <b>reste</b>.', 'Regarde le bac de défausse (6 jeux au départ) et estime au demi-paquet près.', 'Restant = 6 − défaussés.'] },
  { id: 'c8', type: 'true', title: 'Le compte vrai', desc: 'Compte courant ÷ paquets restants', questions: 15,
    tip: ['<b>Compte vrai = compte courant ÷ paquets restants</b>.', 'Dans ce jeu on arrondit <b>vers le bas</b> : 2,7 → 2 ; −1,5 → −2.', 'Exemple : +8 avec 3 paquets restants → +2,66 → <b>+2</b>.'] },
  { id: 'c9', type: 'bet', title: 'Bien miser', desc: 'Adapter la mise au compte', questions: 15,
    tip: ['Un compte vrai élevé = beaucoup de 10 et d’As restants : l’avantage passe de ton côté.', 'Tu gagnes à peine plus de mains, mais plus de <b>blackjacks</b> (payés 3 pour 2) et plus de <b>doubles</b> gagnants : une mise rapporte en moyenne <b>−2,8 %</b> à −4 et <b>+3,9 %</b> à +6.', 'Les bons comptes sont rares (une main sur quatre) : il faut <b>miser plus</b> à ce moment-là, sinon le compte ne sert à rien.', 'Échelle d’exemple : ≤+1 → <b>1</b> · +2 → <b>2</b> · +3 → <b>4</b> · +4 → <b>6</b> · ≥+5 → <b>8</b> unités.'] },
  { id: 'c10', type: 'deviation', title: 'Les déviations', desc: 'Quand le compte change la décision', questions: 20,
    tip: ['Certaines décisions changent quand le compte vrai atteint un seuil (« indice »).', 'À connaître d’abord : <b>assurance</b> à partir de +3, <b>16 contre 10</b> rester à partir de 0, <b>15 contre 10</b> rester à partir de +4.', 'Ces indices valent pour un croupier qui <b>reste sur 17 souple (S17)</b>. Sans carte cachée, les doubles et séparations contre 10 ou As sont retirés.', 'Quand le tableau dit d’abandonner (si c’est autorisé), l’abandon reste prioritaire.'] },
];

export const POKER_LEVELS = [
  { id: 'p1', type: 'duel', title: 'Qui gagne ?', desc: 'Comparer deux mains', questions: 15,
    tip: ['Chaque joueur prend ses <b>5 meilleures cartes</b> parmi ses 2 cartes et les 5 du tableau.', 'À combinaison égale, la hauteur puis les cartes d’accompagnement départagent.'] },
  { id: 'p2', type: 'best', title: 'Lire sa main', desc: 'Trouver sa meilleure combinaison', questions: 15,
    tip: ['Regarde d’abord les couleurs (5 identiques ?), puis les suites, puis les cartes de même hauteur.'] },
  { id: 'p3', type: 'open', positions: ['UTG'], title: 'Mains de départ : UTG', desc: 'Le premier à parler joue serré', questions: 20, fastMs: 4000,
    tip: ['Avant le flop, la plupart des mains se <b>passent</b>.', 'Premier à parler, cinq joueurs peuvent encore avoir mieux : on ne joue que du solide.', 'Quand tu joues, <b>relance</b> au lieu de seulement suivre la grosse blinde.'] },
  { id: 'p4', type: 'open', positions: ['HJ', 'CO'], title: 'Mains de départ : HJ et CO', desc: 'Plus tu parles tard, plus tu élargis', questions: 20, fastMs: 4000,
    tip: ['Moins de joueurs restent à parler : tu peux ouvrir davantage de mains.'] },
  { id: 'p5', type: 'open', positions: ['BTN', 'SB'], title: 'Bouton et petite blinde', desc: 'Les places où l’on attaque', questions: 20, fastMs: 4000,
    tip: ['Au <b>bouton</b>, tu parleras en dernier à tous les tours suivants : tu joues beaucoup de mains.', 'En <b>petite blinde</b>, un peu moins : après le flop tu parleras en premier.'] },
  { id: 'p6', type: 'facing', title: 'Face à une relance', desc: 'Sur-relancer, suivre ou passer', questions: 20, fastMs: 5000,
    tip: ['Quelqu’un a relancé : il a souvent une bonne main. Tu <b>resserres</b>.', 'Sur-relance avec le meilleur, suis avec les mains qui jouent bien après le flop.', 'En grosse blinde tu as déjà payé une partie : tu défends plus large.'] },
  { id: 'p7', type: 'outs', title: 'Compter ses outs', desc: 'Les cartes qui t’améliorent', questions: 12, fastMs: 9000,
    tip: ['Tirage couleur : <b>9</b> outs.', 'Tirage quinte par les deux bouts : <b>8</b>. Par le ventre : <b>4</b>.', 'Paire servie vers un brelan : <b>2</b>. Double paire vers un full : <b>4</b>.', 'Quand deux tirages se cumulent, ne compte pas deux fois la même carte.'] },
  { id: 'p8', type: 'rule', title: 'La règle des 2 et 4', desc: 'Transformer des outs en pourcentage', questions: 15,
    tip: ['Au <b>flop</b>, avec deux cartes à venir : outs × <b>4</b>.', 'Au <b>tournant</b>, une carte à venir : outs × <b>2</b>.', 'Attention : « × 4 » ne vaut que si tu verras les deux cartes sans payer de nouveau (tapis au flop par exemple).'] },
  { id: 'p9', type: 'odds', title: 'La cote du pot', desc: 'Combien faut-il gagner pour suivre ?', questions: 15, fastMs: 8000,
    tip: ['Part nécessaire = <b>mise à payer ÷ pot final</b>.', 'Pot de 100, mise de 50 : tu paies 50 pour un pot final de 200, il faut <b>25 %</b>.'] },
  { id: 'p10', type: 'call', title: 'Suivre ou passer ?', desc: 'Réunir outs et cote du pot', questions: 15, fastMs: 9000,
    tip: ['1. Compte tes chances (outs × 2 pour une carte).', '2. Calcule la part nécessaire.', '3. Suis seulement si tes chances la dépassent.'] },
];

export const ALL_LEVELS = [...STRATEGY_LEVELS, ...COUNT_LEVELS, ...POKER_LEVELS];
export const levelById = (id) => ALL_LEVELS.find((l) => l.id === id);
export const trackOf = (id) => ({ s: STRATEGY_LEVELS, c: COUNT_LEVELS, p: POKER_LEVELS }[id[0]]);
