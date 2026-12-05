# Graph Report - portfolio  (2026-12-04)

## Corpus Check
- 70 files · ~112,043 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 4, .woff2 2, .gs 1)

## Summary
- 713 nodes · 970 edges · 57 communities (31 shown, 26 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 33 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `af3f5332`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- João Natividade · Portfolio
- Deployment Pipeline Configuration
- test_portfolio_agent.py
- Analytics and Review Documentation
- João Natividade · Portafolio
- Dependabot Configuration
- build_site.py
- package.json
- Maintenance Workflow
- Node.js Core Utilities
- Project Update Workflow
- DependabotGitHub
- Claude Agent Guidelines
- with
- João Natividade · Portfólio
- jobs
- Gemini Agent Guidelines
- outputs
- Local Test Suite Execution
- validate
- steps
- validate-browser
- validate-node
- test_site_structure.py
- Roadmap de Melhorias: Craft, Animações & Identidade de Marca
- hero-mesh.js
- orchestrator.js
- Tipografia
- 3d/HANDOVER.md
- content/HANDOVER.md
- brand/HANDOVER.md
- portfolio_agent.py
- Workflow Trigger Rules
- steps
- Project Root Identifier
- .tools
- GitHub
- FakeGitHub
- pointer.js
- preview.py
- Handler
- fetch_telemetry
- re

## God Nodes (most connected - your core abstractions)
1. `Sheet` - 16 edges
2. `with` - 14 edges
3. `build()` - 14 edges
4. `fetch_project_images()` - 14 edges
5. `read_json()` - 13 edges
6. `env` - 12 edges
7. `with` - 12 edges
8. `GitHub` - 12 edges
9. `poster_for()` - 12 edges
10. `private_preview()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Dados e controles` --references--> `client()`  [INFERRED]
  docs/analytics-apps-script.md → tests/test_update_projects.py
- `3. Isolamento e Segurança de Projetos Privados (`private_preview`)` --references--> `private_preview()`  [INFERRED]
  docs/architecture-security-isolation.md → update_projects.py
- `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` --references--> `test_private_review_and_env_are_ignored()`  [INFERRED]
  docs/architecture-security-isolation.md → tests/test_env_variables.py
- `A. Proibição Estrita de Varredura Especulativa` --references--> `read_file()`  [INFERRED]
  docs/architecture-security-isolation.md → scripts/portfolio_agent.py
- `Handover: Code & Animation` --references--> `test_collector_gs_default_catalog_supports_v1_and_v2()`  [INFERRED]
  assets/js/animations/HANDOVER.md → tests/test_telemetry.py

## Import Cycles
- None detected.

## Communities (57 total, 26 thin omitted)

### Community 0 - "João Natividade · Portfolio"
Cohesion: 0.14
Nodes (14): 1. Installation, 2. Compilation and Local Preview, Architecture & System Topology, Contact, Core Engineering Pillars, João Natividade · Portfolio, Local Development, Overview (+6 more)

### Community 1 - "Deployment Pipeline Configuration"
Cohesion: 0.06
Nodes (36): concurrency, cancel-in-progress, group, environment, needs, permissions, runs-on, steps (+28 more)

### Community 2 - "test_portfolio_agent.py"
Cohesion: 0.14
Nodes (11): rotation(), safe_relative(), system_prompt(), test_diary_entry_reports_outcomes_and_telemetry_and_mentions_the_owner(), test_github_client_retries_idempotent_requests_on_dropped_connections(), test_guardrails_are_readable_but_not_writable(), test_ordinary_files_are_writable(), test_owner_notes_extend_the_instructions_only_when_set() (+3 more)

### Community 3 - "Analytics and Review Documentation"
Cohesion: 0.11
Nodes (20): Dados e controles, Estado da entrega, Extrair insights, Implantação após a revisão, Métricas de interação · coletor v1, Perguntas de entrada e de saída, Retenção, segurança e limites, Comparação visual (+12 more)

### Community 4 - "João Natividade · Portafolio"
Cohesion: 0.14
Nodes (14): 1. Instalación, 2. Compilación y Previsualización Local, Actualización del Catálogo de Proyectos, Aislamiento de Seguridad & Protocolo de Credenciales, Arquitectura & Topología del Sistema, Contacto, Desarrollo Local, Documentación Técnica (+6 more)

### Community 5 - "Dependabot Configuration"
Cohesion: 0.20
Nodes (9): patterns, dependencies, interval, updates, directory, groups, package-ecosystem, schedule (+1 more)

### Community 6 - "build_site.py"
Cohesion: 0.05
Nodes (46): graphify & Knowledge Graph First, Rules for All Agents & Subagents:, safe_url(), 1. Topologia do Sistema e Fronteira de Publicação, 2. Ponto de Entrada `main()` e Governança de Dados, 3. Isolamento e Segurança de Projetos Privados (`private_preview`), 4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`), 5. Diretriz Universal para Agentes de IA: Knowledge Graph First (+38 more)

### Community 7 - "package.json"
Cohesion: 0.07
Nodes (26): devDependencies, @axe-core/playwright@4.14.1, lighthouse@13.5.0, @playwright/test@1.65.1, prettier@3.10.1, name, private, scripts (+18 more)

### Community 8 - "Maintenance Workflow"
Cohesion: 0.07
Nodes (28): jobs, maintenance, runs-on, steps, timeout-minutes, name, on, schedule (+20 more)

### Community 9 - "Node.js Core Utilities"
Cohesion: 0.06
Nodes (12): assert, catalog, context, fs, parseA1Notation(), path, { randomUUID }, runtime() (+4 more)

### Community 10 - "Project Update Workflow"
Cohesion: 0.09
Nodes (21): jobs, update-projects, name, on, push, schedule, workflow_dispatch, permissions (+13 more)

### Community 11 - "DependabotGitHub"
Cohesion: 0.14
Nodes (7): checks_verdict(), only_dependency_files(), settle_dependency_pulls(), DependabotGitHub, test_checks_verdict(), test_dependabot_merges_are_limited_to_manifests_and_lockfiles(), test_dependabot_pull_requests_merge_only_when_safe_and_green()

### Community 13 - "with"
Cohesion: 0.18
Nodes (11): with, cache, filters, if-no-files-found, include-hidden-files, name, node-version, path (+3 more)

### Community 14 - "João Natividade · Portfólio"
Cohesion: 0.14
Nodes (14): 1. Instalação, 2. Compilação e Prévia Local, Arquitetura & Topologia do Sistema, Atualização do Catálogo de Projetos, Contato, Desenvolvimento Local, Documentação Técnica, Estrutura do Repositório (+6 more)

### Community 15 - "jobs"
Cohesion: 0.20
Nodes (9): jobs, validate-python, name, permissions, contents, if, needs, runs-on (+1 more)

### Community 17 - "outputs"
Cohesion: 0.25
Nodes (8): outputs, runs-on, steps, changes, browser, node, python, id

### Community 21 - "Local Test Suite Execution"
Cohesion: 0.07
Nodes (29): 1. Testes Unitários (`tests/test_update_projects.py`), 2. Testes de Estrutura (`tests/test_site_structure.py`), 3. Testes de Variáveis de Ambiente (`tests/test_env_variables.py`), 📝 Adicionando Novos Testes, code:powershell (uv run ruff check build_site.py update_projects.py scripts t), code:python (import pytest), code:bash (# Ver saída detalhada), code:bash (uv run pytest tests/test_update_projects.py -v) (+21 more)

### Community 26 - "validate"
Cohesion: 0.33
Nodes (6): validate, name, if, needs, runs-on, steps

### Community 27 - "steps"
Cohesion: 0.47
Nodes (6): if, run, uses, steps, steps, steps

### Community 28 - "validate-browser"
Cohesion: 0.40
Nodes (5): validate-browser, if, needs, runs-on, timeout-minutes

### Community 29 - "validate-node"
Cohesion: 0.40
Nodes (5): validate-node, if, needs, runs-on, timeout-minutes

### Community 30 - "test_site_structure.py"
Cohesion: 0.05
Nodes (23): Handover: Code & Animation, build(), get_content_lastmod(), load_projects(), read_json(), generate_cvs(), install(), built() (+15 more)

### Community 31 - "Roadmap de Melhorias: Craft, Animações & Identidade de Marca"
Cohesion: 0.10
Nodes (19): 1. Visão Estratégica & Diagnóstico, 2.1 Conceito: "Engenharia de Sistemas & Craft Computacional Rigoroso", 2. Identidade de Marca & Direcionamento Visual, 3.1 Camadas de Script e Isolamento, 3. Arquitetura Técnica de Animação, 4.1 Showcase de Projetos em Abas Fixadas (Pinned Code Stream), 4.2 Hero Interativo 3D / Canvas Leve (Topology Mesh), 4.3 Cartões Interativos com Física de Mola (Draggable Stack) (+11 more)

### Community 32 - "hero-mesh.js"
Cohesion: 0.70
Nodes (4): buildTrace(), init(), parsePoints(), pointAt()

### Community 33 - "orchestrator.js"
Cohesion: 0.40
Nodes (3): context, heroArt, layout

### Community 41 - "portfolio_agent.py"
Cohesion: 0.13
Nodes (13): build_task(), diary_entry(), improve(), log(), main(), post_diary(), project_repos(), run_agent() (+5 more)

### Community 42 - "Workflow Trigger Rules"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_call, branches

### Community 45 - "steps"
Cohesion: 0.04
Nodes (48): env, if, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group (+40 more)

### Community 48 - ".tools"
Cohesion: 0.11
Nodes (14): A. Proibição Estrita de Varredura Especulativa, clean_env(), is_under(), Workspace, delete_file(), guarded(), list_files(), publish_changes() (+6 more)

### Community 51 - "pointer.js"
Cohesion: 0.60
Nodes (4): init(), MAX_LOCK, read(), write()

### Community 136 - "re"
Cohesion: 0.12
Nodes (10): fetch(), get(), _best_frame(), poster_for(), _animation(), _detail(), test_animation_gets_a_light_static_poster_from_a_detailed_frame(), test_images_without_a_poster_keep_the_original() (+2 more)

## Knowledge Gaps
- **1 isolated node(s):** `joaosnet-portfolio`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 385 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **26 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Arquitetura, Governança de Dados e Isolamento de Segurança` connect `build_site.py` to `Analytics and Review Documentation`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **What connects `joaosnet-portfolio` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `João Natividade · Portfolio` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `private_preview()` connect `build_site.py` to `re`, `test_site_structure.py`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Deployment Pipeline Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Should `test_portfolio_agent.py` be split into smaller, more focused modules?**
  _Cohesion score 0.13970588235294118 - nodes in this community are weakly interconnected._
- **Should `Analytics and Review Documentation` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._