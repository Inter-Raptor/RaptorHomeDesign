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

### Une carte existante plus récente ou personnalisée
Le validateur du prototype public 0.15 ne connaît pas forcément les calques ou réglages d'une carte privée plus récente. **Ne pas réimporter ce RDC dans le prototype.** Une carte hôte `custom:raptor-home-design-level-host` conserve intégralement chaque configuration fille et la laisse à son propre moteur : elle ne l'importe, ne la nettoie et ne réassocie rien. Elle ne modifie pas les ressources précédentes. Exemple générique :

```yaml
type: custom:raptor-home-design-level-host
floors:
  - floorName: Rez-de-chaussée
    card:
      # Coller ici la configuration complète de la carte RDC actuelle.
      type: custom:raptor-home-design-v171
  - floorName: Étage
    card:
      type: custom:raptor-home-design-multi-test
      controls: false
      # Ajouter le projet de l'étage uniquement.
      project:
        schemaVersion: 1
        units: m
        name: Étage
        rooms: []
        walls: []
        openings: []
        objects: []
```

Le composant hôte transmet les états HA au niveau actif, sans émettre de service. Depuis V4.3, seul le niveau actif reste monté ; l'orientation et le mode de jour/nuit sont mémorisés sans charger les images en arrière-plan.

### Révision visuelle 2 — mobilier et escalier
- Douze modèles réutilisables supplémentaires : rangements ouverts en tasseaux, placard pleine hauteur avec rideau, lit surélevé, vasque à poser, douche verrière, étagères ouvertes, suspensions, etc.
- Escalier descendant à 15 marches, même géométrie que le RDC et dénivelé de 2,70 m ; trémie sans plancher. Poutre sud continue avec finition noire uniquement dans la salle de bains, claire dans la chambre attenante.
- Revêtements génériques procéduraux (peinture bicolore, carreaux effet marbre, motifs de feuillage), sans texture de photographie.
- Les trois suspensions sont représentées sur les deux niveaux avec les mêmes identifiants génériques et une hauteur relative différente. Dans une carte multi-étages compatible, l'association d'une suspension est synchronisée entre les niveaux ; aucune commande automatique n'est envoyée. L'import qui conserve un RDC existant ne modifie toujours pas le RDC et ne crée pas ces objets à l'intérieur d'une ancienne carte privée.
- Le modèle historique du RDC reste inchangé. Le nouvel exemple combiné ajoute exclusivement les deux détecteurs précédents et les trois suspensions. Les motifs et certains détails non cotés restent des approximations à valider visuellement.

### Révision visuelle 3 — ajustements après essai
- Poutres et arbalétriers de l’étage visibles à 25 %, sans modifier leur couleur ou leur géométrie ; réglage dans les propriétés. Les poutres existantes du RDC restent opaques.
- Placard d’atelier tourné vers la pièce, rideau plissé devant les étagères et couvrant 25 % de leur largeur (réglable), armoire blanche et commode tournées vers la pièce. Échelle du lit déplacée vers le dégagement, armoire vitrée côté chambre, hauteur 2 m ; casiers à 1,30 m et véritable caisson technique fixe 46 × 53 cm pleine hauteur.
- Douche italienne ouverte : le panneau fixe déjà placé entre la douche et le lavabo est conservé, les panneaux supplémentaires sont supprimés. Porte SDB à large encadrement noir et vitrage uniquement central.
- Les trois ampoules du lustre sont rapprochées sous un unique pavillon, identifiants individuels et états partagés entre les étages conservés, sans émission de commande. Quinze cadres génériques dans l’escalier (sans photos personnelles), visibles selon la coupe des murs. Garde-corps qui bloquait l’arrivée supprimé.

