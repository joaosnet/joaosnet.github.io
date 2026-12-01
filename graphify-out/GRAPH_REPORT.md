# Graph Report - joaosnet.github.io  (2026-12-01)

## Corpus Check
- 66 files · ~103,647 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 4, .woff2 2, .gs 1)

## Summary
- 650 nodes · 863 edges · 53 communities (32 shown, 21 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2dc6c7e5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- João Natividade · Portfolio
- Deployment Pipeline Configuration
- test_env_variables.py
- Analytics and Review Documentation
- João Natividade · Portafolio
- Dependabot Configuration
- build_site.py
- package.json
- Maintenance Workflow
- Node.js Core Utilities
- Project Update Workflow
- collector.test.cjs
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
- portfolio.spec.cjs
- lighthouse.cjs
- scripts
- pathlib

## God Nodes (most connected - your core abstractions)
1. `Sheet` - 16 edges
2. `with` - 14 edges
3. `fetch_project_images()` - 14 edges
4. `build()` - 13 edges
5. `with` - 12 edges
6. `read_json()` - 12 edges
7. `private_preview()` - 12 edges
8. `env` - 10 edges
9. `GitHub` - 10 edges
10. `Workspace` - 10 edges

## Surprising Connections (you probably didn't know these)
- `3. Isolamento e Segurança de Projetos Privados (`private_preview`)` --references--> `private_preview()`  [INFERRED]
  docs/architecture-security-isolation.md → update_projects.py
- `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` --references--> `test_private_review_and_env_are_ignored()`  [INFERRED]
  docs/architecture-security-isolation.md → tests/test_env_variables.py
- `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` --references--> `private_preview()`  [INFERRED]
  docs/architecture-security-isolation.md → update_projects.py
- `A. Proibição Estrita de Varredura Especulativa` --references--> `read_file()`  [INFERRED]
  docs/architecture-security-isolation.md → scripts/portfolio_agent.py
- `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` --references--> `test_import_does_not_load_dotenv()`  [INFERRED]
  docs/architecture-security-isolation.md → tests/test_env_variables.py

## Import Cycles
- None detected.

## Communities (53 total, 21 thin omitted)

### Community 0 - "João Natividade · Portfolio"
Cohesion: 0.14
Nodes (14): 1. Installation, 2. Compilation and Local Preview, Architecture & System Topology, Contact, Core Engineering Pillars, João Natividade · Portfolio, Local Development, Overview (+6 more)

### Community 1 - "Deployment Pipeline Configuration"
Cohesion: 0.06
Nodes (36): concurrency, cancel-in-progress, group, environment, needs, permissions, runs-on, steps (+28 more)

### Community 2 - "test_env_variables.py"
Cohesion: 0.16
Nodes (11): 1. Topologia do Sistema e Fronteira de Publicação, 3. Isolamento e Segurança de Projetos Privados (`private_preview`), 4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`), 5. Diretriz Universal para Agentes de IA: Knowledge Graph First, Arquitetura, Governança de Dados e Isolamento de Segurança, B. Ordem de Navegação Obrigatória, C. Protocolo de Delegação para Subagentes, D. Higiene e Atualização do Grafo (+3 more)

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
Cohesion: 0.06
Nodes (44): graphify & Knowledge Graph First, Rules for All Agents & Subagents:, Handover: Code & Animation, build(), get_content_lastmod(), load_projects(), read_json(), safe_url() (+36 more)

### Community 7 - "package.json"
Cohesion: 0.24
Nodes (10): devDependencies, @axe-core/playwright@4.14.0, lighthouse@13.5.0, prettier@3.10.1, name, private, version, @axe-core/playwright (+2 more)

### Community 8 - "Maintenance Workflow"
Cohesion: 0.07
Nodes (28): jobs, maintenance, runs-on, steps, timeout-minutes, name, on, schedule (+20 more)

### Community 9 - "Node.js Core Utilities"
Cohesion: 0.12
Nodes (3): parseA1Notation(), runtime(), Sheet

### Community 10 - "Project Update Workflow"
Cohesion: 0.09
Nodes (21): jobs, update-projects, name, on, push, schedule, workflow_dispatch, permissions (+13 more)

### Community 11 - "collector.test.cjs"
Cohesion: 0.12
Nodes (9): assert, catalog, context, fs, path, { randomUUID }, source, test (+1 more)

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
Cohesion: 0.11
Nodes (10): built(), Page, test_404_pages_exclude_canonical_and_alternate(), test_bilingual_routes_metadata_and_names(), test_build_cannot_delete_other_directories(), test_cv_is_one_page_selectable_and_factual(), test_every_local_link_and_asset_exists(), test_metrics_have_no_transport_before_backend_validation() (+2 more)

### Community 31 - "Roadmap de Melhorias: Craft, Animações & Identidade de Marca"
Cohesion: 0.10
Nodes (19): 1. Visão Estratégica & Diagnóstico, 2.1 Conceito: "Engenharia de Sistemas & Craft Computacional Rigoroso", 2. Identidade de Marca & Direcionamento Visual, 3.1 Camadas de Script e Isolamento, 3. Arquitetura Técnica de Animação, 4.1 Showcase de Projetos em Abas Fixadas (Pinned Code Stream), 4.2 Hero Interativo 3D / Canvas Leve (Topology Mesh), 4.3 Cartões Interativos com Física de Mola (Draggable Stack) (+11 more)

### Community 32 - "hero-mesh.js"
Cohesion: 0.70
Nodes (4): buildTrace(), init(), parsePoints(), pointAt()

### Community 41 - "portfolio_agent.py"
Cohesion: 0.10
Nodes (14): build_task(), checks_verdict(), fetch_telemetry(), GitHub, improve(), log(), main(), project_repos() (+6 more)

### Community 42 - "Workflow Trigger Rules"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_call, branches

### Community 45 - "steps"
Cohesion: 0.04
Nodes (45): env, if, runs-on, steps, timeout-minutes, concurrency, cancel-in-progress, group (+37 more)

### Community 48 - ".tools"
Cohesion: 0.07
Nodes (20): A. Proibição Estrita de Varredura Especulativa, clean_env(), is_under(), safe_relative(), Workspace, delete_file(), guarded(), list_files() (+12 more)

### Community 49 - "portfolio.spec.cjs"
Cohesion: 0.22
Nodes (6): @playwright/test@1.65.0, @playwright/test, { chromium }, fs, fs, { test, expect }

### Community 50 - "lighthouse.cjs"
Cohesion: 0.25
Nodes (4): { defineConfig }, path, fs, path

### Community 51 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, audit:performance, install:hooks, test, test:browser, test:syntax

### Community 136 - "pathlib"
Cohesion: 0.08
Nodes (5): generate_cvs(), fetch(), get(), install(), Handler

## Knowledge Gaps
- **1 isolated node(s):** `joaosnet-portfolio`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 358 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **21 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Arquitetura, Governança de Dados e Isolamento de Segurança` connect `test_env_variables.py` to `Analytics and Review Documentation`, `build_site.py`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **What connects `joaosnet-portfolio` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `João Natividade · Portfolio` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `private_preview()` connect `build_site.py` to `test_env_variables.py`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._
- **Should `Deployment Pipeline Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Why does `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` connect `test_env_variables.py` to `build_site.py`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `Analytics and Review Documentation` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._