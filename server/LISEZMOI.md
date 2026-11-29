# Serveur de synchronisation (code à 4 chiffres)

GitHub Pages ne peut rien enregistrer : la synchronisation a besoin de ce petit serveur,
prévu pour **Cloudflare Workers** (offre gratuite, objet durable avec stockage SQLite).
**État : en ligne depuis le 29/11/2026** (adresse dans `js/config.js` ; si elle est vide, le jeu masque la fonction).
Après une modification de `server/` : `npx wrangler@4 deploy` dans ce dossier (un `git push` ne met pas le serveur à jour).

## Première mise en service (faite)
1. Le propriétaire crée un compte Cloudflare gratuit (lui-même : e-mail et mot de passe).
2. Dans ce dossier : `npx wrangler login` (il autorise dans son navigateur), puis `npx wrangler deploy`.
3. Reporter l'adresse `https://blackjack-trainer-sync.….workers.dev` dans `js/config.js`.
4. Tests, commit, push, puis essai réel avec deux appareils.

Vérifier au déploiement les conditions actuelles de l'offre gratuite.

## Tester en local
Serveur `bj-sync` (`node server/local.mjs`, port 8820), puis dans la console du jeu servi sur localhost :
`localStorage.setItem('bjt-sync-url', 'http://127.0.0.1:8820')` et recharger.

## Fonctionnement
- Le serveur attribue un code libre à 4 chiffres : deux joueurs n'ont jamais le même.
- Un appareil saisit le code une fois et reçoit un jeton, qu'il garde ; seul un jeton permet d'écrire.
- En cas de modifications sur deux appareils, les acquis sont fusionnés (`js/sync-merge.js`).
  L'XP prend le maximum : des gains faits en parallèle sans connexion ne s'additionnent pas.
- 10 appareils au maximum par code ; au-delà, le plus ancien devra ressaisir le code.

## Limite de sécurité à connaître
10 000 codes seulement. Les essais ratés sont limités (5 par adresse par quart d'heure, 60 au total par heure),
ce qui ralentit la devinette sans l'empêcher : avec N joueurs, un essai au hasard réussit N fois sur 10 000.
Ne rien stocker d'autre que la progression du jeu. Effet de bord : un attaquant peut épuiser la limite globale
et empêcher temporairement d'associer un nouvel appareil (les appareils déjà associés continuent).
