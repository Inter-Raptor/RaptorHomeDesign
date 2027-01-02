# 🏡 Raptor Home Design

**Build your home, furniture by furniture, and turn it into a living Home Assistant dashboard.**

[**Open the project website**](https://inter-raptor.github.io/RaptorHomeDesign/) · [**Launch the editor**](https://inter-raptor.github.io/RaptorHomeDesign/editor/index.html) · [**Try the dashboard demo**](https://inter-raptor.github.io/RaptorHomeDesign/card/preview.html)

[English](docs/QUICKSTART.md#english) · [Français](docs/QUICKSTART.md#français) · [Deutsch](docs/QUICKSTART.md#deutsch) · [Español](docs/QUICKSTART.md#español) · [Italiano](docs/QUICKSTART.md#italiano)

![Actual public editor screenshot](docs/raptor-guide-editor.jpg)

Open-source, local-first isometric home designer. Draw your rooms, arrange the furniture, export a `.raptorhome` file and connect it to your Home Assistant dashboard using an experimental frontend card. No account, ChatGPT subscription or AI API required.

**Public alpha 0.15:** The introduction site and illustrated beginner guide are available in five languages. An experimental multilingual studio translates the main controls, properties and common catalogue items; remaining advanced labels and the Home Assistant card still use French. HACS is experimental and needs validation on a real installation. Use a separate test dashboard.

- **Design:** create your rooms, doors, windows and furniture; use the 2D plan or interactive 3D where WebGL is available.
- **Export:** save your editable `.raptorhome` project, or generate fixed images for lower-powered wall tablets.
- **Connect:** import the project into the Raptor Home Design card and choose your Home Assistant entities visually. Keep commands disabled until associations are verified.

**Experimental shortcuts:** [Try the multilingual studio](https://inter-raptor.github.io/RaptorHomeDesign/editor/multilingual.html) · [Open the repository in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=Inter-Raptor&repository=RaptorHomeDesign&category=plugin) (HACS must already be installed; test dashboard only).

Start with the [illustrated beginner guide](docs/QUICKSTART.md). The project is independently developed and MIT licensed.

---

# Présentation française et historique des versions

**Construisez votre maison, meuble par meuble, et transformez-la en tableau de bord Home Assistant vivant.**

Raptor Home Design est un projet libre de création de plans 3D isométriques, dans un style miniature cosy. L'objectif : dessiner une maison, la meubler facilement, l'exporter, puis piloter la domotique directement depuis le plan.

> **Statut : alpha de développement 0.15.** L'éditeur autonome 0.15 et une première carte Home Assistant avec importateur et association visuelle sont disponibles. La carte et HACS restent à valider sur une installation réelle.

## Essayer l'éditeur

1. Ouvrez [editor/index.html](editor/index.html) sur GitHub puis téléchargez le fichier brut avec le bouton Download raw file.
2. Ouvrez le fichier HTML sur votre ordinateur dans Chrome, Edge ou Firefox avec WebGL activé.
3. Explorez la maison fictive, passez en plan 2D et construisez vos pièces avec 242 modèles, des poignées de redimensionnement et de rotation, une aimantation désactivable, des matériaux personnalisables et des cartouches d'informations domotiques. Testez les éclairages RGB et volets en simulation, préparez les identifiants d'entités puis exportez votre projet en `.raptorhome`.

[Aide de l'éditeur et limites de l'alpha](editor/README.md). Aucun serveur, compte, ni installation de Home Assistant nécessaire.

## Essayer la carte interactive

Trois modes de rendu : 3D interactive, une vue fixe ou quatre angles précalculés. La vue fixe n'utilise pas WebGL. Les deux modes peuvent être configurés sur des tableaux de bord indépendants. Les commandes groupées, les contacts de portes, la présence, les caméras et les graphiques énergétiques complètent la carte.

Téléchargez et ouvrez [la démonstration autonome](card/preview.html). Les appareils y sont fictifs : aucune commande n'est envoyée à une installation réelle. Pour une installation de test sur une copie de dashboard, consultez [le guide de la carte et HACS](card/README.md).

## Un parcours en trois étapes

1. **Créer** : dans un éditeur autonome (navigateur/HTML puis application PC), construire les pièces aux dimensions souhaitées, ajouter portes, fenêtres, meubles et éclairages.
2. **Exporter** : enregistrer la maison dans un fichier portable `.raptorhome`, sans compte ni code à écrire.
3. **Connecter** : importer ce fichier dans le module expérimental Raptor Home Design pour Home Assistant, associer les objets aux entités et ajouter la carte interactive au Dashboard.

## Les fonctionnalités prévues

| Éditeur de maison | Plan interactif |
| --- | --- |
| Murs, pièces, fenêtres, poutres, escaliers | Lumières et ombres dynamiques |
| Catalogue de meubles et d'accessoires | RGB, variateurs et guirlandes WLED |
| Déplacement, rotation, dimensions, couleurs | Volets animés selon leur position |
| Vue 3D isométrique et vue de construction | États et commandes tactiles des appareils |
| Plusieurs étages, sauvegardes et export | Mise à jour des états Home Assistant en temps réel |
| Nouveaux packs de meubles au fil des versions | Import et mise à jour du plan sans tout recommencer |

L'interface privilégiera le glisser-déposer, les gros contrôles et les réglages visuels. Aucun YAML nécessaire pour créer une maison.

## Documentation

- [Guide de démarrage et installation prévue](docs/DEMARRAGE.md)
- [Architecture et format de fichier](docs/ARCHITECTURE.md)
- [Direction artistique et catalogue](docs/DESIGN.md)
- [Feuille de route](ROADMAP.md)
- [Mises à jour et notifications](docs/MISES_A_JOUR.md)
- [Journal des changements](CHANGELOG.md)
- [Contribuer](CONTRIBUTING.md) · [Sécurité](SECURITY.md)

## Suivre le projet

Cliquez sur **Watch → Custom → Releases** en haut de ce dépôt pour recevoir les annonces de nouvelles versions. Les futures versions installables seront publiées dans [Releases](https://github.com/Inter-Raptor/RaptorHomeDesign/releases).

Les idées, retours et problèmes peuvent être déposés dans [Issues](https://github.com/Inter-Raptor/RaptorHomeDesign/issues).

## Licence

MIT — [voir la licence](LICENSE). Les modèles, textures et autres ressources devront également être accompagnés de licences compatibles.

Projet communautaire indépendant, non affilié à Home Assistant ou HACS.


### Import de plans cotés (alpha 0.6)

Dans l'éditeur, utilisez **Importer un plan JSON** pour coller un plan produit par une IA, vérifier les dimensions puis importer les sols, murs et ouvertures. Voir [le format et la consigne IA](docs/PLAN-JSON.md) et [l'exemple JSON](examples/plan-ia.json). Le bouton **Démo** recharge la maison de démonstration après confirmation ; exportez votre projet avant de la remplacer.


### Alpha 0.7

Désactivez l'aimant pour manipuler librement les objets même avec une grille visible. Les propriétés du projet distinguent les murs extérieurs et intérieurs ; chaque mur automatique peut être ajusté. Les fenêtres disposent d'appuis réglables et les objets d'une option de placement sur un rebord. Les coupes obliques suivent la caméra ; les modes mansarde restent permanents.


### Alpha 0.8 — Exemples intégrés

Le bouton **Exemples** propose une maison classique ou l’appartement actuel du créateur, sans décoration de Noël, entièrement modifiables. L'appartement contient un séjour, un bureau, une cuisine, une buanderie, des WC, un escalier et du mobilier générique. Il ne contient aucune liaison domotique réelle. Le projet est aussi disponible sous forme de [fichier .raptorhome](examples/appartement-ouvert.raptorhome).


### Alpha 0.9 — Collection créateur

25 nouveaux modèles inspirés du mobilier contemporain bois et métal : fauteuil papillon, bureau encastré, piano, cuisine noire, parcours muraux pour chats, suspensions, décoration et buanderie. Chaque modèle est une géométrie 3D originale et paramétrique. Le catalogue totalise 60 modèles. Le deuxième exemple, **L’appartement du créateur**, utilise cette collection et ne contient aucune liaison domotique réelle.


### Alpha 0.10 — Mobilier sur mesure et écrans

74 modèles, dont escalier quart tournant dans les deux sens, meuble mural avec niche de bureau, meuble synthé/vinyle, bar, tabouret, écran mural, mini-borne arcade, réfrigérateur américain, plaque, chauffe-eau, sèche-linge, spot et moniteur. Les appareils peuvent être empilés par élévation ou placement sur support. Le mode Tester les appareils simule les écrans allumés/éteints ; la carte affiche aussi les états HA compatibles. L’exemple 2 demeure une maquette stylisée et approximative sans associations domotiques réelles.


### Alpha 0.11 — Relevé coté V2

L’exemple 2 est révisé selon les dimensions mesurées : enveloppe intérieure, cloisons, poutre, mobilier et appareils. Nouveau double quart tournant schématique, lave-vaisselle, grand meuble à composition asymétrique et trame de carrelage de 34,7 cm. 76 modèles. Les implantations et mesures non confirmées restent indicatives ; aucun plan d’exécution, photographie ni association HA réelle n’est publié.


### Alpha 0.12 — Appartement V2.2

Dans **Exemples**, ouvrir **L’appartement du créateur**. **Soirée** simule un éclairage chaud et les écrans en local. **Rétablir** revient à l’état lumineux précédent. Aucun ordre domotique n’est envoyé par l’éditeur.

Trois colonnes de 60 cm, meuble de 507 cm et dégagement de 66 cm à côté du canapé. L’escalier de 274 cm est représenté sur 271 cm pour absorber provisoirement les 3 cm d’écart. Le raccord de 12 cm près du mur porteur et les positions non mesurées restent à vérifier. La coupe automatique et les appuis tiennent compte de l’épaisseur des murs. Les tests de données et de carte sont simulés, le rendu a été inspecté sous OpenGL ES hors navigateur.


### Alpha 0.13 — Sous-escalier

Le double quart tournant intègre un rangement compact à trois façades, ouvert côté bureau. La finition et les poignées sont personnalisables. La découpe décorative est simulée et les proportions des tiroirs sont indicatives.


### Alpha 0.15 — Trois rendus, étages et textures

Depuis le studio, **Exporter HA fixe** crée les fonds jour/nuit et calques de lumière, écran ou volet pour une vue ou quatre angles successifs. Les PNG locaux sont calculés une seule fois : la carte en mode fixe n'utilise aucun WebGL. Le mode 3D libre est toujours disponible, ainsi que l'affichage des fenêtres fantômes et des murs personnalisés. Les étages se configurent séparément dans Home Assistant. Le catalogue contient 96 modèles originaux. Les photos/GIF importés sont redimensionnés et stockés dans le projet ; les GIF utilisent une image fixe en mode léger. L'exemple public ne contient pas d'identifiants domotiques réels.

Tests du modèle, de la carte simulée, des calques et des étages réussis. Vérification navigateur et Home Assistant réel encore nécessaire. Voir [le guide d'installation et les modes](card/README.md).

## Multi-étages — appartement du créateur (V4.7)

- Le bouton **Exemples → L’appartement du créateur** charge désormais le RDC et l'étage mansardé : mobilier sur mesure, Velux, poutres translucides, escalier, VMC, radiateurs et détecteurs de fuite.
- Téléchargements : [projet `.raptorhome` multi-étages](examples/appartement-deux-niveaux.raptorhome) · [exemple de carte HA YAML](examples/appartement-createur-HA.yaml) (commandes désactivées par défaut). Le [testeur web](https://inter-raptor.github.io/RaptorHomeDesign/card/preview.html) simule ce même appartement. Les identifiants HA réels de l'exemple sont inclus avec l'accord du créateur pour montrer les associations ; l'éditeur reste en simulation locale. Remplacez-les par vos propres entités sur votre installation. Aucun état en direct, jeton, clé, URL HA privée ni photographie personnelle n'est fourni.
- Quatre luminaires du salon actualisés ; projection laser verte de l’astronaute sur les murs. Les relevés FDM dépendent du relais d’alimentation.
- Export fixe HD jusqu’à 3200 pixels : quatre orientations et fonds jour/nuit, portes pilotées par les capteurs (pas par une serrure), bulles de fuite, VMC et mouvement du déshumidificateur. Le rendu 3D est facultatif. Les groupes de lumières associés à une même entité et les masques réduits limitent la taille des images ; les fonds et les calques d'objets restent en HD.
- Le composant hôte ne conserve plus le niveau inactif monté ; les ressources graphiques sont libérées et l'orientation reste mémorisée. Les vues privées peuvent être chargées par niveau depuis un paquet AES-GCM ; le fichier de configuration reste dans Home Assistant et contient la clé. Cette option nécessite un contexte HTTPS. Voir [le guide de validation](TEST-MULTI-ETAGES.md).

L'installation sur le tableau de bord principal doit être validée sur une copie de test.

### Option : stocker les images HD en paquets privés par étage

Pour un export fixe multi-étages déjà créé, le script facultatif réduit le YAML et
permet de charger uniquement les images du niveau actif :

```bash
python -m pip install pyyaml cryptography
python tools/pack-private-floorplan.py export.yaml ../export-prive
```

Si l’export contient des PNG `/local/`, ajouter `--www chemin/vers/www`.
Copier les fichiers binaires du dossier `export-prive/www` dans le dossier
`www` de Home Assistant, puis importer `export-prive/dashboard.yaml` dans
un tableau de bord privé. Utiliser **HTTPS** pour la décryption locale Web Crypto.
Le YAML contient les clés : ne jamais le publier, partager ni placer sous `www`.
L'exemple public utilise uniquement des identifiants d'entités autorisés et des
états de simulation, sans ces clés, fichiers privés ou états réels.
