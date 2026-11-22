# CyberShield X — démarrage et soutenance

Le frontend comprend les onze pages demandées et un mode démo fonctionnel. Le navigateur utilise uniquement les frontières REST/WebSocket du noyau. En l’absence de backend et d’OpenAPI fournis, les appels live restent verrouillés ; aucun résultat SOAP, événement gRPC ou état de protection réel n’est inventé.

## Commandes exactes dans VS Code

Ouvrir le dossier `C:\Users\LENOVO\Downloads\CyberShield X`, puis **Terminal → Nouveau terminal**, avec PowerShell :

```powershell
Set-Location 'C:\Users\LENOVO\Downloads\CyberShield X'
npm ci
if (-not (Test-Path -LiteralPath '.env')) {
  Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
npm run dev
```

Ouvrir **http://127.0.0.1:5173/**. Le mode démo analyste est sélectionné par défaut. Sur `/login`, choisir **Security analyst** ou **Administrator** pour démontrer les permissions. Aucun mot de passe de production n’est fourni.

Pour vérifier le code et compiler :

```powershell
npm run verify
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm run test:e2e -- --workers=2
```

La seconde commande utilise Google Chrome installé. Pour utiliser Chromium fourni par Playwright à la place :

```powershell
Remove-Item Env:PLAYWRIGHT_CHANNEL -ErrorAction SilentlyContinue
npx playwright install chromium
npm run test:e2e -- --workers=2
```

Pour afficher le build de production :

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Ouvrir **http://127.0.0.1:4173/**. Les fichiers distribuables se trouvent dans `dist/`. Un serveur de production doit renvoyer `index.html` pour les routes React et raccorder les chemins API au véritable noyau.

Les tâches VS Code correspondantes sont livrées dans `.vscode/tasks.json`.

## Parcours recommandé pour le jury

1. Présenter **SOC Dashboard** : compteurs calculés à partir des enregistrements, priorité maximale, distribution des gravités, réseau de relations, événements inspectables et badge **DEMO MODE**.
2. Dans **Simulations**, lancer **Normal baseline**, puis arrêter la génération. Aucun incident n’est attendu avec les paramètres pédagogiques initiaux.
3. Lancer **R1** avec graine 42, puis **Pause replay**. Cliquer **Reach 19** : les dix-neuf événements restent sous le seuil.
4. Cliquer **Follow in SOC** : le filtre isole ce run. Le réseau représente ses relations et aucune alerte n’est encore active pour cette simulation.
5. Cliquer **Open execution controls**, puis **Send event 20**. L’incident et sa notification apparaissent après le franchissement du seuil dans le modèle de démonstration.
6. Revenir dans le SOC et cliquer **Open investigation**. Examiner la règle figée, les preuves originales, les horodatages de réception, la source, le compte, la ressource et le calcul du score.
7. Choisir **Assign to me**, puis **Start analysis**. **Propose response** ne modifie aucune ressource.
8. Choisir **Approve response**, contrôler la cible exacte, cocher la confirmation, puis **Approve & execute**. Observer l’approbation, l’exécution et le résultat distincts. La suspension n’est affichée qu’après confirmation du service fictif.
9. Choisir **Revert action** et confirmer. L’annulation possède son propre identifiant d’opération ; l’état précédent n’est affiché qu’après confirmation.
10. Clôturer l’investigation avec un commentaire, consulter **Audit & Reports**, puis exporter le CSV filtré.
11. Refaire le contrôle avec **R2 : Reach 99 → Send event 100** et **R3 : Reach 9 → Send event 10**. R2 produit des journaux fictifs, sans saturation réseau.
12. Dans **Response Center**, sélectionner **SOAP service failure**, **Lost result · A_VERIFIER** ou **Target version conflict** avant une opération. Une erreur reste visible ; A_VERIFIER bloque la clôture. **Recover demo operation** récupère le résultat existant sans réexécuter l’opération.
13. Dans **System Health**, simuler puis restaurer le contexte. Les bonus non évalués portent **CONTEXTE INCOMPLET** avant le recalcul.
14. Se connecter comme administrateur démo et modifier une règle : une nouvelle version s’applique aux simulations suivantes ; les versions déjà figées restent conservées. L’analyste ne peut pas modifier ces paramètres.
15. Utiliser **Reset demo** pour préparer une nouvelle présentation. La confirmation précise que les modifications locales, opérations en attente et runs actifs seront supprimés. Le rôle sélectionné est conservé.

## Fonctionnalités et frontières

