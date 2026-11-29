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
