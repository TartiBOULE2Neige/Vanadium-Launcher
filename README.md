# Vanadium Neighbor

Jeu WebGL 3D (Babylon.js) d'infiltration/voisin avec contrôle FPS, IA, inventaire et sauvegarde locale. Conçu pour tourner sans backend via **Live Server** (VS Code).

## Lancement rapide (obligatoire)
1. Ouvrir ce dossier dans VS Code.
2. Installer l'extension **Live Server** si nécessaire.
3. Clic droit sur `index.html` > **Open with Live Server** (ou bouton "Go Live").
4. Le jeu se charge sur `http://localhost:PORT` et demande le Pointer Lock après avoir appuyé sur **Jouer**.

> Ne pas ouvrir avec `file://` : certaines API (pointer lock, localStorage) exigent l'origine HTTP fournie par Live Server.

## Contrôles
- **Z/Q/S/D** : déplacement.
- **Souris** : viser.
- **Shift gauche** : sprint (consomme l'endurance).
- **Espace** : saut.
- **Ctrl gauche** : s'accroupir.
- **E** : interagir (porte, cachette, objets, radio, interrupteur, fenêtre).
- **1-4** : sélectionner un emplacement de la hotbar.
- **Q** ou clic gauche avec un caillou : jeter/lancer l'objet actif.
- **F** : activer la lampe torche.
- **Échap** : pause/menu.

## Objectif
Voler le dossier confidentiel dans le bureau du voisin, puis revenir à votre maison pour terminer la partie. Deux points d'entrée : porte arrière ou fenêtre latérale. Utilisez les cachettes (lit, placard), restez discret (bruit/visibilité), détournez l'attention avec un caillou ou la radio, évitez la suspicion de l'IA.

## Fonctionnalités clés
- Mouvement FPS complet : saut, sprint, accroupi, endurance et collisions simples.
- Interaction par raycast stable avec indicateur d'action.
- Inventaire hotbar (1-4) : ramasser, équiper, utiliser ou jeter.
- Items : clé (verrou), caillou (distraction sonore), crochet (lockpick), lampe torche (toggle), objectif à voler.
- Portes ouvrables/verrouillables avec bruit, fenêtres et interrupteurs.
- IA voisin : Patrouille / Investigation / Poursuite / Fouille / Retour avec mémoire des derniers sons/visions.
- Furtivité : jauge de bruit + visibilité, cachettes, lampe torche influençant l'exposition.
- Heat map des points d'entrée : plus un accès est utilisé, plus il est surveillé/contré.
- HUD complet : crosshair, hotbar, endurance, bruit, suspicion, objectif, prompts contextuels.
- Menus : accueil, pause, options (sensibilité, volume, FOV, qualité) persistants.
- Screamer en cas de capture : secousse caméra + overlay + relance du checkpoint.
- Sauvegarde localStorage : position joueur, inventaire, portes/locks, objectif, heat map, options.
- Aucun asset externe : scène procédurale en primitives Babylon.js.

## Dépannage
- **Pas de contrôle souris** : assurez-vous que Live Server est utilisé et cliquez dans la fenêtre pour accepter le pointer lock.
- **Performances** : baissez la "Qualité" dans Options (augmente le hardware scaling). Fermez les onglets lourds.
- **Réinitialiser** : depuis le menu principal, cliquer sur Jouer pour repartir sur un état neuf (la sauvegarde est écrasée).
- **Audio absent** : certaines plateformes bloquent l'audio avant une interaction utilisateur ; cliquez dans la scène puis réessayez.

## Structure des fichiers
- `index.html` : scène WebGL + overlay UI.
- `style.css` : HUD, menus.
- `src/main.js` : bootstrap du jeu.
- `src/core` : boucle de jeu, état, intégrations.
- `src/player` : input, contrôleur FPS, inventaire.
- `src/world` : construction de la map, portes, items.
- `src/ai` : IA du voisin + heat map.
- `src/ui` : HUD et menus.
- `src/audio` : gestion audio simple Web Audio API.
- `src/save` : persistance localStorage.

## Options recommandées Live Server
- Activer `"liveServer.settings.port"` (ex : 5500).
- Laisser `"openOutOfBrowser"` désactivé pour garder les contrôles clavier/souris.