| Page              | Fonctionnalités frontend                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Authentification  | Formulaire validé, erreurs, chargement, expiration de session, rôles démo distincts                                      |
| Dashboard SOC     | Période et simulation, priorité/risque, graphiques interactifs, réseau animé, événements inspectables, notifications     |
| Simulations       | Baseline/R1/R2/R3, durée/graine, identifiant, préparation/arrêt, progression enregistrée, pause et seuils exacts en démo |
| Événements        | Recherche, type, temps UTC, simulation, pagination, pause, payload original                                              |
| Incidents         | Filtres, tri, gravité, score, contexte, attribution, CSV filtré                                                          |
| Investigation     | Règle/version figées, preuves, bonus, timeline enregistrée, analyse et clôture commentée                                 |
| Réponses          | Proposition, approbation, cible exacte, succès/échec/inconnu, vérification, annulation et conflits                       |
| Ressources        | Comptes fictifs, privilèges, actifs, sensibilité, criticité, états confirmés par l’adaptateur démo                       |
| Règles            | Lecture analyste, édition administrateur, validation et versionnement                                                    |
| Audit et rapports | Auteur/action/entité/résultat/corrélation, recherche, pagination, export CSV                                             |
| Santé             | État inconnu sans mesure backend, canal navigateur distinct, récupération contrôlée du contexte démo                     |
| Threat Map        | Simulation, recherche IP/compte/ressource, filtre des preuves actives, graphe SOC et investigations li?es                |
| Network Monitor   | Agr?gats par source, tri/filtres, blocages confirm?s, ?v?nements avec IP conserv?e                                       |
| Settings          | Animations, densit?, toasts, horloge ; pr?f?rences persist?es et r?initialisation confirm?e                              |

Le mode démo conserve ses données en mémoire pendant la navigation. Un rechargement complet ou **Reset demo** restaure les fixtures. Les transitions respectent les préférences de réduction des animations. Les tableaux restent paginés pour limiter le travail du navigateur.

## Ce qui est simulé

Le bouton **Soleil/Lune** de la barre supérieure et de la connexion bascule entre le thème sombre violet et le thème clair. Dans **Settings → Workspace theme**, choisir **System preference** pour suivre le système, ou sélectionner explicitement **Dark** / **Light**. Le choix est conservé après navigation et rechargement, et synchronisé entre les onglets. La réinitialisation confirmée des préférences revient au thème système. Les transitions respectent la réduction des animations ; la palette est appliquée avant React pour éviter le flash blanc en mode sombre.

Le nouveau brief porte le total à **14 écrans** : les 11 écrans initiaux, **Threat Map**, **Network Monitor** et **Settings**. Le dashboard suit l’ordre demandé : quatre indicateurs ; terminal à gauche et topologie SOC à droite ; chronologie de gravité et état des services ; tableau d’incidents en pleine largeur. Les captures Bolt n’étaient pas présentes dans les pièces jointes ou le dossier.

Dans **Threat Map**, filtrer par simulation ou rechercher une IP, un compte ou une ressource, puis inspecter un nœud. Le filtre « Active incident evidence only » limite le graphe aux preuves des incidents actifs. **Network Monitor** permet de trier les sources, filtrer les blocages confirmés et ouvrir les événements avec l’IP déjà sélectionnée. Aucune capture de paquets ou mesure de bande passante n’est revendiquée.

Dans **Settings**, tester les animations réduites, les connexions animées, la densité des tableaux, les toasts d’incident et l’horloge UTC. Ces préférences d’affichage persistent après rechargement. Les incidents restent accessibles dans le centre de notifications si les toasts sont désactivés. Le système conserve la priorité sur la réduction des animations. Les données de démonstration et les jetons ne sont pas persistés.

Les événements sans preuve d’incident associée portent **UNCLASSIFIED**. L’état du backend reste **Unknown** sans mesure réelle. L’horloge de la barre supérieure indique l’heure UTC courante ; les preuves conservent les horodatages de leur scénario.

Tous les événements, incidents, comptes surveillés, actifs, réponses, confirmations de ressources, contextes, erreurs contrôlées et entrées d’audit du mode démo sont fictifs. Les IP appartiennent au bloc documentaire `192.0.2.0/24`. Les succès proviennent d’un modèle local d’opérations, pas d’un service SOAP connecté. Aucun pare-feu ou compte réel n’est modifié.

## Intégrations backend encore nécessaires

Les chemins d’opérations explicitement décrits dans le cahier des charges possèdent des adaptateurs typés. Le contrat JSON, l’authentification WebSocket, les lectures inventaire/audit/santé, les détails d’incident, le suivi des simulations et la lecture/vérification des opérations restent à fournir ou valider. Ces écarts sont détaillés dans [BACKEND_INTEGRATION.md](BACKEND_INTEGRATION.md).

Les tests backend distribués T01–T11 et les mesures Q01–Q03 ne sont pas déclarés réussis. Le bilan des contrôles réellement exécutés figure dans [VERIFICATION.md](VERIFICATION.md).