## V4 — ajustements de rendu et interactions
- Poutres à 12 %, arbalétriers à 5 % ; correction du mobilier, de la douche ouverte, du lustre dans la trémie, des radiateurs et du vélo. Nouveaux modèles génériques : VMC à deux vitesses, étagère flottante et lampe triangle bois suspendue.
- Fenêtres et Velux masquables en 3D sans état d'ouverture simulé ; les images fixes utilisent le réglage choisi lors de l'export.
- Les portes instrumentées suivent le capteur d'ouverture ; un état inconnu peut masquer le vantail en 3D et afficher un marqueur d'état inconnu.
- Retour d'état distinct facultatif pour un appareil, et animation 3D du déshumidificateur et de la VMC. Une VMC liée à un interrupteur représente petite vitesse à OFF et grande vitesse à ON (valider le câblage).
- Conditions de présence génériques : charge du téléphone et plage horaire traversant minuit, combinable avec une entité. À cette étape, les identifiants étaient anonymisés ; la version V4.3 fournit, sur demande du créateur, les identifiants d'exemple réels, sans état ni accès privé. Navigation étage/rotation réunie.

## V4.1 — lecture du plan et VMC hors maquette
- L'éditeur présente par défaut les grandes annotations dans une bande d'informations indépendante du canevas, sous le plan. « Infos sur le plan » rétablit leur position originale sans modifier les coordonnées sauvegardées.
- « Entités » liste tous les objets associés du niveau ; les petits repères sur le plan regroupent une même entité et respectent les marqueurs masqués. Le bouton « Masquer repères » laisse la géométrie seule.
- La VMC du modèle de démonstration garde ses associations, sans appareil 3D visible. Sa fiche hors plan propose la petite/grande vitesse en simulation locale ; la carte HA utilise l'état réel et désactive la commande si indisponible ou en aperçu. Le RDC historique et ses commandes ne sont pas modifiés.
- Test `node tests/overlay.cjs` : navigation, repères, liste, états locaux VMC, séparation des bulles. Le test accepte aussi un chemin HTML privé en argument, sans publier son contenu.

## V4.2 — états visuels et finitions
- L'apparence des deux rangements de la chambre enfant est échangée sans modifier leurs dimensions, positions ou identifiants. Les suspensions triangulaires sont orientées pointe vers le bas avec douille verticale et barre supérieure horizontale.
- Les portes instrumentées de l'étage utilisent un vantail pivotant en 3D et en vue de secours 2D ; aucun marqueur de contact ne masque le vantail. Les capteurs de fuite masqués s'affichent en bulle hors de la maquette, avec état normal, alerte ou indisponible.
- Le retour d'état de chauffe distinct prime sur la consigne du thermostat. Les appareils de lavage et le déshumidificateur partagent le même mouvement, à l'arrêt lorsque l'état est inactif ou inconnu. Pour les projets exportés en images fixes, le calque incliné alterne avec l'image de repos.
- Tests de régression sur les états, l'absence de marqueur des portes, les alertes, le seuil de puissance et la conservation des associations. Aucun appel de service automatique.

## V4.3 — validation Home Assistant et export économe
- Appartement complet avec associations réelles explicitement autorisées par le créateur. Les personnes restent nommées génériquement dans le modèle ; aucune photo personnelle, clé, adresse HA ni état temps réel dans le dépôt.
- RDC et étage : quatre orientations en images fixes, jour/nuit automatique via `sun.sun` avec dérogation manuelle. Capteur d'entrée ouvert/fermé avec vantail pivotant, bulles d'eau lecture seule. La 3D est une option ; masquer les fenêtres pendant une vue fixe nécessite un export dans cet état.
- Les éclairages partageant une entité sont exportés comme une seule couche, à résolution de masque réduite, sans réduire la résolution des objets. L'hôte libère les canevas et temporisateurs du niveau inactif.
- Option de paquets privés chargés à la demande : le hôte accepte `imagePack` sur un niveau (URL locale d'un fichier binaire AES-256-GCM, clé et IV base64 stockées **uniquement** dans la configuration HA privée, taille du fichier). Le format RHD1 préserve les PNG originaux. Utiliser HTTPS ; le navigateur HTTP non sécurisé ne peut pas utiliser Web Crypto. Le script de création est documenté séparément.
- Vérification réelle : test isolé HA, quatre angles du RDC et de l'étage, mode jour/nuit, retour au niveau précédent et lecture des capteurs. Aucune commande physique n'a été envoyée pendant les essais.
