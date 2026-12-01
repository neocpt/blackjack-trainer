# Journal des versions

## 2.2.0 (01/12/2026) : pourquoi le compte fait gagner
- Comptage, niveau 9 « Bien miser » : graphique de ce que rapporte une mise selon le compte vrai
  (−2,8 % à −4, +3,9 % à +6), mesuré sur 4 millions de donnes du moteur du jeu.
- La leçon explique que le compte change peu les mains gagnées (42,6 % → 44,2 %) mais beaucoup le gain,
  grâce aux blackjacks et aux doubles, et qu’il faut donc miser plus quand il est bon.
- Nouvel outil `tools/simulate.mjs` : bots qui comparent des façons de miser sur 10 000 donnes.

## 2.1.0 (29/11/2026) : les deux tables redessinées
- Poker : bourrelet en cuir, liseré doré et tapis en relief (plus de bandes rouges et blanches), cartes à grand rang,
  joueurs en pastilles, actions en couleur, mises et bouton du donneur à des emplacements fixes.
- Blackjack : même finition, râtelier de jetons (plus de croupier dessiné), jetons à bords rayés, boutons assortis.
- Couleur du tapis au choix pour les deux jeux (bleu, vert, rouge, noir) dans les réglages.

## 2.0.0 (29/11/2026) : le poker arrive
- Le jeu devient « Casino Trainer » : blackjack et poker, avec le même code joueur et la même progression.
- 10 niveaux de poker : comparer des mains, mains de départ par position, face à une relance, outs, règle des 2 et 4, cote du pot.
- Classement des mains, tableaux de mains de départ, règles et lexique.
- Cash game à 6 contre cinq adversaires simulés, table verticale sur téléphone et horizontale sur PC, jeu à 4 couleurs,
  mise réglable, coach et aide.
- Corrigé : le mot « null » apparaissait sur l’accueil depuis la 1.1.0 dès qu’on avait répondu à une question.
- À venir : les parties en ligne avec des amis.

## 1.5.0 (29/11/2026) : nouvelle apparence de la table
- Tapis bleu avec rebord en bois, croupier et râtelier de jetons, sabot d’où partent les cartes.
- Inscriptions en arc, cases lumineuses, piles de jetons, totaux en pastilles, étiquettes de résultat.
- Boutons d’action ronds ; confettis après un gain.
- Thème « Salon » (bleu et or), nouveau défaut ; les autres thèmes restent au choix.

## 1.4.3 (29/11/2026)
- Après une mise à jour, le navigateur pouvait réutiliser d’anciens fichiers pendant 10 minutes, même en rechargeant.
  Chaque fichier porte désormais le numéro de version dans son adresse.

## 1.4.2 (29/11/2026)
- Le jeu détecte une nouvelle version et la charge : directement depuis l’accueil, sinon par un bandeau « mettre à jour ».
- Le numéro de version est affiché en bas de la table.

## 1.4.1 (29/11/2026)
- Table : à partir de la 2e donne, l’écran rejouait les cartes des donnes précédentes sans les montrer. Le compte
  affiché était faux pendant la distribution, qui s’allongeait à chaque donne (le compte final et « Tester mon compte »
  s’appuient sur le moteur, qui restait juste).

## 1.4.0 (29/11/2026) : table façon casino
- Jusqu’à 5 mains, jetons de 5 à 100, tapis arrondi avec inscriptions.
- Pari annexe 2+1 avec le barème français (30 / 20 / 10 / 5 pour 1) et son coût affiché (13,4 % à 6 jeux).
- Cartes distribuées une par une (lent, normal, rapide, direct). Le compte affiché suit les cartes visibles.
- Assurance case par case, ou la même réponse pour toutes.
- 5 cartes brûlées après chaque mélange.
- Sans carte cachée, les déviations de tirage restent actives (les doubles contre 10 et As sont retirés).

## 1.3.0 (29/11/2026) : synchronisation activée
- Code joueur à 4 chiffres (Réglages et aide → Synchronisation), à saisir une seule fois par appareil.
- Serveur Cloudflare Workers ; seules des empreintes d’adresses IP sont conservées pour limiter les essais.

## 1.2.0 (29/11/2026) : compte plus clair à la table
- Le bandeau montre le calcul (courant ÷ paquets → vrai), dit si c'est favorable et donne la mise conseillée.
- Un appui dessus explique chaque chiffre avec les valeurs du moment.
- La case « Mode compteur » s’appelle « Coach compteur ».
- Nouveau design : 4 thèmes au choix dans les réglages (Nuit par défaut, Casino, Clair, Tapis vert). Icône mise à jour.
- Synchronisation par code à 4 chiffres : développée et testée en local, **pas encore activée** (serveur à déployer).

## 1.1.0 (29/11/2026) : après les premiers tests par joueurs simulés
**Corrigé**
- Écrans « Le tableau » et « Mes progrès » qui affichaient `[object HTMLElement]`.
- Coach : l'abandon n'est plus écrasé par une déviation ; les indices S17 ne sont plus appliqués en H17 ou sans carte cachée ; 5,5 est traité comme un 10.
- Annonce du mélange du sabot (carte de coupe puis sabot neuf).
- XP gonflables (test de compte répété, tableau à remplir recommencé), mise récupérée par rechargement, assurance impayable jugée fausse.
- Clavier : chiffres 1 à 5 en AZERTY, Entrée après un clic sur + ou −.

**Nouveau**
- Règles illustrées et lexique pour débutants.
- « Mode compteur » : déviations et assurance jugées sur le compte, même masqué.
- Table : boutons fixes en bas, tableau et test de compte en panneau, revue des cartes comptées.
- Une phrase d'explication après chaque erreur.
- Tableau à remplir : palette en bas, en-têtes fixes, saisie conservée, vérification partielle.
- Cartes notées J, Q, K (R et D désignent Rester et Doubler).
- Niveau 1 raccourci à 10 questions ; « Continuer » reprend la dernière voie travaillée.

## 1.0.0 (29/11/2026)
Première version : 10 niveaux de tableau, 10 niveaux de comptage, table avec coach.
