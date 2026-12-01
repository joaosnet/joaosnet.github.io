"""Guardrails of the autonomous agent. No network and no model calls."""

import subprocess

import pytest

from scripts import portfolio_agent as agent


@pytest.mark.parametrize(
    "path",
    ["../outside.txt", "/etc/passwd", "C:/Windows/win.ini", "a\\b.txt", "", ".git/config", ".env", ".env.local",
     "config/.env.production", "docs/../../x"],
)
def test_paths_that_can_never_be_read(path):
    with pytest.raises(ValueError):
        agent.safe_relative(path, writing=False)


@pytest.mark.parametrize(
    "path",
    [".github/workflows/agent.yml", ".githooks/pre-push", "analytics/collector.gs", "analytics/catalog.json",
     "scripts/portfolio_agent.py"],
)
def test_guardrails_are_readable_but_not_writable(path):
    assert agent.safe_relative(path, writing=False) == path
    with pytest.raises(ValueError):
        agent.safe_relative(path, writing=True)


def test_ordinary_files_are_writable():
    assert agent.safe_relative("templates/home.html", writing=True) == "templates/home.html"
    assert agent.safe_relative("scripts/build_cv.py", writing=True) == "scripts/build_cv.py"
    assert agent.safe_relative("content/./ui.json", writing=True) == "content/ui.json"


def test_checks_verdict():
    done = {"status": "completed", "conclusion": "success"}
    assert agent.checks_verdict([]) == "none"
    assert agent.checks_verdict([done, {"status": "in_progress", "conclusion": None}]) == "pending"
    assert agent.checks_verdict([done, {"status": "completed", "conclusion": "skipped"}]) == "green"
    assert agent.checks_verdict([done, {"status": "completed", "conclusion": "failure"}]) == "red"
    assert agent.checks_verdict([done, {"status": "completed", "conclusion": "cancelled"}]) == "red"


def test_dependabot_merges_are_limited_to_manifests_and_lockfiles():
    assert agent.only_dependency_files(["uv.lock"])
    assert agent.only_dependency_files(["package.json", "package-lock.json", "tools/pyproject.toml"])
    assert not agent.only_dependency_files([])
    assert not agent.only_dependency_files(["uv.lock", ".github/workflows/validate.yml"])
    assert not agent.only_dependency_files(["package.json", "scripts/postinstall.js"])


class DependabotGitHub:
    dry_run = False

    def __init__(self, files, runs, mergeable=True):
        self.files, self.runs, self.mergeable, self.merged = files, runs, mergeable, []

    def dependency_pulls(self, _):
        return [{"number": 7, "head": {"sha": "abc"}}]

    def call(self, *_, **__):
        return [{"filename": name} for name in self.files]

    def verdict(self, *_):
        return agent.checks_verdict(self.runs)

    def write(self, method, path, **_):
        if not self.mergeable:
            raise RuntimeError("405")
        self.merged.append(path)


def test_dependabot_pull_requests_merge_only_when_safe_and_green():
    green = [{"status": "completed", "conclusion": "success"}]
    red = [{"status": "completed", "conclusion": "failure"}]
    ok = DependabotGitHub(["uv.lock"], green)
    assert agent.settle_dependency_pulls(ok, "o/r") == {7: "merged"} and ok.merged
    for gh in (DependabotGitHub(["uv.lock"], red), DependabotGitHub(["uv.lock"], []),
               DependabotGitHub(["uv.lock", "setup.py"], green), DependabotGitHub(["uv.lock"], green, False)):
        assert agent.settle_dependency_pulls(gh, "o/r")[7].startswith("left") and not gh.merged


def test_project_repos_only_lists_the_owners_public_repositories():
    repos = agent.project_repos("joaosnet")
    assert repos and all(repo.startswith("joaosnet/") for repo in repos)
    assert len(repos) == len(set(repos))


def test_rotation_gives_every_project_a_turn_and_the_most_visited_two():
    projects = {"o/a": "a", "o/b": "b", "o/c": "c", "o/d": "d"}
    assert agent.rotation(projects, {}) == ["o/a", "o/b", "o/c", "o/d"]
    cycle = agent.rotation(projects, {"c": 9, "a": 4, "d": 1, "zzz": 50})
    assert sorted(set(cycle)) == sorted(projects)
    assert cycle.count("o/c") == 2 and cycle.count("o/a") == 2 and cycle.count("o/b") == 1
    assert all(cycle[i] != cycle[i - 1] for i in range(1, len(cycle)))


