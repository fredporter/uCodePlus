"""Export the reviewed After Hours editions for the uCode Reader.

The engine is the only renderer. This writes its layer JSON as a reviewed
artifact set — the pages plus a manifest naming the fixture, engine revision and
sha256 of each page — so uCode can serve them without rendering anything itself.

    python3 scripts/export_edition.py                 # write to ../uCode/library/teletext/after-hours
    python3 scripts/export_edition.py --check         # verify the copy matches the engine
    python3 scripts/export_edition.py --target DIR    # somewhere else
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PAGES = [300, 301, 302, 303, 304, 305]
DEFAULT_TARGET = REPO.parent / "uCode" / "library" / "teletext" / "after-hours"


def engine_revision() -> str:
    try:
        return subprocess.check_output(
            ["git", "-C", str(REPO), "rev-parse", "--short", "HEAD"], text=True
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def render(page: int, broadcast: bool = False) -> bytes:
    command = ["cargo", "run", "--quiet", "--", "--page", str(page)]
    if broadcast:
        command.append("--broadcast")
    return subprocess.run(command, cwd=REPO, capture_output=True, check=True).stdout


def fixture_digest(page: int) -> str:
    path = REPO / "fixtures" / "teletext" / f"p{page}.json"
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", type=Path, default=DEFAULT_TARGET)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target: Path = args.target

    if args.check:
        manifest_path = target / "manifest.json"
        if not manifest_path.is_file():
            print(f"no manifest at {manifest_path}", file=sys.stderr)
            return 1
        manifest = json.loads(manifest_path.read_text())
        problems = []
        for entry in manifest["pages"]:
            path = target / entry["file"]
            if not path.is_file():
                problems.append(f"{entry['file']}: missing")
                continue
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest != entry["sha256"]:
                problems.append(f"{entry['file']}: sha256 {digest[:12]} != recorded {entry['sha256'][:12]}")
            if render(entry["page"]) != path.read_bytes():
                problems.append(f"{entry['file']}: differs from the engine output")
        for problem in problems:
            print(problem)
        print(f"{'copy matches the engine' if not problems else str(len(problems)) + ' problem(s)'}")
        return 0 if not problems else 1

    target.mkdir(parents=True, exist_ok=True)
    entries = []
    for page in PAGES:
        payload = render(page)
        name = f"p{page}.json"
        (target / name).write_bytes(payload)
        entries.append(
            {
                "page": page,
                "file": name,
                "sha256": hashlib.sha256(payload).hexdigest(),
                "bytes": len(payload),
                "fixture_sha256": fixture_digest(page),
            }
        )
        print(f"p{page}: {len(payload)} B -> {name}")

    manifest = {
        "schema": "ucode.teletext.edition/1",
        "collection": "after-hours",
        "task": "after-hours-teletext",
        "runner": "teletext-grid",
        "engine": {"repository": "uCodePlus", "revision": engine_revision()},
        "exported_at": datetime.now(tz=timezone.utc).isoformat(),
        "columns": 80,
        "rows": 24,
        "pages": entries,
    }
    (target / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"manifest: {len(entries)} page(s) at engine {manifest['engine']['revision']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
