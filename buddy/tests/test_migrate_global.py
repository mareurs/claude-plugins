"""Tests for scripts/migrate_global.py — per-profile → ~/.buddy merge."""
import time
from pathlib import Path

import pytest

from scripts import migrate_global as migrate


def _profile(home: Path, name: str):
    d = home / name / "buddy"
    d.mkdir(parents=True)
    return d


def test_copies_absent_files(tmp_path):
    home = tmp_path
    dest = tmp_path / ".buddy"
    p = _profile(home, ".claude-sdd")
    (p / "skills" / "codescout-pika").mkdir(parents=True)
    (p / "skills" / "codescout-pika" / "SKILL.md").write_text("pika\n")
    migrate.run(home=home, dest=dest, apply=True)
    assert (dest / "skills" / "codescout-pika" / "SKILL.md").read_text() == "pika\n"


def test_every_managed_profile_is_a_migration_source(tmp_path):
    # An unfamiliar profile name is picked up from its legacy Buddy directory.
    home = tmp_path
    dest = tmp_path / ".buddy"
    p = _profile(home, ".claude-new-profile")
    (p / "skills" / "x").mkdir(parents=True)
    (p / "skills" / "x" / "SKILL.md").write_text("stef\n")
    migrate.run(home=home, dest=dest, apply=True)
    assert (dest / "skills" / "x" / "SKILL.md").read_text() == "stef\n"



def test_identical_is_deduped_no_backup(tmp_path):
    home = tmp_path
    dest = tmp_path / ".buddy"
    for prof in (".claude-sdd", ".claude-kat"):
        p = _profile(home, prof)
        (p / "skills" / "x").mkdir(parents=True)
        (p / "skills" / "x" / "SKILL.md").write_text("same\n")
    migrate.run(home=home, dest=dest, apply=True)
    assert (dest / "skills" / "x" / "SKILL.md").read_text() == "same\n"
    assert not (dest / ".migration-backup").exists()


def test_divergent_newest_wins_loser_archived(tmp_path):
    home = tmp_path
    dest = tmp_path / ".buddy"
    older = _profile(home, ".claude-sdd")
    (older / "skills" / "x").mkdir(parents=True)
    f_old = older / "skills" / "x" / "SKILL.md"
    f_old.write_text("OLD\n")
    newer = _profile(home, ".claude-kat")
    (newer / "skills" / "x").mkdir(parents=True)
    f_new = newer / "skills" / "x" / "SKILL.md"
    f_new.write_text("NEW\n")
    import os
    os.utime(f_old, (1000, 1000))
    os.utime(f_new, (2000, 2000))
    migrate.run(home=home, dest=dest, apply=True)
    assert (dest / "skills" / "x" / "SKILL.md").read_text() == "NEW\n"
    backups = list((dest / ".migration-backup").rglob("SKILL.md"))
    assert any(b.read_text() == "OLD\n" for b in backups)


@pytest.mark.parametrize("delta_ns", [0, 1])
def test_migration_picks_newest_file_at_filesystem_precision(tmp_path, delta_ns):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_text('{"label": "incoming"}\n')
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text('{"label": "current"}\n')
    base = 1_700_000_000_000_000_000
    os.utime(target, ns=(base, base))
    os.utime(incoming, ns=(base + delta_ns, base + delta_ns))
    if incoming.stat().st_mtime_ns - target.stat().st_mtime_ns != delta_ns:
        pytest.skip("This filesystem cannot represent the test's timestamp difference.")

    migrate.run(home=tmp_path, dest=dest, apply=True)

    backup = dest / ".migration-backup" / ".claude-sdd" / "identity.json"
    winner, loser = ("incoming", "current") if delta_ns else ("current", "incoming")
    assert target.read_text() == f'{{"label": "{winner}"}}\n'
    assert backup.read_text() == f'{{"label": "{loser}"}}\n'


def test_repeated_conflicts_preserve_each_legacy_version(tmp_path):
    import os

    relative = Path("skills/x/SKILL.md")
    source = _profile(tmp_path, ".claude-sdd") / relative
    source.parent.mkdir(parents=True)
    dest = tmp_path / ".buddy"
    winner = dest / relative
    winner.parent.mkdir(parents=True)
    winner.write_text("current skill\n")
    os.utime(winner, (3000, 3000))

    archive = dest / ".migration-backup"
    for older in ("first version\n", "later version\n"):
        source.write_text(older)
        os.utime(source, (1000, 1000))
        before = set(archive.rglob("*"))
        preview = migrate.run(home=tmp_path, dest=dest, apply=False)
        assert preview["backups"] == 1
        assert set(archive.rglob("*")) == before

        stats = migrate.run(home=tmp_path, dest=dest, apply=True)
        assert stats["conflicts"] == stats["backups"] == 1

    first = archive / ".claude-sdd" / relative
    assert first.read_text() == "first version\n"
    paths = sorted(archive.rglob("SKILL.md"))
    assert sorted(path.read_text() for path in paths) == ["first version\n", "later version\n"]
    assert winner.read_text() == "current skill\n"

    rerun = migrate.run(home=tmp_path, dest=dest, apply=True)
    assert rerun["conflicts"] == 1
    assert rerun["backups"] == 0
    assert sorted(archive.rglob("SKILL.md")) == paths


