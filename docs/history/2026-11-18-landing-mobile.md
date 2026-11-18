# 2026-11-18 — Landing sur téléphone

## Demande du porteur (verbatim)

> fait en sorte que ma landing page soit parfaitement responsive et belle en repsonsive pour la version mobile. Ne
> change rien pour la vresion desktop.
> utilise le skill mobile-native et responsice-design

→ [D-74](../decisions/decision-log.md#d-74--landing--belle-sur-téléphone-bureau-inchangé). Aucune question posée : la
demande fixait le résultat et la limite (le bureau ne bouge pas) ; les moyens et les valeurs sont des choix de Claude,
à valider ([P-41](../decisions/decision-log.md#partie-b--propositions-p-01-à-p-41--statut-proposed)).

## Constat

- **Intent absent**, comme aux sessions précédentes : `npm exec --no -- intent list` échoue (« could not determine
  executable to run »). Signalé, rien n'a été téléchargé. Skills utilisés : `mobile-native` et `responsive-design`
  (locaux).
- La couche plateforme était déjà en place (D-72) : `viewport-fit=cover`, zones sûres, pas de surbrillance au tap,
  `touch-action: manipulation`, survols limités aux souris (`hover:` de Tailwind 4), hero en `svh`.
- Captures avant (Edge sans interface, téléphones tactiles 320 à 430 px avec zones sûres simulées) :
  - les boutons du hero font 40 px de haut, collés à gauche avec un vide à droite ;
  - ceux de l'en-tête offrent 32 px de tap, et l'amas de la grille passe derrière « Sign up » ;
  - le titre reste à 44 px de 320 à 430 px de large ;
  - dans les features, sur une colonne, la case de 56 px alignée en bas (faite pour aligner les colonnes) laisse au
    visuel un vide différent sous chaque filet ;
  - le footer est empilé sur deux lignes, et son lien fait 18 px de haut.
- **Bug existant trouvé** : sur un téléphone en paysage avec des zones sûres latérales (iPhone), la grille du hero
  n'avait aucune activité. Le shader choisissait sa mise en page sur la largeur du canvas (750 px, zones sûres
  retirées), alors que la mise en page CSS suit celle de l'écran (844 px, `md:landscape:`). Il plaçait donc l'activité
  comme sur un téléphone en portrait, sous le texte, et la zone protégée l'effaçait.

## Ce qui est fait (aucune logique métier touchée)

Tout passe par `max-sm:` (moins de 640 px), `pointer-coarse:` ou la branche « pas large » du shader (téléphone et
tablette en portrait). Le bureau ne change pas.

| Élément | Changement | Fichiers |
|---|---|---|
| Titre du hero | Sur téléphone, il suit la largeur : `clamp(2.75rem, 12.5vw, 3.5rem)`, soit 44 px à 320, 49 à 390 et 54 à 430 (la plus longue ligne remplit presque la largeur) ; il rejoint l'échelle d'avant à 640 px (56 / 55 px) | `landing-page.tsx` |
| Actions du hero | Sur téléphone, « Get started » et « Try the demo » se partagent la largeur à parts égales, en 44 px de haut ; « Open Taskr » / « Back to the demo » occupe toute la largeur. `TryDemo` reçoit `actionClassName` pour son bouton, et sa ligne prend toute la largeur sur téléphone | `landing-page.tsx`, `src/features/demo/components/try-demo.tsx` |
| En-tête et footer | Au toucher, une zone de tap invisible d'environ 44 px (`::after`) autour de « Sign in », « Sign up », « Open Taskr » et du lien du portfolio, sans changer leur aspect | `landing-page.tsx` |
| Footer | Une ligne à toutes les tailles (« Taskr » à gauche, crédit à droite, elle passe à la ligne seulement si les deux ne tiennent plus) ; identique au-dessus de 640 px | `landing-page.tsx` |
| Features | Sur téléphone, la case du visuel prend la hauteur de son contenu : même distance sous chaque filet | `landing-features.tsx` |
| Fond du hero | Téléphone et tablette en portrait : pas d'activité derrière l'en-tête (fondu sur 24 px sous son bas, zone sûre comprise) ; foyer au milieu de la bande libre entre l'en-tête et le texte (avant : à 22 % de la hauteur, sous l'en-tête). Large ou portrait se décide sur la largeur de `<main>`, zones sûres comprises (correctif du paysage) ; sur bureau les zones sûres valent 0 et le résultat ne change pas. Uniform `u_header` neutre (−2, −1) sur écran large | `hero-grid.tsx` |
| Liens en bouton | Au toucher, un appui long sur un bouton rendu comme lien (`a[data-slot=button]`) ne sélectionne plus son libellé et n'ouvre plus l'aperçu du lien. Comme les autres contrôles, c'est aussi valable dans l'app | `src/styles.css` |

## Vérifications

- `pnpm check`, `pnpm typecheck`, `pnpm build` ; `pnpm test` : 276 tests passent.
- **Navigateur** : Edge sans interface piloté par puppeteer-core (copié depuis le scratchpad d'une session
  précédente, rien téléchargé), WebGL par SwiftShader, **serveur de dev**, sans session.
  - Tailles testées, en tactile avec zones sûres simulées par CDP : 390 × 844, 360 × 780, 320 × 640, 430 × 932,
    844 × 390 (paysage, zones latérales de 47 px) et 820 × 1180. Résultats : `scrollWidth` égal à la largeur
    partout, aucune erreur dans la console, boutons du hero de 44 px, titre à 44 / 45 / 48,75 / 53,75 px.
  - **Bureau 1440 × 900 et 1024 × 768, tablette 820 × 1180 et paysage 844 × 390** : boîtes du titre, du texte, de
    l'en-tête, des boutons et du lien du footer identiques au pixel près avant et après. Captures du bureau relues :
    rien n'a bougé. En tablette portrait, seul l'amas de la grille se déplace (centré entre l'en-tête et le texte au
    lieu de toucher l'en-tête).
  - Zones de tap (`elementFromPoint` à 5 et 12 px du bord) : au toucher, les boutons de l'en-tête répondent à 5 px
    (44 px de haut) et le lien du footer à 12 px (46 px) ; à la souris, aucun ne répond hors de sa boîte.
    `user-select: none` sur les liens en bouton au toucher seulement.
  - Paysage avec zones sûres : l'activité de la grille apparaît à droite, comme sur bureau.
- **Non vérifié** : vrai téléphone (appui long, zones sûres réelles, fluidité du shader, barre de Safari), Safari et
  Firefox, build de prod, axe et Lighthouse, la prod.

## Constats en cours de route

- Les captures pleine page de puppeteer (`captureBeyondViewport`) rendent parfois le canvas WebGL vide. Elles
  avaient fait croire à une grille absente en paysage : seules les captures de l'écran visible comptent pour le
  fond.
- `elementFromPoint` renvoie `null` hors de l'écran visible : il faut faire défiler jusqu'à l'élément avant de
  tester sa zone de tap.
- Le bouton en palmier visible en bas à droite des captures est celui des devtools de TanStack (serveur de dev
  seulement).
