#!/usr/bin/env python3
"""Incremental git pre-push runner for asset provenance/citations and lecturer notes."""

from __future__ import annotations

import argparse
import pathlib
import subprocess
import sys


REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
AUDIT_SCRIPT = (
    REPO_ROOT
    / ".agents"
    / "skills"
    / "copyright-and-citation-audit"
    / "scripts"
    / "audit_assets.py"
)
NOTES_SCRIPT = REPO_ROOT / "lecturer" / "build_notes.py"
ZERO_SHA = "0" * 40


class DirectMainPushError(Exception):
    """Raised when git pre-push attempts to push directly to refs/heads/main."""


def run_git(*args: str) -> tuple[int, list[str]]:
    res = subprocess.run(
        ["git", *args],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    lines = [line.strip() for line in res.stdout.splitlines() if line.strip()]
    return res.returncode, lines


def commit_exists(rev: str) -> bool:
    code, _ = run_git("cat-file", "-e", f"{rev}^{{commit}}")
    return code == 0


def diff_names(base_rev: str, head_rev: str) -> list[str]:
    code, lines = run_git("diff", "--name-only", f"{base_rev}..{head_rev}")
    if code != 0:
        return []
    return lines


def collect_new_branch_changes(local_sha: str) -> tuple[bool, list[str]]:
    """Find changed files for a new branch using unique commits not yet on remotes."""
    code, commits = run_git("rev-list", "--not", "--remotes", local_sha)
    if code == 0 and commits:
        oldest = commits[-1]
        if commit_exists(f"{oldest}^1"):
            return False, diff_names(f"{oldest}^1", local_sha)
        return True, []

    for candidate in ("refs/remotes/origin/HEAD", "refs/remotes/origin/main"):
        mb_code, mb_lines = run_git("merge-base", local_sha, candidate)
        if mb_code == 0 and mb_lines:
            return False, diff_names(mb_lines[0], local_sha)

    if code == 0 and not commits:
        return False, []
    return True, []


def collect_changes_from_stdin() -> tuple[bool, list[str]]:
    """Parse git pre-push stdin tuples (<local_ref> <local_sha> <remote_ref> <remote_sha>)."""
    if sys.stdin.isatty():
        upstream_code, _ = run_git("rev-parse", "--verify", "@{u}")
        if upstream_code == 0:
            return False, diff_names("@{u}", "HEAD")
        return True, []

    raw_lines = [line.strip() for line in sys.stdin.read().splitlines() if line.strip()]
    if not raw_lines:
        upstream_code, _ = run_git("rev-parse", "--verify", "@{u}")
        if upstream_code == 0:
            return False, diff_names("@{u}", "HEAD")
        return True, []

    changed: set[str] = set()
    for line in raw_lines:
        parts = line.split()
        if len(parts) < 4:
            continue
        local_ref, local_sha, remote_ref, remote_sha = parts[:4]
        if remote_ref == "refs/heads/main":
            raise DirectMainPushError(local_ref)
        if local_sha == ZERO_SHA:
            continue
        if remote_sha != ZERO_SHA and commit_exists(remote_sha):
            changed.update(diff_names(remote_sha, local_sha))
        else:
            needs_full, files = collect_new_branch_changes(local_sha)
            if needs_full:
                return True, []
            changed.update(files)

    return False, sorted(changed)


def run_step(cmd: list[str], fail_msg: str) -> int:
    res = subprocess.run(cmd, cwd=REPO_ROOT, check=False)
    if res.returncode != 0:
        print("", file=sys.stderr)
        print(fail_msg, file=sys.stderr)
    return res.returncode


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run incremental or full pre-push audits."
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Run full-repository copyright, citation, and speaker-notes checks.",
    )
    parser.add_argument(
        "--base",
        default=None,
        help="Compare HEAD against this base git revision instead of reading pre-push stdin.",
    )
    parser.add_argument(
        "git_args",
        nargs="*",
        help=argparse.SUPPRESS,
    )
    args = parser.parse_args()

    force_full = args.all
    changed_files: list[str] = []

    if not force_full:
        if args.base:
            if commit_exists(args.base):
                changed_files = diff_names(args.base, "HEAD")
            else:
                force_full = True
        else:
            try:
                force_full, changed_files = collect_changes_from_stdin()
            except DirectMainPushError:
                print(
                    "[pre-push] Direct pushes to 'main' are blocked by repository policy.\n"
                    "[pre-push] Push your feature branch and merge via Pull Request (Squash & Merge keeping commit messages):\n"
                    "[pre-push]   gh pr create --base main --fill\n"
                    "[pre-push]   gh pr merge --squash --delete-branch",
                    file=sys.stderr,
                )
                return 1

    if force_full:
        print("[pre-push] Running full audit...", flush=True)
        audit_cmd = [sys.executable, str(AUDIT_SCRIPT)]
        notes_cmd = [sys.executable, str(NOTES_SCRIPT), "--check"]
    elif not changed_files:
        print("[pre-push] No changed files to audit.", flush=True)
        return 0
    else:
        print(f"[pre-push] Checking {len(changed_files)} changed file(s)...", flush=True)
        audit_cmd = [sys.executable, str(AUDIT_SCRIPT), "--changed-files", *changed_files]
        notes_cmd = [
            sys.executable,
            str(NOTES_SCRIPT),
            "--check",
            "--changed-files",
            *changed_files,
        ]

    status = run_step(
        audit_cmd,
        "[pre-push] Push blocked by copyright-and-citation-audit. Fix the [RED] items above before pushing.",
    )
    if status != 0:
        return status

    status = run_step(
        notes_cmd,
        "[pre-push] Push blocked by lecturer-notes-sync. Update lecturer/speaker-notes.md and run 'python lecturer/build_notes.py' before pushing.",
    )
    if status != 0:
        return status

    return 0


if __name__ == "__main__":
    sys.exit(main())
