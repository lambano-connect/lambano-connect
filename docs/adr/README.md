# Architecture Decision Records (ADR)

Ce dossier regroupe les décisions d'architecture structurantes de **Lambano Connect**. Un ADR documente le contexte, la décision retenue, les alternatives évaluées et les conséquences techniques ou financières (FinOps) d'un choix.

Chaque fichier suit le format `NNNN-titre-court-en-kebab-case.md` basé sur le modèle [`0000-template.md`](0000-template.md).

## Index des ADR

| ADR                                            | Titre                                                                                                     | Statut  | Date       | Périmètre           |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------- | ---------- | ------------------- |
| [0000](0000-template.md)                       | Modèle d'ADR                                                                                              | Modèle  | —          | Gouvernance         |
| [0001](0001-stack-technique-et-orm.md)         | Pile technique, choix de l'ORM (`Drizzle ORM` + `postgres.js`) et mode d'authentification (`Better-Auth`) | Accepté | Nov. 2026  | Monorepo, ORM, Auth |
| [0002](0002-architecture-ia-chat-ui-et-mcp.md) | Architecture AI-Ready : Omnibox C3, Generative Chat UI et Serveur MCP                                     | Proposé | 2026-11-12 | IA, MCP, RGPD       |

### ADR planifiés

- **0003** _(ticket `#6`)_ — Stratégie d'authentification FinOps : mot de passe + e-mail vs SMS OTP (coût par message au Gabon).

## Comment proposer un nouvel ADR

1. Copier [`0000-template.md`](0000-template.md) vers `NNNN-mon-sujet.md` en incrémentant le numéro séquentiel.
2. Rédiger le document en français (contexte, décision, alternatives comparées, conséquences).
3. Ajouter une ligne dans le tableau d'index ci-dessus.
4. Ouvrir une Pull Request dédiée vers `main` pour revue par l'équipe.
