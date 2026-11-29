# Journal des versions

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
