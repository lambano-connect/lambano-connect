# Configuration GitHub Projects — Lambano Connect

## 0. Configuration automatisée par scripts

Les sections 1, 2 et 5 ainsi que les labels, les jalons (milestones) et les tickets du Sprint 1 sont automatisés par scripts. Tous les scripts sont idempotents (peuvent être relancés sans créer de doublons).

```bash
gh auth refresh -s project
export ORG=lambano-connect REPO=lambano-connect
./scripts/setup-project.sh                  # crée le projet, les champs personnalisés et le lie au dépôt -> affiche le numéro PROJECT
./scripts/repo-settings.sh                  # squash merge uniquement, suppression auto des branches, protection de main
PROJECT=<numéro> ./scripts/bootstrap.sh     # labels, jalons (avec dates d'échéance), tickets du Sprint 1
UPDATE=1 PROJECT=<numéro> ./scripts/bootstrap.sh  # met à jour les titres et descriptions des tickets existants
```
À faire manuellement dans l'interface GitHub : accès de l'équipe et de Joseph (§1), vues (§3), workflows (§4).
La protection de la branche `main` sur un dépôt privé nécessite l'offre GitHub Team (ou de passer le dépôt en public).

## 1. Créer le projet

Organisation `lambano-connect` > Projects > New project > Board. Le nommer **Lambano Connect - MVP**. Noter son numéro pour `bootstrap.sh`.
Configurer les accès au dépôt pour que toute l'équipe ait les droits d'écriture (`write`) et que Joseph ait les droits de lecture (`read`).

## 2. Champs personnalisés

| Champ     | Type             | Valeurs                                                                  |
| --------- | ---------------- | ------------------------------------------------------------------------ |
| Status    | Sélection unique | Backlog, Ready, In progress, In review, Done                             |
| Sprint    | Itération        | Itérations de 2 semaines, début le lundi du premier sprint, 6 itérations |
| Estimate  | Nombre           | 1, 2, 3, 5, 8 (1 point = environ une demi-journée de travail concentré)  |
| Area      | Sélection unique | api, web, mobile, shared, infra                                          |
| Screen ID | Texte            | E1..E10, C1..C15, A1..A8, O1                                             |
| Priority  | Sélection unique | Must, Should, Could                                                      |
| Milestone | intégré          | M1, M2, M3                                                               |

**Règle :** rien n'entre dans un sprint sans critères d'acceptation et une estimation inférieure ou égale à 5. Découper tout ticket plus gros.

## 3. Vues

1. **Board - current sprint** : filtre `sprint:@current`, grouper par `Status`.
2. **Backlog** : tableau, filtre `status:Backlog`, trier par `Priority` puis `Screen ID`.
3. **Roadmap** : disposition Roadmap, grouper par `Milestone`, champ de date = `Sprint`. C'est la vue partagée avec Joseph.
4. **By person** : tableau groupé par `Assignee`, filtre `sprint:@current`.
5. **PO decisions** : filtre `label:"type: decision"`. À passer en revue avec Joseph à chaque sprint.

## 4. Workflows intégrés (Project settings > Workflows)

- Élément ajouté au projet -> `Status = Backlog`
- Pull request fusionnée -> `Status = Done`
- Élément fermé -> `Status = Done`
- Élément rouvert -> `Status = In progress`
- Ajout automatique (Auto-add) : issues du dépôt sans filtre

## 5. Paramètres du dépôt

- Protéger `main` : PR obligatoire, 1 approbation, vérifications de statut CI obligatoires, pas de `force push`.
- Squash merge uniquement, suppression automatique des branches fusionnées.
- Nommage des branches : `feat/C6-psp-adapter`, `fix/...`, `chore/...`.
- Les issues sont fermées via les PR (`Closes #12`).

## 6. Capacité (à ajuster après le Sprint 1)

Les développeurs travaillent environ 2 à 3 h/jour. Planifier environ 8 à 10 points par développeur et par sprint au départ, puis mesurer la vélocité réelle lors de la rétrospective du Sprint 1. Garder environ 20 % de marge pour les revues de code, les bugs et l'imprévu, d'autant que le PM assure aussi le DevOps et la gestion de projet.

## 7. Cadence par sprint de 2 semaines

- **Jour 1 :** planification, 45 min (Joseph participe aux 15 premières minutes pour confirmer les priorités)
- **Mi-sprint :** point de synchro de 15 min, facultatif
- **Le reste du temps :** mises à jour asynchrones dans le ticket ou sur le canal d'équipe ; pas de daily standup quotidien
- **Dernier jour :** démo à Joseph (30 min), puis rétrospective (20 min)

## 8. Feuille de route par sprint (proposition)

| Sprint | Dates (approx.) | Objectif                                                                                                  |
| ------ | --------------- | --------------------------------------------------------------------------------------------------------- |
| **1**  | 16–27 nov.      | Fondations : monorepo, CI, auth, R2, squelettes d'apps, interfaces                                        |
| **2**  | 30 nov.–11 déc. | Catalogue synchronisé (E1–E10) + moteur de tarification (A6), analyse d'URL (C3), devis (C4–C5) -> **M1** |
| **3**  | 14–25 déc.      | Synchro panier/devis (Upstash), paiement manuel de secours (C6, A5), adaptateur PSP                       |
| **4**  | 28 déc.–8 janv. | Suivi de commande, machine à 10 états (C8–C9), vue opérateur O1 -> **M2**                                 |
| **5**  | 11–22 janv.     | Vues Admin (A1–A8), notifications, audit de performance 3G                                                |
| **6**  | 25 janv.–5 fév. | Pilote avec commandes réelles, correctifs, tampon -> **M3**                                               |

Ajuster les dates à la date réelle de démarrage. Si l'équipe démarre plus tard, le pilote décale d'autant ; couper les éléments `Could` en premier.
