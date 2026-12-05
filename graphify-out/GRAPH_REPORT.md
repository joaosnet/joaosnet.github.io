# Graph Report - portfolio-agent  (2026-12-04)

## Corpus Check
- 74 files · ~122,015 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 4, .woff2 2, .gs 1)

## Summary
- 810 nodes · 1145 edges · 75 communities (50 shown, 25 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 54 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5268c3d6`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- João Natividade · Portfolio
- Deployment Pipeline Configuration
- test_portfolio_agent.py
- Analytics and Review Documentation
- João Natividade · Portafolio
- Dependabot Configuration
- test_update_projects.py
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
- page_probe.cjs
- pointer.js
- preview.py
- agent.yml
- main
- test_env_variables.py
- update_projects.py
- page_probe.test.cjs
- fetch_project_images
- build_cv.py
- collector.test.cjs
- run_fixed
- page_probe.spec.cjs
- build_site.py
- Workspace
- ref_node_fs
- json
- pathlib
- ref_node_path
- Decisões do dono para o agente de melhoria
- scripts
- clean_env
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
- `4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`)` --references--> `private_preview()`  [INFERRED]
  docs/architecture-security-isolation.md → update_projects.py
- `A. Proibição Estrita de Varredura Especulativa` --references--> `read_file()`  [INFERRED]
  docs/architecture-security-isolation.md → scripts/portfolio_agent.py

## Import Cycles
- None detected.

## Communities (75 total, 25 thin omitted)

### Community 0 - "João Natividade · Portfolio"
Cohesion: 0.14
Nodes (14): 1. Installation, 2. Compilation and Local Preview, Architecture & System Topology, Contact, Core Engineering Pillars, João Natividade · Portfolio, Local Development, Overview (+6 more)

### Community 1 - "Deployment Pipeline Configuration"
Cohesion: 0.06
Nodes (36): concurrency, cancel-in-progress, group, environment, needs, permissions, runs-on, steps (+28 more)

### Community 2 - "test_portfolio_agent.py"
Cohesion: 0.17
Nodes (10): run_agent(), safe_relative(), system_prompt(), test_guardrails_are_readable_but_not_writable(), test_ordinary_files_are_writable(), test_owner_decisions_extend_the_instructions_only_when_set(), test_page_addresses_inside_the_site_are_accepted(), test_page_addresses_that_leave_the_site_are_refused() (+2 more)

### Community 3 - "Analytics and Review Documentation"
Cohesion: 0.11
Nodes (20): Dados e controles, Estado da entrega, Extrair insights, Implantação após a revisão, Métricas de interação · coletor v1, Perguntas de entrada e de saída, Retenção, segurança e limites, Comparação visual (+12 more)

### Community 4 - "João Natividade · Portafolio"
Cohesion: 0.14
Nodes (14): 1. Instalación, 2. Compilación y Previsualización Local, Actualización del Catálogo de Proyectos, Aislamiento de Seguridad & Protocolo de Credenciales, Arquitectura & Topología del Sistema, Contacto, Desarrollo Local, Documentación Técnica (+6 more)

### Community 5 - "Dependabot Configuration"
Cohesion: 0.20
Nodes (9): patterns, dependencies, interval, updates, directory, groups, package-ecosystem, schedule (+1 more)

### Community 6 - "test_update_projects.py"
Cohesion: 0.21
Nodes (13): client(), test_api_failure_does_not_accept_redirect_or_data(), test_private_preview_is_local_and_contains_no_token(), test_private_preview_needs_explicit_local_allowlist(), test_public_import_never_uses_environment_tokens(), test_public_to_private_change_is_rejected(), test_repository_identifier_injection_is_rejected(), test_score_image_prioritizes_gifs() (+5 more)

### Community 7 - "package.json"
Cohesion: 0.24
Nodes (10): devDependencies, @axe-core/playwright@4.14.1, lighthouse@13.5.0, prettier@3.10.1, name, private, version, @axe-core/playwright (+2 more)

### Community 8 - "Maintenance Workflow"
Cohesion: 0.07
Nodes (28): jobs, maintenance, runs-on, steps, timeout-minutes, name, on, schedule (+20 more)

### Community 9 - "Node.js Core Utilities"
Cohesion: 0.12
Nodes (3): parseA1Notation(), runtime(), Sheet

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
Cohesion: 0.08
Nodes (14): FakeGitHub, workspace(), built(), Page, test_404_pages_exclude_canonical_and_alternate(), test_bilingual_routes_metadata_and_names(), test_build_cannot_delete_other_directories(), test_cv_is_one_page_selectable_and_factual() (+6 more)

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
Cohesion: 0.11
Nodes (8): build_task(), diary_entry(), picture_tokens(), settle_pull_requests(), telemetry_headline(), untrusted(), test_diary_entry_reports_outcomes_and_telemetry_and_mentions_the_owner(), test_picture_cost_follows_the_patches_the_api_counts()

### Community 42 - "Workflow Trigger Rules"
Cohesion: 0.40
Nodes (5): on, pull_request, push, workflow_call, branches

### Community 45 - "steps"
Cohesion: 0.08
Nodes (26): env, if, runs-on, steps, timeout-minutes, AGENT_DRY_RUN, AGENT_GITHUB_TOKEN, AGENT_OWNER_NOTES (+18 more)

### Community 48 - ".tools"
Cohesion: 0.12
Nodes (10): A. Proibição Estrita de Varredura Especulativa, delete_file(), guarded(), read_file(), replace_in_file(), search_code(), write_file(), test_page_tools_return_a_picture_or_facts_within_the_budget_of_a_run() (+2 more)

### Community 49 - "GitHub"
Cohesion: 0.26
Nodes (3): GitHub, log(), test_github_client_retries_idempotent_requests_on_dropped_connections()

### Community 50 - "page_probe.cjs"
Cohesion: 0.12
Nodes (29): captureScreen(), captureSheet(), cleanSitePath(), closeNewDialogs(), findCoveredText(), fs, http, imagesReady() (+21 more)

### Community 51 - "pointer.js"
Cohesion: 0.60
Nodes (4): init(), MAX_LOCK, read(), write()

### Community 53 - "agent.yml"
Cohesion: 0.09
Nodes (22): concurrency, cancel-in-progress, group, default, description, type, dry_run, repo (+14 more)

### Community 54 - "main"
Cohesion: 0.14
Nodes (10): fetch_telemetry(), main(), post_diary(), project_repos(), rotation(), showcased(), test_diary_is_only_logged_in_dry_run(), test_project_repos_only_lists_the_owners_public_repositories() (+2 more)

### Community 56 - "test_env_variables.py"
Cohesion: 0.16
Nodes (11): 1. Topologia do Sistema e Fronteira de Publicação, 3. Isolamento e Segurança de Projetos Privados (`private_preview`), 4. Testes de Segurança em Ambiente Sintético (`tests/test_env_variables.py`), 5. Diretriz Universal para Agentes de IA: Knowledge Graph First, Arquitetura, Governança de Dados e Isolamento de Segurança, B. Ordem de Navegação Obrigatória, C. Protocolo de Delegação para Subagentes, D. Higiene e Atualização do Grafo (+3 more)

### Community 57 - "update_projects.py"
Cohesion: 0.22
Nodes (9): graphify & Knowledge Graph First, Rules for All Agents & Subagents:, read_json(), 2. Ponto de Entrada `main()` e Governança de Dados, discover_public_repos(), main(), optimize_heavy_gif(), private_preview() (+1 more)

### Community 58 - "page_probe.test.cjs"
Cohesion: 0.14
Nodes (9): createSite(), resolve(), ask(), assert, fs, http, os, path (+1 more)

### Community 59 - "fetch_project_images"
Cohesion: 0.16
Nodes (10): test_download_project_image_optimizes_heavy_gif(), test_download_project_image_verifies_magic_bytes_and_path(), test_fetch_project_images_prioritizes_gif_and_maps_local(), mock_get(), test_fetch_project_images_skips_download_when_sha_identical(), test_fetch_project_images_updates_when_remote_sha_changes(), test_sanitize_image_filename(), download_project_image() (+2 more)

### Community 61 - "collector.test.cjs"
Cohesion: 0.14
Nodes (9): assert, catalog, context, fs, path, { randomUUID }, source, test (+1 more)

### Community 62 - "run_fixed"
Cohesion: 0.18
Nodes (8): run_fixed(), run_probe(), site_path(), measure_page(), view_page(), test_only_a_plain_static_page_of_a_project_can_be_looked_at(), test_probe_gets_every_value_as_its_own_argument_and_failures_are_explained(), answering()

### Community 63 - "page_probe.spec.cjs"
Cohesion: 0.15
Nodes (8): dist, { execFile }, fs, http, os, path, script, { test, expect }

### Community 64 - "build_site.py"
Cohesion: 0.29
Nodes (5): build(), get_content_lastmod(), load_projects(), safe_url(), test_private_projects_require_review_and_cannot_export_sources()

### Community 65 - "Workspace"
Cohesion: 0.23
Nodes (5): improve(), is_under(), Workspace, list_files(), publish_changes()

### Community 66 - "ref_node_fs"
Cohesion: 0.20
Nodes (6): @playwright/test@1.65.1, @playwright/test, { chromium }, fs, fs, { test, expect }

### Community 67 - "json"
Cohesion: 0.31
Nodes (4): Handover: Code & Animation, test_collector_gs_default_catalog_supports_v1_and_v2(), test_live_production_telemetry_health(), test_telemetry_config_and_catalog_alignment()

### Community 69 - "ref_node_path"
Cohesion: 0.25
Nodes (4): { defineConfig }, path, fs, path

### Community 70 - "Decisões do dono para o agente de melhoria"
Cohesion: 0.29
Nodes (6): Como trabalhar, Decisões do dono para o agente de melhoria, Erros que não podem voltar, Para que serve o site, Texto, Visual

### Community 71 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, audit:performance, install:hooks, test, test:browser, test:syntax

### Community 72 - "clean_env"
Cohesion: 0.50
Nodes (3): clean_env(), run_checks(), test_subprocess_environment_has_no_credentials()

### Community 136 - "re"
Cohesion: 0.14
Nodes (11): _best_frame(), poster_for(), _animation(), _detail(), test_animation_gets_a_light_static_poster_from_a_detailed_frame(), test_images_without_a_poster_keep_the_original(), test_poster_is_reused_until_the_source_changes(), test_small_static_image_keeps_its_size() (+3 more)

## Knowledge Gaps
- **1 isolated node(s):** `joaosnet-portfolio`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 431 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Arquitetura, Governança de Dados e Isolamento de Segurança` connect `test_env_variables.py` to `update_projects.py`, `Analytics and Review Documentation`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **What connects `joaosnet-portfolio` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `João Natividade · Portfolio` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `private_preview()` connect `update_projects.py` to `test_env_variables.py`, `json`, `re`, `test_update_projects.py`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `Deployment Pipeline Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.05555555555555555 - nodes in this community are weakly interconnected._
- **Should `Analytics and Review Documentation` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._
- **Should `João Natividade · Portafolio` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._