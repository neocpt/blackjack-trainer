# ♠ Casino Trainer : blackjack et poker

Apprendre le **tableau de stratégie de base** du blackjack, puis à **compter les cartes** (Hi-Lo),
sur téléphone comme sur PC.

**▶ Jouer : https://neocpt.github.io/blackjack-trainer/**

- 10 niveaux sur le tableau, dont un examen chronométré, plus le tableau à remplir de mémoire.
- 10 niveaux de comptage : valeurs, compte courant, paquets restants, compte vrai, mises, déviations.
- Une table façon casino : jusqu’à 5 mains, pari 2+1, cartes distribuées une à une, coach.
- Les cases ratées reviennent plus souvent. XP, rangs et étoiles.
- Règles réglables : S17/H17, double après séparation, abandon, avec ou sans carte cachée.
- Installable sur l'écran d'accueil et utilisable hors ligne. La progression reste sur l'appareil
  ou se synchronise entre appareils avec un code joueur à 4 chiffres (ce n’est pas un mot de passe).

## Poker Texas Hold’em
10 niveaux (lecture des mains, mains de départ, outs, cote du pot), tableaux par position, et un cash game à 6
contre l’ordinateur avec coach. Les conseils sont des repères pour débuter, pas une solution de solveur.

Jeu d’entraînement : aucun argent réel. Le blackjack reste un jeu d'argent et compter ne garantit aucun gain.

## Développement
Aucune dépendance. `python -m http.server` à la racine, et `node --test tests/*.test.mjs` pour les tests.
Voir [CLAUDE.md](CLAUDE.md) pour la structure et la méthode d'évolution.

💬 Un avis ou un bug ? [Ouvre une issue](https://github.com/neocpt/blackjack-trainer/issues/new).