@pytest.mark.parametrize("existing_backup", [False, True])
def test_migration_rejects_loser_changed_before_backup(tmp_path, monkeypatch, existing_backup):
    import os

    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    source.write_text('{"label": "legacy"}\n')
    os.utime(source, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text('{"label": "current"}\n')
    os.utime(target, (2000, 2000))
    backup = dest / ".migration-backup" / ".claude-sdd" / "identity.json"
    edited = '{"label": "new legacy edit"}\n'

    def edit_legacy():
        source.write_text(edited)
        os.utime(source, (3000, 3000))

    archive = migrate._archive_conflict
    digest = migrate._archive_digest

    def edit_before_archive(*args, **kwargs):
        edit_legacy()
        return archive(*args, **kwargs)

    def edit_before_digest(path):
        if path == source:
            edit_legacy()
        return digest(path)

    with monkeypatch.context() as patch:
        if existing_backup:
            backup.parent.mkdir(parents=True)
            backup.write_text(edited)
            patch.setattr(migrate, "_archive_digest", edit_before_digest)
        else:
            patch.setattr(migrate, "_archive_conflict", edit_before_archive)
        with pytest.raises(OSError, match="changed during migration copy"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert source.read_text() == edited
    assert target.read_text() == '{"label": "current"}\n'
    archives = sorted(path.read_text() for path in backup.parent.parent.rglob("identity.json"))
    assert archives == ([edited] if existing_backup else [])

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert target.read_text() == edited


def test_archive_write_failure_keeps_the_current_file(tmp_path, monkeypatch):
    import os

    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    source.write_text('{"label": "legacy"}\n')
    os.utime(source, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    winner = dest / "identity.json"
    winner.write_text('{"label": "current"}\n')
    os.utime(winner, (1000, 1000))

    def fail_copy(original, archived):
        archived.write(b"partial")
        raise OSError("archive write failed")

    with monkeypatch.context() as patch:
        patch.setattr(migrate.shutil, "copyfileobj", fail_copy)
        with pytest.raises(OSError, match="archive write failed"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert winner.read_text() == '{"label": "current"}\n'
    assert source.read_text() == '{"label": "legacy"}\n'
    assert not list((dest / ".migration-backup").rglob("identity.json"))


def test_interrupted_version_archive_can_be_retried(tmp_path):
    import os
    import subprocess
    import sys

    home = tmp_path
    source = _profile(home, ".claude-sdd") / "identity.json"
    dest = home / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text("current\n")
    os.utime(target, (3000, 3000))
    source.write_text("first legacy\n")
    os.utime(source, (1000, 1000))
    migrate.run(home=home, dest=dest, apply=True)

    source.write_text("second legacy\n")
    os.utime(source, (1000, 1000))
    interrupt = """
import os
import sys
from scripts import migrate_global

def stop_during_copy(original, archived):
    archived.write(b"partial")
    archived.flush()
    os._exit(73)

migrate_global.shutil.copyfileobj = stop_during_copy
sys.exit(migrate_global.main(sys.argv[1:]))
"""
    child = subprocess.run(
        [sys.executable, "-c", interrupt, "--home", str(home), "--dest", str(dest), "--apply"],
        cwd=Path(migrate.__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=10,
    )
    assert child.returncode == 73, child.stderr
    assert target.read_text() == "current\n"
    assert source.read_text() == "second legacy\n"
    archives = dest / ".migration-backup"
    first = archives / ".claude-sdd" / "identity.json"
    assert first.read_text() == "first legacy\n"

    assert migrate.main(["--home", str(home), "--dest", str(dest), "--apply"]) == 0

    assert first.read_text() == "first legacy\n"
    versions = sorted(path.read_text() for path in (archives / ".versions").rglob("identity.json"))
    assert versions == ["second legacy\n"]


@pytest.mark.parametrize("old_bytes", [b"", b"second", b"unrelated"])
def test_migration_recovers_a_truncated_legacy_version_archive(tmp_path, old_bytes):
    import hashlib
    import os

    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"current\n")
    os.utime(target, (3000, 3000))
    content = b"second legacy\n"
    source.write_bytes(content)
    os.utime(source, (1000, 1000))

    archives = dest / ".migration-backup"
    first = archives / ".claude-sdd" / "identity.json"
    first.parent.mkdir(parents=True)
    first.write_bytes(b"first legacy\n")
    digest = hashlib.sha256(content).hexdigest()
    version = archives / ".versions" / ".claude-sdd" / digest / "identity.json"
    version.parent.mkdir(parents=True)
    version.write_bytes(old_bytes)

    if old_bytes == b"unrelated":
        for apply in [False, True]:
            with pytest.raises(FileExistsError, match="backup slot contains unexpected data"):
                migrate.run(home=tmp_path, dest=dest, apply=apply)
        assert version.read_bytes() == old_bytes
        assert list(version.parent.iterdir()) == [version]
        return

    preview = migrate.run(home=tmp_path, dest=dest, apply=False)
    assert preview["backups"] == 1
    assert version.read_bytes() == old_bytes
    assert list(version.parent.iterdir()) == [version]

    stats = migrate.run(home=tmp_path, dest=dest, apply=True)

    assert stats["backups"] == 1
    assert version.read_bytes() == content
    saved = list(version.parent.glob(".migration-incomplete-*/identity.json"))
    assert [path.read_bytes() for path in saved] == [old_bytes]
    assert first.read_bytes() == b"first legacy\n"
    assert target.read_bytes() == b"current\n"
    assert migrate.run(home=tmp_path, dest=dest, apply=True)["backups"] == 0
    assert list(version.parent.glob(".migration-incomplete-*/identity.json")) == saved


@pytest.mark.parametrize("stage", ["copy", "hash", "prefix"])
def test_migration_archive_rejects_a_fifo_inserted_before_reading(tmp_path, stage):
    import hashlib
    import os
    import stat
    import subprocess
    import sys

    if not hasattr(os, "mkfifo"):
        pytest.skip("This platform does not support POSIX named pipes")
    legacy = _profile(tmp_path, ".claude") / "identity.json"
    legacy_text = b"second legacy\n"
    legacy.write_bytes(legacy_text)
    os.utime(legacy, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"current\n")
    os.utime(target, (3000, 3000))
    archives = dest / ".migration-backup"
    first = archives / ".claude" / "identity.json"
    digest = hashlib.sha256(legacy_text).hexdigest()
    version = archives / ".versions" / ".claude" / digest / "identity.json"
    if stage != "copy":
        first.parent.mkdir(parents=True)
        first.write_bytes(b"first legacy\n")
    if stage == "prefix":
        version.parent.mkdir(parents=True)
        version.write_bytes(b"second")
    swapped_path = {"copy": legacy, "hash": first, "prefix": version}[stage]
    original_bytes = swapped_path.read_bytes()
    interpose = """
import os
from pathlib import Path
import sys
from scripts import migrate_global

stage, replaced = sys.argv[1:3]
replaced = Path(replaced)

def swap_for_fifo(path):
    if path == replaced:
        path.replace(path.with_suffix(".before-fifo"))
        os.mkfifo(path)

if stage == "copy":
    validate = migrate_global._check_copy_source

    def replace_checked_source(path, expected):
        validate(path, expected)
        swap_for_fifo(path)

    migrate_global._check_copy_source = replace_checked_source
elif stage == "hash":
    digest = migrate_global._archive_digest

    def replace_before_hash(path):
        swap_for_fifo(path)
        return digest(path)

    migrate_global._archive_digest = replace_before_hash
else:
    is_prefix = migrate_global._is_archive_prefix

    def replace_before_prefix_check(path, source):
        swap_for_fifo(path)
        return is_prefix(path, source)

    migrate_global._is_archive_prefix = replace_before_prefix_check

sys.exit(migrate_global.main(sys.argv[3:]))
"""
    child = subprocess.run(
        [
            sys.executable, "-c", interpose, stage, str(swapped_path),
            "--home", str(tmp_path), "--dest", str(dest), "--apply",
        ],
        cwd=Path(migrate.__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=3,
    )

    assert child.returncode == 1, child.stderr
    assert "migration path conflict: expected a file at" in child.stderr
    assert str(swapped_path) in child.stderr
    assert stat.S_ISFIFO(swapped_path.lstat().st_mode)
    assert swapped_path.with_suffix(".before-fifo").read_bytes() == original_bytes
    assert target.read_bytes() == b"current\n"
    if stage != "copy":
        assert legacy.read_bytes() == legacy_text
    assert not list(archives.rglob(".migration-archive-*"))


def _reads_fixture(original, source: Path) -> bool:
    data = original.read()
    original.seek(0)
    return data == source.read_bytes()


@pytest.mark.parametrize("existing", [False, True])
def test_partial_file_copy_keeps_the_destination_unchanged(tmp_path, monkeypatch, existing):
    import os

    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    source.write_text('{"label": "incoming"}\n')
    os.utime(source, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    if existing:
        target.write_text('{"label": "current"}\n')
        os.utime(target, (1000, 1000))

    copyfileobj = migrate.shutil.copyfileobj

    def fail_copy(original, destination):
        if _reads_fixture(original, source):
            destination.write(b"partial")
            raise OSError("copy interrupted")
        copyfileobj(original, destination)

    with monkeypatch.context() as patch:
        patch.setattr(migrate.shutil, "copyfileobj", fail_copy)
        with pytest.raises(OSError, match="copy interrupted"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert source.read_text() == '{"label": "incoming"}\n'
    if existing:
        assert target.read_text() == '{"label": "current"}\n'
        assert (dest / ".migration-backup/.claude-sdd/identity.json").read_bytes() == target.read_bytes()
    else:
        assert not target.exists()
    assert not list(dest.glob(".migration-copy-*"))


@pytest.mark.parametrize("existing", [False, True])
def test_migration_copy_rejects_source_fifo_inserted_at_open(tmp_path, existing):
    import os
    import stat
    import subprocess
    import sys

    if not hasattr(os, "mkfifo"):
        pytest.skip("This platform does not support POSIX named pipes")
    source = _profile(tmp_path, ".claude") / "identity.json"
    original = b'{"label": "incoming"}\n'
    source.write_bytes(original)
    os.utime(source, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    previous = b'{"label": "current"}\n'
    if existing:
        target.write_bytes(previous)
        os.utime(target, (1000, 1000))
    interpose = """
import builtins
import os
from pathlib import Path
import sys
from scripts import migrate_global

source = Path(sys.argv[1])
staged = False
swapped = False
mkstemp = migrate_global.tempfile.mkstemp

def track_staging(**kwargs):
    global staged
    result = mkstemp(**kwargs)
    if kwargs.get("prefix") == ".migration-copy-":
        staged = True
    return result

def replace_at_open(open_file):
    def intercepted(path, *args, **kwargs):
        global swapped
        if staged and not swapped and path == source:
            source.replace(source.with_suffix(".before-fifo"))
            os.mkfifo(source)
            swapped = True
        return open_file(path, *args, **kwargs)
    return intercepted

migrate_global.tempfile.mkstemp = track_staging
builtins.open = replace_at_open(builtins.open)
os.open = replace_at_open(os.open)
sys.exit(migrate_global.main(sys.argv[2:]))
"""
    child = subprocess.run(
        [
            sys.executable, "-c", interpose, str(source),
            "--home", str(tmp_path), "--dest", str(dest), "--apply",
        ],
        cwd=Path(migrate.__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=3,
    )

    assert child.returncode == 1, child.stderr
    assert "migration path conflict: expected a file at" in child.stderr
    assert str(source) in child.stderr
    assert stat.S_ISFIFO(source.lstat().st_mode)
    assert source.with_suffix(".before-fifo").read_bytes() == original
    assert not list(dest.glob(".migration-copy-*"))
    if existing:
        assert target.read_bytes() == previous
        backup = dest / ".migration-backup" / ".claude" / "identity.json"
        assert backup.read_bytes() == previous
    else:
        assert not target.exists()


def _simulate_windows_path_change_time(patch, changed: Path) -> None:
    from types import SimpleNamespace

    path_stat = Path.stat
    creation_time = path_stat(changed).st_ctime_ns - 1

    def stat_with_creation_time(path, *args, **kwargs):
        info = path_stat(path, *args, **kwargs)
        if path != changed:
            return info
        return SimpleNamespace(
            st_mode=info.st_mode,
            st_dev=info.st_dev,
            st_ino=info.st_ino,
            st_size=info.st_size,
            st_atime_ns=info.st_atime_ns,
            st_mtime_ns=info.st_mtime_ns,
            st_ctime_ns=creation_time,
        )

    patch.setattr(Path, "stat", stat_with_creation_time)


@pytest.mark.parametrize("stage", ["copy", "duplicate", "archive"])
def test_migration_accepts_unchanged_files_with_split_change_times(tmp_path, monkeypatch, stage):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    content = b'{"label": "legacy"}\n'
    incoming.write_bytes(content)
    os.utime(incoming, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    if stage != "copy":
        target.write_bytes(content if stage == "duplicate" else b'{"label": "current"}\n')
        os.utime(target, (3000, 3000))

    with monkeypatch.context() as patch:
        _simulate_windows_path_change_time(patch, incoming)
        stats = migrate.run(home=tmp_path, dest=dest, apply=True)

    counter = {"copy": "copied", "duplicate": "skipped", "archive": "backups"}[stage]
    assert stats[counter] == 1
    assert target.read_bytes() == (b'{"label": "current"}\n' if stage == "archive" else content)
    if stage == "archive":
        assert (dest / ".migration-backup/.claude-sdd/identity.json").read_bytes() == content


def test_duplicate_comparison_detects_edit_with_split_change_times(tmp_path, monkeypatch):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    original = b'{"label": "old"}\n'
    edited = b'{"label": "new"}\n'
    incoming.write_bytes(original)
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(original)
    stat_if_present = migrate._stat_if_present

    def change_after_read(path):
        if path == incoming:
            before = path.stat()
            path.write_bytes(edited)
            os.utime(path, ns=(before.st_atime_ns, before.st_mtime_ns))
        return stat_if_present(path)

    with monkeypatch.context() as patch:
        _simulate_windows_path_change_time(patch, incoming)
        patch.setattr(migrate, "_stat_if_present", change_after_read)
        with pytest.raises(OSError, match="changed during migration comparison"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert incoming.read_bytes() == edited
    assert target.read_bytes() == original


@pytest.mark.parametrize("stage", ["destination", "archive"])
@pytest.mark.parametrize("split_timestamps", [False, True], ids=["native", "split-timestamps"])
def test_migration_refuses_data_changed_while_copying(tmp_path, monkeypatch, stage, split_timestamps):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_text('{"label": "incoming"}\n')
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text('{"label": "original"}\n')
    os.utime(target, (1000, 1000))
    changed = incoming if stage == "destination" else target

    def change_file():
        before = changed.stat()
        changed.write_text('{"label": "modified"}\n')
        if os.name != "nt":
            os.utime(changed, ns=(before.st_atime_ns, before.st_mtime_ns))

    copyfileobj = migrate.shutil.copyfileobj

    def edit_after_copy(source, temporary):
        copied_changed_file = _reads_fixture(source, changed)
        copyfileobj(source, temporary)
        if copied_changed_file:
            change_file()

    with monkeypatch.context() as patch:
        if split_timestamps:
            _simulate_windows_path_change_time(patch, changed)
        patch.setattr(migrate.shutil, "copyfileobj", edit_after_copy)
        with pytest.raises(OSError, match="changed during migration copy"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert changed.read_text() == '{"label": "modified"}\n'
    assert not list(dest.glob(".migration-copy-*"))
    if stage == "destination":
        assert target.read_text() == '{"label": "original"}\n'
    else:
        assert incoming.read_text() == '{"label": "incoming"}\n'
        assert not list((dest / ".migration-backup").rglob("identity.json"))


@pytest.mark.parametrize("change", ["created", "created_link", "edited", "edited_after_backup"])
def test_migration_preserves_destination_updated_before_replacement(tmp_path, monkeypatch, change):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_text('{"label": "incoming"}\n')
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    if change.startswith("edited"):
        target.write_text('{"label": "original"}\n')
        os.utime(target, (1000, 1000))

    link_target = tmp_path / "not-yet-created.json"

    def edit_destination():
        if change == "created_link":
            target.symlink_to(link_target)
        else:
            target.write_text('{"label": "local edit"}\n')

    copyfileobj = migrate.shutil.copyfileobj
    archive = migrate._archive_conflict

    def edit_while_staging(source, temporary):
        copied_incoming = _reads_fixture(source, incoming)
        copyfileobj(source, temporary)
        if copied_incoming:
            edit_destination()

    def edit_after_backup(*args, **kwargs):
        result = archive(*args, **kwargs)
        edit_destination()
        return result

    with monkeypatch.context() as patch:
        if change == "edited_after_backup":
            patch.setattr(migrate, "_archive_conflict", edit_after_backup)
        else:
            patch.setattr(migrate.shutil, "copyfileobj", edit_while_staging)
        with pytest.raises(OSError, match="destination changed before migration replacement"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    if change == "created_link":
        assert target.readlink() == link_target
    else:
        assert target.read_text() == '{"label": "local edit"}\n'
    assert incoming.read_text() == '{"label": "incoming"}\n'
    assert not list(dest.glob(".migration-copy-*"))


def test_migration_reconsiders_the_winner_if_source_changes_after_backup(tmp_path, monkeypatch):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_text('{"label": "initial candidate"}\n')
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_text('{"label": "current"}\n')
    os.utime(target, (1000, 1000))
    archive = migrate._archive_conflict

    def change_source_after_backup(*args, **kwargs):
        result = archive(*args, **kwargs)
        incoming.write_text('{"label": "older candidate"}\n')
        os.utime(incoming, (500, 500))
        return result

    with monkeypatch.context() as patch:
        patch.setattr(migrate, "_archive_conflict", change_source_after_backup)
        with pytest.raises(OSError, match="changed during migration copy"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert target.read_text() == '{"label": "current"}\n'
    assert incoming.read_text() == '{"label": "older candidate"}\n'
    assert not list(dest.glob(".migration-copy-*"))

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert target.read_text() == '{"label": "current"}\n'
    archives = (dest / ".migration-backup").rglob("identity.json")
    assert {path.read_text() for path in archives} == {
        '{"label": "current"}\n',
        '{"label": "older candidate"}\n',
    }


@pytest.mark.parametrize("changed", ["source", "destination"])
def test_migration_detects_same_size_edit_after_backup_with_split_times(
    tmp_path, monkeypatch, changed
):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_bytes(b"incoming\n")
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"original\n")
    os.utime(target, (1000, 1000))
    edited_file = incoming if changed == "source" else target
    archive = migrate._archive_conflict

    def edit_after_backup(*args, **kwargs):
        result = archive(*args, **kwargs)
        before = edited_file.stat()
        edited_file.write_bytes(b"modified\n")
        os.utime(edited_file, ns=(before.st_atime_ns, before.st_mtime_ns))
        return result

    message = (
        "changed during migration copy" if changed == "source"
        else "destination changed before migration replacement"
    )
    with monkeypatch.context() as patch:
        _simulate_windows_path_change_time(patch, edited_file)
        patch.setattr(migrate, "_archive_conflict", edit_after_backup)
        with pytest.raises(OSError, match=message):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert incoming.read_bytes() == (b"modified\n" if changed == "source" else b"incoming\n")
    assert target.read_bytes() == (b"modified\n" if changed == "destination" else b"original\n")
    assert not list(dest.glob(".migration-copy-*"))
    backups = dest / ".migration-backup"
    assert {path.read_bytes() for path in backups.rglob("identity.json")} == {b"original\n"}

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert target.read_bytes() == incoming.read_bytes()
    expected = {b"original\n", b"modified\n"} if changed == "destination" else {b"original\n"}
    assert {path.read_bytes() for path in backups.rglob("identity.json")} == expected


def test_migration_detects_same_size_source_edit_after_metadata_staging(tmp_path, monkeypatch):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_bytes(b"incoming\n")
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"original\n")
    os.utime(target, (1000, 1000))
    copystat = migrate.shutil.copystat
    edits = []

    def edit_after_metadata_staging(src, dst, *args, **kwargs):
        result = copystat(src, dst, *args, **kwargs)
        if Path(src) == incoming and Path(dst).name.startswith(".migration-copy-"):
            before = incoming.stat()
            incoming.write_bytes(b"modified\n")
            os.utime(incoming, ns=(before.st_atime_ns, before.st_mtime_ns))
            edits.append(dst)
        return result

    with monkeypatch.context() as patch:
        _simulate_windows_path_change_time(patch, incoming)
        patch.setattr(migrate.shutil, "copystat", edit_after_metadata_staging)
        with pytest.raises(OSError, match="changed during migration copy"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert len(edits) == 1
    assert incoming.read_bytes() == b"modified\n"
    assert target.read_bytes() == b"original\n"
    assert not list(dest.glob(".migration-copy-*"))


def test_migration_detects_same_size_source_edit_after_metadata_staging_without_destination(
    tmp_path, monkeypatch
):
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    incoming.write_bytes(b"incoming\n")
    os.utime(incoming, (3000, 3000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    copystat = migrate.shutil.copystat
    edits = []

    def edit_after_metadata_staging(src, dst, *args, **kwargs):
        result = copystat(src, dst, *args, **kwargs)
        if Path(src) == incoming and Path(dst).name.startswith(".migration-copy-"):
            before = incoming.stat()
            incoming.write_bytes(b"modified\n")
            os.utime(incoming, ns=(before.st_atime_ns, before.st_mtime_ns))
            edits.append(dst)
        return result

    with monkeypatch.context() as patch:
        _simulate_windows_path_change_time(patch, incoming)
        patch.setattr(migrate.shutil, "copystat", edit_after_metadata_staging)
        with pytest.raises(OSError, match="changed during migration copy"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert len(edits) == 1
    assert incoming.read_bytes() == b"modified\n"
    assert not target.exists()
    assert not list(dest.glob(".migration-copy-*"))


def test_replacing_a_linked_destination_keeps_the_link_and_incoming_metadata(tmp_path):
    import os

    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    source.write_text('{"label": "incoming"}\n')
    source.chmod(0o640)
    os.utime(source, (3000, 3000))
    target = tmp_path / "linked-identity.json"
    target.write_text('{"label": "current"}\n')
    os.utime(target, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    link = dest / "identity.json"
    link.symlink_to(target)

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert link.is_symlink()
    assert target.read_text() == source.read_text()
    assert target.stat().st_mtime_ns == source.stat().st_mtime_ns
    assert target.stat().st_mode == source.stat().st_mode


@pytest.mark.parametrize("apply", [False, True])
@pytest.mark.parametrize("linked", ["file", "directory"])
def test_migration_refuses_configuration_writes_into_another_legacy_profile(
    tmp_path, apply, linked
):
    import os

    incoming_profile = _profile(tmp_path, ".claude")
    linked_profile = _profile(tmp_path, ".claude-sdd")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    if linked == "file":
        relative = Path("identity.json")
        other = linked_profile / relative
        other.write_text("later profile\n", encoding="utf-8")
        os.utime(other, (1000, 1000))
        link = dest / relative
        link.symlink_to(other)
    else:
        relative = Path("skills/note.md")
        other = linked_profile / relative
        other.parent.mkdir()
        (other.parent / "existing.md").write_text("later skill\n", encoding="utf-8")
        link = dest / relative.parent
        link.symlink_to(other.parent, target_is_directory=True)
    incoming = incoming_profile / relative
    incoming.parent.mkdir(exist_ok=True)
    incoming.write_text("incoming\n", encoding="utf-8")
    os.utime(incoming, (3000, 3000))

    with pytest.raises(ValueError, match="destination resolves inside legacy data"):
        migrate.run(home=tmp_path, dest=dest, apply=apply)

    assert incoming.read_text(encoding="utf-8") == "incoming\n"
    if linked == "file":
        assert other.read_text(encoding="utf-8") == "later profile\n"
    else:
        assert not other.exists()
        assert (other.parent / "existing.md").read_text(encoding="utf-8") == "later skill\n"
    assert link.is_symlink()
    assert not (dest / ".migration-backup").exists()


@pytest.mark.parametrize("apply", [False, True])
@pytest.mark.parametrize("operation", ["first", "version", "recover"])
def test_migration_refuses_backup_writes_into_another_legacy_profile(
    tmp_path, apply, operation
):
    import hashlib
    import os

    incoming = _profile(tmp_path, ".claude") / "identity.json"
    old = b"legacy configuration\n"
    incoming.write_bytes(old)
    os.utime(incoming, (1000, 1000))
    other_profile = _profile(tmp_path, ".claude-sdd")
    sentinel = other_profile / "unmanaged.txt"
    sentinel.write_bytes(b"later profile\n")

    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"current\n")
    os.utime(target, (3000, 3000))

    backups = dest / ".migration-backup"
    first = backups / ".claude" / "identity.json"
    if operation == "first":
        backups.symlink_to(other_profile, target_is_directory=True)
    else:
        first.parent.mkdir(parents=True)
        first.write_bytes(b"earlier backup\n")
        (backups / ".versions").symlink_to(other_profile, target_is_directory=True)
    if operation == "recover":
        digest = hashlib.sha256(old).hexdigest()
        partial = other_profile / ".claude" / digest / "identity.json"
        partial.parent.mkdir(parents=True)
        partial.write_bytes(b"legacy")
    before_paths = sorted(other_profile.rglob("*"))
    before = {
        path.relative_to(other_profile): path.read_bytes() for path in before_paths if path.is_file()
    }

    with pytest.raises(ValueError, match="destination resolves inside legacy data"):
        migrate.run(home=tmp_path, dest=dest, apply=apply)

    assert sorted(other_profile.rglob("*")) == before_paths
    assert {path: (other_profile / path).read_bytes() for path in before} == before
    assert incoming.read_bytes() == old
    assert target.read_bytes() == b"current\n"
    if operation != "first":
        assert first.read_bytes() == b"earlier backup\n"


@pytest.mark.parametrize("apply", [False, True])
def test_migration_refuses_history_writes_into_another_legacy_profile(tmp_path, apply):
    incoming = _profile(tmp_path, ".claude") / "summons.log"
    other = _profile(tmp_path, ".claude-sdd") / "summons.log"
    imported = "200\tplanning-crane\tsummoned\n"
    resident = "100\tdebugging-yeti\tsummoned\n"
    incoming.write_text(imported, encoding="utf-8")
    other.write_text(resident, encoding="utf-8")
    original_paths = sorted(other.parent.iterdir())
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    target.symlink_to(other)

    with pytest.raises(ValueError, match="destination resolves inside legacy data"):
        migrate.run(home=tmp_path, dest=dest, apply=apply)

    assert incoming.read_text(encoding="utf-8") == imported
    assert target.readlink() == other
    assert other.read_text(encoding="utf-8") == resident
    assert sorted(other.parent.iterdir()) == original_paths


@pytest.mark.parametrize("linked", ["file", "directory"])
def test_migration_rejects_retargeted_destination_links_before_publication(
    tmp_path, monkeypatch, linked
):
    import os

    relative = Path("skills") / "note.md"
    incoming = _profile(tmp_path, ".claude-sdd") / relative
    incoming.parent.mkdir()
    incoming.write_text("incoming\n", encoding="utf-8")
    os.utime(incoming, (3000, 3000))

    previous = tmp_path / "previous" / "note.md"
    replacement = tmp_path / "replacement" / "note.md"
    previous.parent.mkdir()
    replacement.parent.mkdir()
    previous.write_text("existing\n", encoding="utf-8")
    os.utime(previous, (1000, 1000))
    os.link(previous, replacement)

    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / relative
    if linked == "file":
        target.parent.mkdir()
        link, first_location, next_location = target, previous, replacement
    else:
        link, first_location, next_location = target.parent, previous.parent, replacement.parent
    link.symlink_to(first_location, target_is_directory=linked == "directory")
    copyfileobj = migrate.shutil.copyfileobj

    def redirect_while_staging(original, staged):
        copying_incoming = _reads_fixture(original, incoming)
        copyfileobj(original, staged)
        if copying_incoming:
            link.unlink()
            link.symlink_to(next_location, target_is_directory=linked == "directory")

    with monkeypatch.context() as patch:
        patch.setattr(migrate.shutil, "copyfileobj", redirect_while_staging)
        with pytest.raises(OSError) as error:
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert not list(previous.parent.glob(".migration-copy-*"))
    assert "destination changed before migration replacement" in str(error.value)
    assert link.readlink() == next_location
    assert previous.read_text(encoding="utf-8") == "existing\n"
    assert replacement.read_text(encoding="utf-8") == "existing\n"

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert link.readlink() == next_location
    assert target.read_text(encoding="utf-8") == "incoming\n"
    assert previous.read_text(encoding="utf-8") == "existing\n"
    backup = dest / ".migration-backup" / ".claude-sdd" / relative
    assert backup.read_text(encoding="utf-8") == "existing\n"


@pytest.mark.parametrize("existing", [False, True])
def test_migration_rejects_retargeted_backup_directory_before_publication(
    tmp_path, monkeypatch, existing
):
    import hashlib
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    old = b"legacy\n"
    incoming.write_bytes(old)
    os.utime(incoming, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"current\n")
    os.utime(target, (3000, 3000))

    previous = tmp_path / "previous-backups"
    replacement = tmp_path / "replacement-backups"
    previous.mkdir()
    replacement.mkdir()
    first = Path(".claude-sdd") / "identity.json"
    if existing:
        for directory in (previous, replacement):
            (directory / first).parent.mkdir()
            (directory / first).write_bytes(b"earlier backup\n")
        digest = hashlib.sha256(old).hexdigest()
        archive = Path(".versions") / ".claude-sdd" / digest / "identity.json"
    else:
        archive = first
    link = dest / ".migration-backup"
    link.symlink_to(previous, target_is_directory=True)
    copyfileobj = migrate.shutil.copyfileobj

    def redirect_while_staging(original, staged):
        copyfileobj(original, staged)
        link.unlink()
        link.symlink_to(replacement, target_is_directory=True)

    with monkeypatch.context() as patch:
        patch.setattr(migrate.shutil, "copyfileobj", redirect_while_staging)
        with pytest.raises(OSError) as error:
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert not list(previous.rglob(".migration-archive-*"))
    assert not list(replacement.rglob(".migration-archive-*"))
    assert "migration backup directory changed before publication" in str(error.value)
    assert incoming.read_bytes() == old
    assert target.read_bytes() == b"current\n"
    assert not (previous / archive).exists()
    assert not (replacement / archive).exists()

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert link.readlink() == replacement
    assert not (previous / archive).exists()
    assert (replacement / archive).read_bytes() == old
    if existing:
        assert (previous / first).read_bytes() == b"earlier backup\n"
        assert (replacement / first).read_bytes() == b"earlier backup\n"


@pytest.mark.parametrize("linked_prefix", [False, True])
def test_migration_rejects_retargeted_backup_directory_during_recovery(
    tmp_path, monkeypatch, linked_prefix
):
    import hashlib
    import os

    incoming = _profile(tmp_path, ".claude-sdd") / "identity.json"
    legacy_text = b"legacy configuration\n"
    partial = b"legacy"
    incoming.write_bytes(legacy_text)
    os.utime(incoming, (1000, 1000))
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "identity.json"
    target.write_bytes(b"current\n")
    os.utime(target, (3000, 3000))

    previous = tmp_path / "previous-backups"
    replacement = tmp_path / "replacement-backups"
    first = Path(".claude-sdd") / "identity.json"
    digest = hashlib.sha256(legacy_text).hexdigest()
    archive = Path(".versions") / ".claude-sdd" / digest / "identity.json"
    for directory in (previous, replacement):
        (directory / first).parent.mkdir(parents=True)
        (directory / first).write_bytes(b"earlier backup\n")
        (directory / archive).parent.mkdir(parents=True)
    (previous / archive).write_bytes(partial)
    if linked_prefix:
        os.link(previous / archive, replacement / archive)

    link = dest / ".migration-backup"
    link.symlink_to(previous, target_is_directory=True)
    mkdtemp = migrate.tempfile.mkdtemp

    def redirect_while_reserving(**kwargs):
        location = mkdtemp(**kwargs)
        if kwargs.get("prefix") == ".migration-incomplete-":
            link.unlink()
            link.symlink_to(replacement, target_is_directory=True)
        return location

    with monkeypatch.context() as patch:
        patch.setattr(migrate.tempfile, "mkdtemp", redirect_while_reserving)
        with pytest.raises(OSError) as error:
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert not list(previous.rglob(".migration-incomplete-*"))
    assert not list(replacement.rglob(".migration-incomplete-*"))
    assert "migration backup changed during recovery" in str(error.value)
    assert (previous / archive).read_bytes() == partial
    if linked_prefix:
        assert (replacement / archive).read_bytes() == partial
    else:
        assert not (replacement / archive).exists()
    assert incoming.read_bytes() == legacy_text
    assert target.read_bytes() == b"current\n"

    migrate.run(home=tmp_path, dest=dest, apply=True)

    assert link.readlink() == replacement
    assert (previous / archive).read_bytes() == partial
    assert (replacement / archive).read_bytes() == legacy_text
    saved = list((replacement / archive).parent.glob(".migration-incomplete-*/identity.json"))
    assert [path.read_bytes() for path in saved] == ([partial] if linked_prefix else [])


def test_summons_log_union_sorted_deduped(tmp_path, capsys):
    home = tmp_path
    dest = tmp_path / ".buddy"
    dest.mkdir()
    (dest / "summons.log").write_text("2025-12-31 lotus\n2026-01-02 yeti\n")
    a = _profile(home, ".claude")
    (a / "summons.log").write_text("2026-01-02 yeti\n2026-01-01 crane\n")
    b = _profile(home, ".claude-sdd")
    (b / "summons.log").write_text("2026-01-02 yeti\n2026-01-01 crane\n\n2026-01-03 ibex\n")
    log = dest / "summons.log"
    original = log.read_bytes()
    existing_paths = sorted(dest.iterdir())
    command = ["--home", str(home), "--dest", str(dest)]
    assert migrate.main(command) == 0
    assert "history_added=2" in capsys.readouterr().out
    assert log.read_bytes() == original
    assert sorted(dest.iterdir()) == existing_paths

    assert migrate.main([*command, "--apply"]) == 0
    assert "history_added=2" in capsys.readouterr().out
    lines = log.read_text().splitlines()
    assert lines == [
        "2025-12-31 lotus", "2026-01-01 crane", "2026-01-02 yeti", "2026-01-03 ibex",
    ]

    assert migrate.main(command) == 0
    assert "history_added=0" in capsys.readouterr().out


@pytest.mark.parametrize("alias", [False, True])
def test_summon_during_history_merge_survives(tmp_path, monkeypatch, alias):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Event

    from scripts.summon_bootstrap import log_summon

    dest = tmp_path / ".buddy"
    dest.mkdir()
    monkeypatch.setenv("BUDDY_HOME", str(dest))
    log = dest / "summons.log"
    if alias:
        target = tmp_path / "linked-history.log"
        target.touch()
        log.symlink_to(target)
    log.write_text("100\tdebugging-yeti\tsummoned\n")
    legacy = _profile(tmp_path, ".claude") / "summons.log"
    legacy.write_text("200\tplanning-crane\tsummoned\n")

    merging = Event()
    publish = Event()
    appending = Event()
    write = migrate._write_summons_log

    def pause_before_replacing(path, content, **kwargs):
        merging.set()
        assert publish.wait(5)
        write(path, content, **kwargs)

    def summon():
        appending.set()
        log_summon("testing-snow-leopard", None)

    monkeypatch.setattr(migrate, "_write_summons_log", pause_before_replacing)
    with ThreadPoolExecutor(max_workers=2) as pool:
        migration = pool.submit(migrate.run, home=tmp_path, dest=dest, apply=True)
        try:
            assert merging.wait(5)
            append = pool.submit(summon)
            assert appending.wait(5)
            try:
                append.result(timeout=0.25)
            except TimeoutError:
                pass  # The writer waits while migration holds the history lock.
        finally:
            publish.set()
        migration.result(timeout=5)
        append.result(timeout=5)

    assert log.is_symlink() == alias
    lines = log.read_text().splitlines()
    assert "100\tdebugging-yeti\tsummoned" in lines
    assert "200\tplanning-crane\tsummoned" in lines
    assert any(line.endswith("\ttesting-snow-leopard\tsummoned") for line in lines)


def test_history_writer_retries_when_waiting_on_a_replaced_lock(tmp_path, monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    import os
    from queue import Queue

    from scripts.summons_history import append_event

    fcntl = pytest.importorskip("fcntl")
    flock = fcntl.flock
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path))
    log = tmp_path / "summons.log"
    sentinel = tmp_path / ".summons.log.lock"
    events = Queue()

    def append():
        append_event("testing-snow-leopard", "summoned")
        events.put("appended")

    with ThreadPoolExecutor(max_workers=1) as pool:
        with sentinel.open("a+b") as old_lock:
            flock(old_lock, fcntl.LOCK_EX)
            original = os.fstat(old_lock.fileno())

            def observe_wait(lock, flags):
                waiting_on_old = os.path.samestat(os.fstat(lock.fileno()), original)
                events.put("old lock" if waiting_on_old else "current lock")
                return flock(lock, flags)

            monkeypatch.setattr(fcntl, "flock", observe_wait)
            writer = pool.submit(append)
            assert events.get(timeout=5) == "old lock"

            sentinel.rename(tmp_path / "old-history-lock")
            with sentinel.open("a+b") as current_lock:
                flock(current_lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                flock(old_lock, fcntl.LOCK_UN)
                assert events.get(timeout=5) == "current lock"
                assert not log.exists()

        writer.result(timeout=5)
        assert events.get(timeout=5) == "appended"

    assert log.read_text(encoding="utf-8").endswith("\ttesting-snow-leopard\tsummoned\n")


def test_migration_lock_rejects_replaced_lock_while_current_lock_is_held(tmp_path, monkeypatch):
    from contextlib import ExitStack

    fcntl = pytest.importorskip("fcntl")
    flock = fcntl.flock
    sentinel = tmp_path / ".migrate.lock"
    swapped = False

    with ExitStack() as held_locks, monkeypatch.context() as patch:
        def replace_lock_after_acquiring(lock, flags):
            nonlocal swapped
            result = flock(lock, flags)
            if not swapped:
                swapped = True
                sentinel.rename(tmp_path / "old-migration-lock")
                current = held_locks.enter_context(sentinel.open("a+b"))
                flock(current, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return result

        patch.setattr(fcntl, "flock", replace_lock_after_acquiring)
        with migrate.migration_lock(tmp_path) as locked:
            assert not locked

    with migrate.migration_lock(tmp_path) as locked:
        assert locked


def test_history_command_records_the_same_format_as_the_summon_hook(tmp_path, monkeypatch):
    import subprocess
    import sys

    home = tmp_path / ".buddy"
    monkeypatch.setenv("BUDDY_HOME", str(home))
    cli = Path(migrate.__file__).with_name("summons_history.py")
    command = [sys.executable, str(cli)]
    for arguments in [
        ["summoned", "testing-snow-leopard", "--lens", "coverage"],
        ["introspected", "all"],
        ["dismissed", "testing-snow-leopard"],
    ]:
        result = subprocess.run([*command, *arguments], capture_output=True, text=True, timeout=10)
        assert result.returncode == 0, result.stderr

    events = [line.split("\t", 1)[1] for line in (home / "summons.log").read_text().splitlines()]
    assert events == [
        "testing-snow-leopard:coverage\tsummoned",
        "all\tintrospected",
        "testing-snow-leopard\tdismissed",
    ]


def test_summons_log_keeps_previous_history_on_replace_failure(tmp_path, monkeypatch):
    dest = tmp_path / ".buddy"
    dest.mkdir()
    log = dest / "summons.log"
    log.write_text("2025-12-31 lotus\n")
    legacy = _profile(tmp_path, ".claude") / "summons.log"
    legacy.write_text("2026-01-02 yeti\n")

    def fail_replace(source, target):
        raise OSError("replacement failed")

    with monkeypatch.context() as patch:
        patch.setattr(migrate.os, "replace", fail_replace)
        with pytest.raises(OSError, match="replacement failed"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert log.read_text() == "2025-12-31 lotus\n"
    assert legacy.read_text() == "2026-01-02 yeti\n"
    assert not list(dest.glob('.summons-*'))


@pytest.mark.parametrize("change", ["create", "replace", "remove", "retarget"])
def test_summons_merge_keeps_a_destination_changed_while_staging(tmp_path, monkeypatch, change):
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    original_target = tmp_path / "linked-history.log" if change == "retarget" else target
    previous = "100\tdebugging-yeti\tsummoned\n"
    concurrent = "150\ttesting-snow-leopard\tsummoned\n"
    imported = "200\tplanning-crane\tsummoned\n"
    if change != "create":
        original_target.write_text(previous, encoding="utf-8")
    if change == "retarget":
        target.symlink_to(original_target)
    legacy = _profile(tmp_path, ".claude") / "summons.log"
    legacy.write_text(imported, encoding="utf-8")
    staged_edit = tmp_path / "edited-history.log"
    staged_edit.write_text(concurrent, encoding="utf-8")
    mkstemp = migrate.tempfile.mkstemp

    def change_destination(**kwargs):
        result = mkstemp(**kwargs)
        if kwargs["prefix"] == ".summons-":
            if change == "retarget":
                target.unlink()
                target.symlink_to(staged_edit)
            elif change == "remove":
                target.unlink()
            else:
                staged_edit.replace(target)
        return result

    with monkeypatch.context() as patch:
        patch.setattr(migrate.tempfile, "mkstemp", change_destination)
        with pytest.raises(OSError, match="destination changed during summons migration"):
            migrate.run(home=tmp_path, dest=dest, apply=True)

    assert legacy.read_text(encoding="utf-8") == imported
    assert not list(original_target.parent.glob(".summons-*"))
    if change == "remove":
        assert not target.exists()
    else:
        assert target.read_text(encoding="utf-8") == concurrent
    if change == "retarget":
        assert target.readlink() == staged_edit
        assert original_target.read_text(encoding="utf-8") == previous

    migrate.run(home=tmp_path, dest=dest, apply=True)

    expected = imported if change == "remove" else concurrent + imported
    assert target.read_text(encoding="utf-8") == expected


def test_dry_run_writes_nothing(tmp_path):
    home = tmp_path
    dest = tmp_path / ".buddy"
    p = _profile(home, ".claude-sdd")
    (p / "skills" / "x").mkdir(parents=True)
    (p / "skills" / "x" / "SKILL.md").write_text("y\n")
    migrate.run(home=home, dest=dest, apply=False)
    assert not dest.exists()


def test_preview_matches_apply_across_legacy_profiles(tmp_path, capsys):
    import os

    relative = Path("skills/x/SKILL.md")
    dest = tmp_path / ".buddy"
    for profile, content, mtime in [
        (".claude", "first version\n", 1000),
        (".claude-kat", "newer version\n", 2000),
        (".claude-sdd", "newer version\n", 3000),
    ]:
        skill = _profile(tmp_path, profile) / relative
        skill.parent.mkdir(parents=True)
        skill.write_text(content)
        os.utime(skill, (mtime, mtime))

    command = ["--home", str(tmp_path), "--dest", str(dest)]
    assert migrate.main(command) == 0
    preview = capsys.readouterr().out
    assert not dest.exists()

    assert migrate.main([*command, "--apply"]) == 0
    applied = capsys.readouterr().out
    for report in (preview, applied):
        assert "copied=1 skipped=1 conflicts=1 backups=1 replaced=1" in report
    assert (dest / relative).read_text() == "newer version\n"


def test_preview_reuses_an_archive_after_planning_the_first_backup(tmp_path):
    import hashlib
    import os

    relative = Path("identity.json")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    existing = dest / relative
    existing.write_text('{"label": "old"}\n')
    os.utime(existing, (1000, 1000))
    first = _profile(tmp_path, ".claude") / relative
    first.write_text('{"label": "interim"}\n')
    os.utime(first, (2000, 2000))
    second = _profile(tmp_path, ".claude-sdd") / relative
    second.write_text('{"label": "final"}\n')
    os.utime(second, (3000, 3000))

    digest = hashlib.sha256(first.read_bytes()).hexdigest()
    archive = dest / ".migration-backup"
    previous = archive / ".versions" / ".claude" / digest / relative
    previous.parent.mkdir(parents=True)
    previous.write_bytes(first.read_bytes())

    preview = migrate.run(home=tmp_path, dest=dest, apply=False)
    assert existing.read_text() == '{"label": "old"}\n'
    assert sorted(archive.rglob("identity.json")) == [previous]
    applied = migrate.run(home=tmp_path, dest=dest, apply=True)

    for stats in (applied, preview):
        assert stats["conflicts"] == 2
        assert stats["backups"] == 1
    assert (archive / ".claude" / relative).read_text() == '{"label": "old"}\n'
    assert existing.read_text() == '{"label": "final"}\n'


@pytest.mark.parametrize("apply", [False, True])
def test_migration_rejects_file_directory_conflict_between_profiles(tmp_path, apply):
    as_file = _profile(tmp_path, ".claude") / "skills" / "shared"
    as_file.parent.mkdir(parents=True)
    as_file.write_text("first skill\n")
    as_directory = _profile(tmp_path, ".claude-sdd") / "skills" / "shared"
    as_directory.mkdir(parents=True)
    nested = as_directory / "SKILL.md"
    nested.write_text("nested skill\n")
    dest = tmp_path / ".buddy"

    with pytest.raises(ValueError, match="migration path conflict:") as error:
        migrate.run(home=tmp_path, dest=dest, apply=apply)

    assert not dest.exists()
    assert "skills/shared" in str(error.value).replace("\\", "/")
    assert as_file.read_text() == "first skill\n"
    assert nested.read_text() == "nested skill\n"


@pytest.mark.parametrize("apply", [False, True])
@pytest.mark.parametrize("blocked_output", ["skills/shared", "skills/shared/SKILL.md", "summons.log"])
def test_migration_rejects_conflicting_destination_before_copying(tmp_path, apply, blocked_output):
    first = _profile(tmp_path, ".claude") / "identity.json"
    first.write_text('{"label": "unrelated"}\n')
    profile = _profile(tmp_path, ".claude-sdd")
    nested = profile / "skills" / "shared" / "SKILL.md"
    nested.parent.mkdir(parents=True)
    nested.write_text("nested skill\n")
    (profile / "summons.log").write_text("2026-01-02 yeti\n")

    dest = tmp_path / ".buddy"
    obstruction = dest / blocked_output
    if blocked_output == "skills/shared":
        obstruction.parent.mkdir(parents=True)
        obstruction.write_text("keep this file\n")
    else:
        obstruction.mkdir(parents=True)
    existing_paths = sorted(dest.rglob("*"))

    with pytest.raises(ValueError, match="migration path conflict:") as error:
        migrate.run(home=tmp_path, dest=dest, apply=apply)

    assert sorted(dest.rglob("*")) == existing_paths
    assert blocked_output in str(error.value).replace("\\", "/")
    assert not (dest / "identity.json").exists()


@pytest.mark.parametrize("apply", [False, True])
@pytest.mark.parametrize(
    ("filename", "content"),
    [
        pytest.param("identity.json", '{"label": "legacy"}\n', id="configuration"),
        pytest.param("summons.log", "200\tplanning-crane\tsummoned\n", id="history"),
    ],
)
def test_migration_rejects_fifo_created_after_destination_validation(
    tmp_path, apply, filename, content
):
    import os
    import stat
    import subprocess
    import sys

    if not hasattr(os, "mkfifo"):
        pytest.skip("This platform does not support POSIX named pipes")
    source = _profile(tmp_path, ".claude") / filename
    source.write_text(content, encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / filename
    interpose = """
import os
import sys
from scripts import migrate_global

validate = migrate_global._validate_output_layout

def create_fifo_after_validation(destination, paths):
    validate(destination, paths)
    os.mkfifo(destination / sys.argv[1])

migrate_global._validate_output_layout = create_fifo_after_validation
sys.exit(migrate_global.main(sys.argv[2:]))
"""
    command = [sys.executable, "-c", interpose, filename, "--home", str(tmp_path), "--dest", str(dest)]
    if apply:
        command.append("--apply")
    result = subprocess.run(
        command,
        cwd=Path(migrate.__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=3,
    )

    assert result.returncode == 1, result.stderr
    assert "migration path conflict: expected a file at" in result.stderr
    assert str(target) in result.stderr
    assert stat.S_ISFIFO(target.lstat().st_mode)
    assert source.read_text(encoding="utf-8") == content


@pytest.mark.parametrize("stage", ["legacy_preview", "shared_merge", "shared_cleanup"])
def test_summons_migration_rejects_a_fifo_inserted_just_before_reading(tmp_path, stage):
    import os
    import stat
    import subprocess
    import sys

    if not hasattr(os, "mkfifo"):
        pytest.skip("This platform does not support POSIX named pipes")
    legacy = _profile(tmp_path, ".claude") / "summons.log"
    legacy_text = "200\tplanning-crane\tsummoned\n"
    legacy.write_text(legacy_text, encoding="utf-8")
    dest = tmp_path / ".buddy"
    dest.mkdir()
    target = dest / "summons.log"
    resident = "100\tdebugging-yeti\tsummoned\n"
    target.write_text(resident, encoding="utf-8")
    interpose = """
import os
from pathlib import Path
import sys
from scripts import hook_helpers, migrate_global

stage, home, dest = sys.argv[1:]
home, dest = Path(home), Path(dest)
legacy = home / ".claude" / "buddy" / "summons.log"
target = dest / "summons.log"
swap_path = legacy if stage == "legacy_preview" else target
ready = stage != "shared_cleanup"
swapped = False

def swap_before_read(path):
    global swapped
    if ready and not swapped and path == swap_path:
        path.replace(path.with_suffix(".before-fifo"))
        os.mkfifo(path)
        swapped = True

if stage == "legacy_preview":
    is_file = Path.is_file

    def replace_checked_source(path):
        result = is_file(path)
        if result:
            swap_before_read(path)
        return result

    Path.is_file = replace_checked_source
else:
    stat_if_present = migrate_global._stat_if_present

    def replace_checked_destination(path):
        result = stat_if_present(path)
        if result is not None:
            swap_before_read(path)
        return result

    migrate_global._stat_if_present = replace_checked_destination

if stage == "shared_cleanup":
    os.environ["BUDDY_HOOK_PROFILE_DIR"] = str(home / "active-profile")
    os.environ.pop("BUDDY_NO_AUTO_MIGRATE", None)
    run = migrate_global.run

    def start_cleanup(**kwargs):
        global ready
        stats = run(**kwargs)
        ready = True
        return stats

    migrate_global.run = start_cleanup
    message = hook_helpers.auto_migrate_if_needed(home=home, dest=dest)
    print(message, file=sys.stderr)
    sys.exit(1 if message and "auto-migration failed" in message else 0)

args = ["--home", str(home), "--dest", str(dest)]
if stage == "shared_merge":
    args.append("--apply")
sys.exit(migrate_global.main(args))
"""
    result = subprocess.run(
        [sys.executable, "-c", interpose, stage, str(tmp_path), str(dest)],
        cwd=Path(migrate.__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=3,
    )

    assert result.returncode == 1, result.stderr
    assert "migration path conflict: expected a file at" in result.stderr
    replaced = legacy if stage == "legacy_preview" else target
    assert str(replaced) in result.stderr
    assert stat.S_ISFIFO(replaced.lstat().st_mode)
    kept_legacy = replaced.with_suffix(".before-fifo") if replaced == legacy else legacy
    assert kept_legacy.read_text(encoding="utf-8") == legacy_text


def test_cli_apply_respects_session_start_lock(tmp_path):
    import subprocess
    import sys

    fcntl = pytest.importorskip("fcntl")
    source = _profile(tmp_path, ".claude-sdd") / "identity.json"
    source.write_text('{"label": "legacy"}\n')
    dest = tmp_path / ".buddy"
    dest.mkdir()
    cli = Path(migrate.__file__).with_name("migrate-global-to-home.py")
    command = [sys.executable, str(cli), "--home", str(tmp_path), "--dest", str(dest)]

    with (dest / ".migrate.lock").open("a+b") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        preview = subprocess.run(command, capture_output=True, text=True, timeout=10)
        assert preview.returncode == 0
        assert "[DRY-RUN " in preview.stdout
        assert not (dest / "identity.json").exists()

        blocked = subprocess.run([*command, "--apply"], capture_output=True, text=True, timeout=10)
        assert blocked.returncode == 1
        assert "migration is already running" in blocked.stderr
        assert not (dest / "identity.json").exists()

    applied = subprocess.run([*command, "--apply"], capture_output=True, text=True, timeout=10)
    assert applied.returncode == 0, applied.stderr
    assert (dest / "identity.json").read_text() == source.read_text()


def test_cli_apply_rejects_overlap_before_creating_the_lock(tmp_path, capsys):
    source_dir = _profile(tmp_path, ".claude-sdd")
    source = source_dir / "identity.json"
    source.write_text('{"label": "legacy"}\n')
    dest = source_dir / "shared"

    assert migrate.main(["--apply", "--home", str(tmp_path), "--dest", str(dest)]) == 1
    assert "overlap" in capsys.readouterr().err
    assert source.read_text() == '{"label": "legacy"}\n'
    assert not dest.exists()


def test_idempotent_rerun_is_noop(tmp_path):
    home = tmp_path
    dest = tmp_path / ".buddy"
    p = _profile(home, ".claude-sdd")
    (p / "skills" / "x").mkdir(parents=True)
    (p / "skills" / "x" / "SKILL.md").write_text("y\n")
    first = migrate.run(home=home, dest=dest, apply=True)
    second = migrate.run(home=home, dest=dest, apply=True)
    assert second["copied"] == 0
    assert second["conflicts"] == 0


def test_three_way_divergence_archives_losers_by_origin(tmp_path):
    import os
    home = tmp_path
    dest = tmp_path / ".buddy"
    contents = {".claude": ("A\n", 1000), ".claude-sdd": ("B\n", 2000), ".claude-kat": ("C\n", 3000)}
    for prof, (text, mt) in contents.items():
        p = _profile(home, prof)
        (p / "skills" / "x").mkdir(parents=True)
        f = p / "skills" / "x" / "SKILL.md"
        f.write_text(text)
        os.utime(f, (mt, mt))
    migrate.run(home=home, dest=dest, apply=True)
    # Newest (C, from .claude-kat) wins.
    assert (dest / "skills" / "x" / "SKILL.md").read_text() == "C\n"
    # Losers archived under their ORIGIN profile dirs.
    assert (dest / ".migration-backup" / ".claude" / "skills" / "x" / "SKILL.md").read_text() == "A\n"
    assert (dest / ".migration-backup" / ".claude-sdd" / "skills" / "x" / "SKILL.md").read_text() == "B\n"
