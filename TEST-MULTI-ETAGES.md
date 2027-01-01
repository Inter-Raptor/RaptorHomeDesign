# Version de test — multi-étages
Cette branche ne modifie ni la branche main ni une installation Home Assistant. Ne pas remplacer une carte en production avant validation.
 
## Essayer
1. Télécharger le fichier brut `editor/index.html` de la branche `test/multi-etages`, l'ouvrir localement et choisir **Exemples > Appartement sur deux niveaux**. Le brouillon de test utilise une clé de stockage distincte. L'ancien exemple sans sapin reste disponible et inchangé.
2. Choisir le niveau dans le nouvel outil « Niveaux » ou sur le repère d'escalier. On peut ajouter, renommer et supprimer des niveaux (12 au maximum, le RDC ne peut pas être supprimé). Chaque étage conserve son propre plan et historique. Le format version 1 reste compatible avec les fichiers mono-étage ; les niveaux supplémentaires se trouvent dans `additionalFloors`.
3. Ouvrir « Exporter HA fixe » : choisir 1600 px, 4 angles, ZIP. Le ZIP contient les PNG de chaque niveau namespaceés séparément et un unique `plan-multi-etages.raptorhome`. Copier les dossiers `raptorhome-*` dans `www` de l'installation de test, importer le projet dans la carte de test.
4. Charger `dist/RaptorHomeDesign.js` de cette branche comme ressource module de test (nom de fichier distinct). Dans un nouveau tableau de bord utiliser `type: custom:raptor-home-design-multi-test`. Les commandes sont désactivées par défaut. Ne pas supprimer la ressource existante. Dans l'éditeur de la carte, l'import du bâtiment dans un RDC existant conserve le projet, les PNG, les associations et paramètres existants **par défaut**. Cocher « remplacer aussi le RDC » uniquement si souhaité. Les étages non concernés sont conservés.
 
## Modèle
Cinq espaces mansardés, contours polygonaux sans plancher dans la trémie, rampants en transparence modifiable, deux fenêtres de toit inclinées, poutres, mobilier, équipements et éclairages modélisés. Les mesures lues sur plan et la disposition des photos restent une première approximation 3D à valider visuellement. Les rampants sont des panneaux inclinés, non une simulation structurelle du toit. Les 17 nouveaux modèles sont réutilisables. Deux détecteurs de fuite génériques sont ajoutés exclusivement à l'exemple deux niveaux ; l'exemple RDC historique est inchangé. Aucun identifiant HA réel, texture personnelle, photographie ou document source n'est incorporé.
 
Les téléphones ne sont visibles dans la carte HA que lorsque leur entité indique `on` ou `charging`. Les détecteurs de fuite et contacts d'ouverture sont des capteurs en lecture seule lorsqu'associés à des entités du domaine correspondant.
 
## Validation
`node card/build.cjs` pour reconstruire les bundles. Les tests Node dans `tests/` vérifient la géométrie, les contrôles HA simulés, le mode fixe et les imports. Le test navigateur `tests/smoke.cjs` nécessite Chromium et Playwright. À valider sur une vraie installation HA de test avant fusion.
