# Retours et décisions
Les « testeurs » ci-dessous sont des agents IA jouant un rôle, pas de vraies personnes :
ils repèrent bien les bugs et les incohérences, moins bien le plaisir de jeu et le tactile réel.

## Tour 1, version 1.0.0 (29/11/2026)
- **Léa** : débutante complète, téléphone 375x667.
- **Karim** : veut apprendre à compter, téléphone 375x812.
- **Marc** : compteur expérimenté, PC et clavier ; a comparé les tableaux à ses connaissances (sans source externe) : aucun écart. N'a pas garanti les indices hors S17.

Les points traités sont listés dans le CHANGELOG (1.1.0).

## Retour du propriétaire, version 1.1.0 (29/11/2026)
- « Je ne comprends pas trop ce que ça veut dire quand j'active le compteur » (bandeau `Courant −7 · Vrai −2 · 5,5 paquets`).
  Décision (1.2.0) : montrer le calcul et la mise conseillée dans le bandeau, ajouter l'explication au toucher.

- « Je trouve que l’interface est moche en vert comme ça, je ne sais pas ce que tu pourrais changer. »
  Décision (1.2.0) : thème « Nuit » par défaut, 3 autres au choix dont l’ancien. Préférence du propriétaire à confirmer.

- « Pour la synchronisation, un identifiant unique à 4 chiffres par joueur, à rentrer une seule fois par appareil. »
  Décision : développé (voir `server/LISEZMOI.md`), activé en 1.3.0 sur Cloudflare Workers ; le propriétaire a accepté que l’adresse du serveur soit visible.
  À savoir : 4 chiffres se devinent ; les essais sont limités côté serveur.

## Retour du propriétaire, table façon casino (29/11/2026)
- « Pas exactement comme cette table [capture d’un jeu en ligne] mais un affichage avec plusieurs mains, les side bets
  et les mêmes règles que le casino Partouche Lyon. » Puis : « la deuxième carte du croupier est cachée et le side bet c’est 2+1 »
  et « une certaine lenteur dans la distribution des cartes ».
- Décision (1.4.0) : 5 mains, 2+1 seul, carte cachée par défaut, distribution progressive. Aucun logo ni visuel repris.

### Ce qui est vérifié et ce qui ne l’est pas
Pages ouvertes le 29/11/2026 :
- casino-lyonpharaon.partouche.com/jeux/black-jack : black-jack traditionnel dès 20h30, à partir de 10 € ; 4 tables sur l’accueil.
  Le site ne publie ni les paris annexes ni le règlement intérieur de la table.
- Légifrance, arrêté du 14/05/2007, article 55-4 (en vigueur depuis le 06/10/2021) : 6 jeux, 5 cartes brûlées, talon d’au moins
  un jeu, reste sur 17, double sur toutes les mains, paires, assurance, barème « 2 + 1 cartes ».
  Il décrit un croupier qui ne prend qu’une carte au départ ; le propriétaire confirme une seconde carte cachée : **son
  information est retenue**.

À confirmer à la table : le croupier vérifie-t-il son blackjack avant que les joueurs jouent ? (le jeu suppose que oui ;
sinon les doubles et séparations sont perdus et il faut choisir « sans carte cachée »), barème 2+1 affiché, abandon,
limites de mise (500 par case et 5 à 100 sur le 2+1 sont des valeurs du jeu).

## Bug signalé par le propriétaire, version 1.4.0 (29/11/2026)
- « Le compteur compte des cartes qui n’apparaissent pas. » Cause : journal de distribution jamais vidé entre deux donnes.
  Corrigé en 1.4.1 avec un test sur 500 donnes.
- Leçon : les vérifications ne couvraient la distribution animée que sur la **première** donne ; le test de masse se faisait en
  mode « Direct ». Toujours tester l’animation sur plusieurs donnes consécutives.

## Retour du propriétaire après la 1.4.1 (29/11/2026)
- « Le sabot se vide à chaque début de table et ça prend du temps pour rien. » Non reproduit sur le site en 1.4.1
  (6 donnes d’affilée). La description correspond au bug de la 1.4.0 : cause probable, un onglet resté sur l’ancienne
  version (pas confirmé sur son appareil). 1.4.2 : mise à jour automatique et version visible à la table.
  Au contrôle de la 1.4.2, un onglet déjà ouvert a gardé les fichiers de la 1.4.1 après rechargement (cache du navigateur,
  `max-age=600` chez GitHub Pages). 1.4.3 : adresses versionnées (`tools/version.mjs`).