def test_diary_entry_reports_outcomes_and_telemetry_and_mentions_the_owner():
    telemetry = {"available": True, "events": 40, "days": 30, "name": {"page_view": 12},
                 "element": {"gate-recruiter": 3, "exit-no": 2}, "previous": {"events": 25}}
    entry = agent.diary_entry("joaosnet", {"o/r": "completed"}, {"o/r": "Abri o PR #5."}, telemetry,
                              {"output_tokens": 10}, "https://example.test/run", False)
    assert entry.startswith("@joaosnet ")
    assert "Abri o PR #5." in entry and "### o/r" in entry
    assert "40 eventos em 30 dias (período anterior: 25)" in entry
    assert "recrutando 3" in entry and "não 2" in entry
    offline = agent.diary_entry("joaosnet", {}, {}, {"available": False, "reason": "sem chave"}, {}, "", True)
    assert "dry-run" in offline and "Telemetria indisponível: sem chave" in offline


def test_diary_is_only_logged_in_dry_run(monkeypatch, capsys):
    monkeypatch.setenv("DIARY_TOKEN", "unused")
    monkeypatch.setattr(agent.requests, "Session", lambda: pytest.fail("no network in dry-run"))
    agent.post_diary("o/r", "corpo do diário", dry_run=True)
    assert "corpo do diário" in capsys.readouterr().out


def test_owner_notes_extend_the_instructions_only_when_set(monkeypatch):
    monkeypatch.delenv("AGENT_OWNER_NOTES", raising=False)
    assert agent.system_prompt() == agent.SYSTEM
    monkeypatch.setenv("AGENT_OWNER_NOTES", "Leave the changelog alone.")
    prompt = agent.system_prompt()
    assert prompt.startswith(agent.SYSTEM) and "Leave the changelog alone." in prompt
    assert "never quote" in prompt


def test_subprocess_environment_has_no_credentials(monkeypatch):
    for name in agent.SECRET_ENV:
        monkeypatch.setenv(name, "secret")
    assert not set(agent.SECRET_ENV) & set(agent.clean_env())


def test_telemetry_degrades_without_a_key(monkeypatch):
    monkeypatch.delenv("REPORT_KEY", raising=False)
    assert agent.fetch_telemetry()["available"] is False


class FakeGitHub:
    token, login, dry_run = "unused", "agent-user", True

    def repo(self, _):
        return {"default_branch": "main"}

    def ensure_label(self, _):
        pass

    def write(self, *_, **__):
        return {"number": 0}


def test_tools_edit_a_clone_and_refuse_protected_or_unchecked_changes(tmp_path, monkeypatch):
    pytest.importorskip("anthropic")
    origin = tmp_path / "origin"
    origin.mkdir()
    (origin / "README.md").write_text("hello world\n", encoding="utf-8")
    (origin / ".github").mkdir()
    (origin / ".github" / "ci.yml").write_text("on: push\n", encoding="utf-8")
    for command in (["init", "-q", "-b", "main"], ["add", "-A"],
                    ["-c", "user.name=t", "-c", "user.email=t@example.test", "commit", "-q", "-m", "init"]):
        subprocess.run(["git", *command], cwd=origin, check=True)

    real_git = agent.Workspace.git

    def local_clone(self, *args, **kwargs):
        if args[0] == "clone":
            args = ("clone", "--quiet", str(origin), ".")
        return real_git(self, *args, **{**kwargs, "auth": False})

    monkeypatch.setattr(agent.Workspace, "git", local_clone)
    clone = tmp_path / "clone"
    clone.mkdir()
    workspace = agent.Workspace(FakeGitHub(), "joaosnet/joaosnet.github.io", "joaosnet", True, clone)
    tools = {tool.name: tool for tool in workspace.tools()}
    assert set(tools) >= {"read_file", "replace_in_file", "run_checks", "create_issue", "publish_changes"}
    assert tools["publish_changes"].to_dict()["input_schema"]["required"] == ["title", "body"]

    assert "hello world" in tools["read_file"].call({"path": "README.md"})
    assert tools["read_file"].call({"path": ".git/config"}).startswith("ERROR")
    assert tools["write_file"].call({"path": ".github/ci.yml", "content": "x"}).startswith("ERROR")
    assert tools["replace_in_file"].call(
        {"path": "README.md", "old_text": "hello", "new_text": "olá"}
    ) == "edited README.md"
    # The portfolio requires green checks after the last edit.
    assert "run_checks must pass" in tools["publish_changes"].call({"title": "t", "body": "b"})
    workspace.checks_passed = True
    assert tools["publish_changes"].call({"title": "t", "body": "b"}).startswith("dry-run")
    assert "already published" in tools["publish_changes"].call({"title": "t", "body": "b"})


def test_github_client_retries_idempotent_requests_on_dropped_connections(monkeypatch):
    monkeypatch.setattr(agent.GitHub, "call", lambda self, *_, **__: {"login": "agent-user"})
    retries = agent.GitHub("unused", dry_run=True).session.get_adapter("https://api.github.com").max_retries
    assert retries.total >= 3
    assert {"GET", "PUT", "DELETE"} <= set(retries.allowed_methods) and "POST" not in retries.allowed_methods
