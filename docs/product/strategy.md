# Stratégie et modèle économique

> Statuts : voir [../INDEX.md](../INDEX.md#statuts-utilisés-partout).

## 1. Positionnement

| Élément | Statut | Détail |
|---|---|---|
| Taskr est un **showcase** et non un produit commercial | VALIDATED | Brief initial : « projet show case, il n'y aura pas de réel utilisateur ». |
| Inspiration fonctionnelle Jira / Linear (statuts personnalisés avec catégorie, tout est une « issue ») | PROPOSED | Références citées par Claude pour justifier D-01 et D-05. Ce n'est pas un objectif de positionnement exprimé par le porteur. |
| Différenciation « outil de dev » : Conventional Commits, clés `TSK-42`, changelog automatique, grids, ⌘K | VALIDATED (fonctions) / PROPOSED (lecture « différenciation ») | Les fonctions sont validées (D-13, D-20, D-27). Les présenter comme un argument différenciant est une lecture de Claude. |
| Public cible = recruteurs / devs internationaux | HYPOTHESIS (H-21) | Voir [vision.md](vision.md#2-nature-du-projet). |

## 2. Modèle économique

**OPEN (O-19)** : aucun business model, pricing ou plan de monétisation n'a été discuté. En l'état, Taskr n'a pas
vocation à générer de revenus. Ne rien concevoir (pricing, plans, limites par abonnement) sans décision explicite.

## 3. Contrainte de coût — VALIDATED

« Payer le moins possible pour une première version. » Conséquences validées :
- **Rester sur le plan Workers Free** : l'option « Workers Paid (5 $/mois) » a été **REJECTED** à Q4,
  car contraire à l'objectif de coût.
- **Aucun service d'envoi d'emails en v1** (D-04, D-10).
- **Neon free tier** (contrainte du brief).
- Tout l'anti-abus repose sur des services gratuits (D-30).

### Services gratuits utilisés ou envisagés

| Service | Usage | Statut de l'usage | Gratuité / limite |
|---|---|---|---|
| Cloudflare Workers (Free) | Hébergement SSR + API | VALIDATED (stack imposée) | HYPOTHESIS H-01 : 10 ms CPU par requête ; H-16 : bundle ≤ 3 Mo compressé |
| Neon Postgres (free) | Base de données, branches `main` / `dev` | VALIDATED (stack, D-31) | HYPOTHESIS H-04 : 1 Go selon le porteur, 0,5 Go par projet selon le souvenir de Claude |
| Cloudflare Cron Triggers | Purges horaires (sandboxes, soft delete, invitations) | VALIDATED (D-03, D-22) | HYPOTHESIS H-15 |
| Cloudflare Turnstile | Captcha invisible sur l'inscription et la démo | VALIDATED (D-30) | HYPOTHESIS H-13 |
| GitHub Actions | CI | VALIDATED (D-32) | HYPOTHESIS H-17 : gratuit **si le repo est public** (O-18) |
| Previews Cloudflare par PR | Déploiements de preview | VALIDATED (D-32) | HYPOTHESIS H-17 |
| Durable Objects | Temps réel (v2 éventuelle) | PROPOSED (P-25) | HYPOTHESIS H-12 |
| R2 | Pièces jointes | REJECTED pour v1 | HYPOTHESIS H-18 |

## 4. Risques de coût identifiés

| Risque | Statut | Détail | Lien |
|---|---|---|---|
| Dépassement des 10 ms CPU (hash des mots de passe, SSR lourd, seed de la démo) | HYPOTHESIS | Mitigé par PBKDF2 (D-11) et le clonage SQL de la démo (P-14). À mesurer en prod. | H-01, H-02, H-03, C-11 |
| Quota de stockage Neon saturé par les sandboxes démo | HYPOTHESIS | Estimation : 200 sandboxes × ~2 Mo ≈ 400 Mo, à comparer à un quota possiblement de 0,5 Go. **Mesure (phase 9)** : ≈ 1,2 Mo par sandbox, soit ≈ 240 Mo pour 200. | H-04, H-06, C-10 |
| Domaine personnalisé payant pour bénéficier du cache edge | OPEN | Le Cache API serait inopérant sur `*.workers.dev`. | H-11, O-17, P-16 |
| Bascule forcée vers Workers Paid | OPEN | Seulement si la mesure CPU l'impose (O-23). Sinon REJECTED (Q4). | — |
| Abus de la démo par des bots | Mitigé, VALIDATED | Turnstile + plafond d'environ 200 sandboxes + rate limit en base (D-30). | — |

## 5. Ce qui reste à décider (renvois)
- O-17 : domaine personnalisé ?
- O-18 : repo public ou privé ?
- O-19 : business model (aucun pour l'instant) ?
- O-20 : critères de succès du showcase ?
- O-23 : accepter le compromis PBKDF2, ou prévoir Workers Paid ?