## Demande de style (29/11/2026)
- « Renseigne-toi sur les jeux de blackjack, trouve l’interface la plus intéressante visuellement et copie-la. »
  Regardé à l’écran : fiches Google Play de Blackjackist (KamaGames) et Blackjack (Tripledot), résultats Behance.
  Retenu (jugement subjectif) : le style de Blackjackist (table en profondeur, rebord bois, croupier, étiquettes dorées).
  Seul le **style** est repris ; tous les dessins (`js/scene.js`, CSS) sont originaux : ni image, ni logo, ni nom d’un éditeur.
- Ensuite : « fais aussi un jeu de poker avec les mêmes tutos » et « la même table que Winamax si possible » (mêmes limites).

## Poker (29/11/2026)
- Choix du propriétaire : adversaires ordinateurs **et plus tard des amis** ; cash game à 6 ; dans le même jeu.
- Table « comme Winamax si possible ». winamax.fr est bloqué par le navigateur utilisé (non contourné) ; référence vue :
  capture d’une table mobile dans un test d’Eurosport. Disposition et ambiance reprises, dessins originaux, aucun logo.
- Limites : tableaux de mains de départ et face à une relance = repères simplifiés écrits pour le jeu, non vérifiés
  contre un solveur ; après le flop le coach calcule contre des mains au hasard (optimiste face à une mise) ;
  adversaires simples. Vérifié : évaluation des mains (fréquences exactes sur les 2 598 960 mains), 4 000 mains simulées.
- **Pas encore testé par des joueurs simulés.**

### Parties avec des amis (à faire)
`js/poker-engine.js` est pur et fournit `view(siège)` qui cache les cartes des autres : le serveur doit faire tourner le
moteur (jamais le navigateur d’un joueur), avec un objet durable par salon et des WebSockets, un code de salon, un délai
de réponse, la gestion des déconnexions et des limites anti-abus.

## Style des tables, version 2.0.0 (29/11/2026)
- « La table est ignoble pour le poker » (capture PC), puis « pareil pour le blackjack ».
  Décision (2.1.0) : abandon de l’habillage de tournoi à bandes et du croupier dessiné, au profit d’une table réaliste et sobre.
  **Validé par le propriétaire** (« Oui, c’est mieux ») : garder ce style réaliste et sobre pour la suite.
- Pour les prochains changements d’apparence : montrer une capture avant de multiplier les détails.

## Simulation de bots, version 2.1.0 (01/12/2026)
- Demande : bots (tableau seul / tableau + comptage) sur 10 000 donnes avec 1 000 jetons, graphique des probabilités.
  Remarque « pas cohérent » : les chiffres étaient justes (vérifiés contre la théorie à un point près) mais mal présentés.
- « Je pensais que compter améliorait nos probas » : le compte change peu les mains gagnées, beaucoup ce que rapporte la mise.
  Décision (2.2.0) : graphique « ce que rapporte une mise selon le compte » dans le niveau 9.
- Meilleure façon de miser trouvée (1 000 jetons, jetons de 5) : ne pas miser sous +1, puis
  cagnotte ÷ 250 × (compte vrai − 1) : 66 % en gain, 0,2 % de ruine. Le jeu oblige à miser à chaque donne :
  pouvoir passer une donne à la table serait l’étape suivante (pas encore fait, à valider).

## Idées gardées pour plus tard
| Idée | Demandée par |
| --- | --- |
| Mode « casino » : plusieurs joueurs, rythme réel, distractions, aucune aide | Karim |
| Examen enchaîné : compte, paquets, compte vrai, mise réellement posée, déviation | Karim |
| Indices propres à H17 et au jeu sans carte cachée (à vérifier sur une source fiable) | Marc, Karim |
| Statistiques séparées (stratégie, déviations, assurance), records de vitesse, objectif du jour | Marc, Karim, Léa |
| Saisir le compte en tapant le nombre au clavier | Marc |
| Tutoriel avec une main jouée interactivement | Léa |
| Estimation des paquets avec graduations progressivement retirées | Karim |
| Confirmation avant de quitter un niveau en cours | Karim |

## Non testé
Vrai téléphone tactile (Android et iPhone), mode hors ligne sur appareil, clavier AZERTY physique.
