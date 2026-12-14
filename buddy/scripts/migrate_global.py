"""One-time, idempotent migration of per-profile global buddy state into a
single profile-agnostic home (default ~/.buddy).

Config trees (skills/, memory/, plus identity.json): copy-if-absent,
skip-if-identical, newest-mtime-wins-if-divergent (loser archived under
<dest>/.migration-backup/<profile>/<relpath>). Additional distinct versions
use .migration-backup/.versions/<profile>/<sha256>/<relpath>.
summons.log is the sorted, deduped union of the destination history and every
legacy profile's history.

Source profiles are left in place; delete them by hand once verified.
Dry-run by default; pass --apply to write.

memory/INDEX.md is migrated with the same newest-mtime-wins rule as other
files (not union-rebuilt); it is regenerated from the per-specialist entries
by scripts.memory.regen_index on the next consolidate, so a stale merged
index self-heals.
"""
from __future__ import annotations

import argparse
import errno
import hashlib
import os
import shutil
import stat
import sys
import tempfile
from collections.abc import Iterator
from contextlib import AbstractContextManager, contextmanager, nullcontext
from pathlib import Path
from typing import IO

try:
    import fcntl
except ImportError:  # Windows has no fcntl.
    fcntl = None

# Per-file config trees migrated with newest-wins semantics.
CONFIG_TREES = ("skills", "memory")
# Single config files at the buddy/ root migrated with newest-wins semantics.
CONFIG_FILES = ("identity.json",)


@contextmanager
def _advisory_lock(path: Path, *, wait: bool) -> Iterator[bool]:
    path.parent.mkdir(parents=True, exist_ok=True)
    while True:
        with path.open("a+b") as lock:
            lock.seek(0)
            try:
                if fcntl is not None:
                    flags = fcntl.LOCK_EX if wait else fcntl.LOCK_EX | fcntl.LOCK_NB
                    fcntl.flock(lock, flags)
                else:
                    import msvcrt

                    mode = msvcrt.LK_LOCK if wait else msvcrt.LK_NBLCK
                    msvcrt.locking(lock.fileno(), mode, 1)
            except OSError as error:
                if wait or error.errno not in (errno.EACCES, errno.EAGAIN):
                    raise
                yield False
                return

            # Another process can replace the lock file while this descriptor waits.
            try:
                current = path.stat()
            except FileNotFoundError:
                continue
            if not os.path.samestat(os.fstat(lock.fileno()), current):
                continue
            yield True
            return


def migration_lock(dest: Path) -> AbstractContextManager[bool]:
    """Take the non-blocking lock shared by migration writers."""
    return _advisory_lock(dest / ".migrate.lock", wait=False)


def summons_lock(log: Path) -> AbstractContextManager[bool]:
    """Serialize appends and migration's read/merge/replace sequence."""
    return _advisory_lock(log.with_name(f".{log.name}.lock"), wait=True)


def legacy_buddy_dirs(home: Path, dest: Path) -> list[Path]:
    """Find legacy Buddy directories that can be merged into the destination."""
    destination = dest.resolve()
    profiles = [home / ".claude", *sorted(home.glob(".claude-*"))]
    sources: list[Path] = []
    for profile in profiles:
        buddy = profile / "buddy"
        if not buddy.is_dir():
            continue
        source = buddy.resolve()
        if source == destination:
            continue
        if source.is_relative_to(destination) or destination.is_relative_to(source):
            raise ValueError(f"migration source and destination overlap: {source} and {destination}")
        sources.append(buddy)
    return sources


def _iter_files(root: Path):
    for p in sorted(root.rglob("*")):
        if p.is_file():
            yield p


def _file_state(info: os.stat_result) -> tuple[int, ...]:
    # Path stat and descriptor fstat can report different ctimes on Windows.
    return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)


def _file_stamp(info: os.stat_result) -> tuple[int, ...]:
    return (*_file_state(info), info.st_ctime_ns)


def _stat_if_present(path: Path) -> os.stat_result | None:
    try:
        return path.stat()
    except FileNotFoundError:
        # A newly created dangling link still occupies the destination.
        try:
            return path.lstat()
        except FileNotFoundError:
            return None


def _destination_matches(path: Path, expected: os.stat_result | None) -> bool:
    current = _stat_if_present(path)
    if current is None or expected is None:
        return current is None and expected is None
    return _file_stamp(current) == _file_stamp(expected)


def _check_copy_source(path: Path, before: tuple[int, ...]) -> None:
    if _file_stamp(path.stat()) != before:
        raise OSError(f"{path} changed during migration copy")


def _source_file_stamp(source: Path, path: Path) -> tuple[int, ...] | None:
    try:
        # Preserve links rather than unlinking a path through a linked directory.
        for parent in path.parents:
            if parent.is_symlink():
                return None
            if parent == source:
                break
        info = path.lstat()
    except OSError:
        return None

    if not stat.S_ISREG(info.st_mode):
        return None
    return _file_stamp(info)


@contextmanager
def _open_regular_file(
    path: Path, mode: str, *, encoding: str | None = None
) -> Iterator[tuple[IO, os.stat_result]]:
    # A path can become a named pipe after layout validation.
    flags = os.O_RDONLY | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
    with os.fdopen(os.open(path, flags), mode, encoding=encoding) as file:
        info = os.fstat(file.fileno())
        if not stat.S_ISREG(info.st_mode):
            raise ValueError(f"migration path conflict: expected a file at {path}")
        yield file, info


def _read_summons_log(path: Path, *, encoding: str | None = None) -> str:
    with _open_regular_file(path, "r", encoding=encoding) as (log, _):
        return log.read()


def _summons_entries(text: str) -> set[str]:
    return {line for line in text.splitlines() if line.strip()}


def _unlink_migrated_file(
    source: Path, path: Path, stamp: tuple[int, ...], destination: Path | None, legacy_roots: list[Path]
) -> bool:
    if _source_file_stamp(source, path) != stamp:
        return False
    if destination is not None:
        retained = destination.resolve()
        if retained == path.resolve() or _inside_legacy_data(retained, legacy_roots):
            return False
    path.unlink(missing_ok=True)
    return True


def _cleanup_migrated_history(
    source: Path, path: Path, stamp: tuple[int, ...], destination: Path, legacy_roots: list[Path]
) -> bool:
    try:
        log = destination.resolve()
        if _inside_legacy_data(log, legacy_roots):
            return False
        imported = _summons_entries(_read_summons_log(path))
        if not imported:
            return _unlink_migrated_file(source, path, stamp, destination, legacy_roots)
        with summons_lock(log):
            before = _stat_if_present(log)
            if before is None or not stat.S_ISREG(before.st_mode):
                return False
            retained = _summons_entries(_read_summons_log(log, encoding="utf-8"))
            if not imported <= retained:
                return False
            latest = _stat_if_present(destination)
            if latest is None or _file_stamp(latest) != _file_stamp(before):
                return False
            return _unlink_migrated_file(source, path, stamp, destination, legacy_roots)
    except (FileNotFoundError, IsADirectoryError, NotADirectoryError):
        return False


def cleanup_migrated_source(
    source: Path,
    files: dict[Path, tuple[int, ...]],
    *,
    retained_files: dict[Path, Path],
    legacy_roots: list[Path],
) -> bool:
    """Remove unchanged legacy files whose retained copies still match."""
    if source.is_symlink():
        return False

    cleaned = False
    for path, stamp in files.items():
        if _source_file_stamp(source, path) != stamp:
            continue
        destination = retained_files.get(path)
        if destination is not None:
            if path == source / "summons.log":
                if _cleanup_migrated_history(source, path, stamp, destination, legacy_roots):
                    cleaned = True
                continue
            try:
                current = _stat_if_present(destination)
                if current is None or not stat.S_ISREG(current.st_mode):
                    continue
                if not _same_file_contents(path, destination):
                    continue
            except (FileNotFoundError, IsADirectoryError, NotADirectoryError):
                continue
        if _unlink_migrated_file(source, path, stamp, destination, legacy_roots):
            cleaned = True

    for tree in CONFIG_TREES:
        root = source / tree
        if not root.is_dir() or root.is_symlink():
            continue
        directories = sorted(
            (path for path in root.rglob("*") if path.is_dir() and not path.is_symlink()),
            key=lambda path: len(path.parts),
            reverse=True,
        )
        for directory in [*directories, root]:
            try:
                directory.rmdir()
            except OSError:
                continue
            cleaned = True

    if cleaned:
        try:
            source.rmdir()
        except OSError:
            pass
    return cleaned


def _same_file_contents(left: Path, right: Path) -> bool:
    """Compare the current bytes without a metadata-keyed cache."""
    with (
        _open_regular_file(left, "rb") as (first, first_info),
        _open_regular_file(right, "rb") as (second, second_info),
    ):
        if first_info.st_size != second_info.st_size:
            return False
        while True:
            chunk = first.read(64 * 1024)
            if chunk != second.read(64 * 1024):
                return False
            if not chunk:
                break

        # A reader can finish reading the old inode after its path was replaced.
        for path, file, before in ((left, first, first_info), (right, second, second_info)):
            current = _stat_if_present(path)
            if (
                current is None
                or _file_state(current) != _file_state(before)
                or _file_stamp(os.fstat(file.fileno())) != _file_stamp(before)
            ):
                raise OSError(f"{path} changed during migration comparison")
        return True


def _legacy_config_files(source: Path) -> list[Path]:
    members: list[Path] = []
    for tree in CONFIG_TREES:
        root = source / tree
        if root.is_dir():
            members.extend(_iter_files(root))
    for name in CONFIG_FILES:
        file = source / name
        if file.is_file():
            members.append(file)
    return members


def _validate_output_layout(dest: Path, relative_files: set[Path]) -> None:
    for relative in sorted(relative_files):
        target = dest / relative
        if (target.exists() or target.is_symlink()) and not target.is_file():
            raise ValueError(f"migration path conflict: expected a file at {target}")
        for relative_parent in relative.parents:
            parent = dest / relative_parent
            if relative_parent in relative_files or (
                (parent.exists() or parent.is_symlink()) and not parent.is_dir()
            ):
                raise ValueError(f"migration path conflict: expected a directory at {parent}")


def run(*, home: Path, dest: Path, apply: bool) -> dict:
    home = Path(home)
    dest = Path(dest)
    sources = legacy_buddy_dirs(home, dest)
    legacy_roots = [source.resolve() for source in sources]
    stats = {
        "copied": 0,
        "replaced": 0,
        "skipped": 0,
        "conflicts": 0,
        "backups": 0,
        "history_added": 0,
        "sources": [str(s) for s in sources],
    }
    processed_files: dict[Path, dict[Path, tuple[int, ...]]] = {src: {} for src in sources}
    retained_files: dict[Path, Path] = {}
    pending_by_destination: dict[Path, list[Path]] = {}
    members_by_source = {src: _legacy_config_files(src) for src in sources}
    summons_lines: set[str] = set()
    history_stamps: dict[Path, tuple[int, ...]] = {}
    history_path = dest / "summons.log"
    dest_origin: dict[Path, str] = {}  # rel → profile that last wrote to dest
    # In a dry run, remember which source supplies each planned destination file.
    preview: dict[Path, Path] | None = None if apply else {}

    # Collect history and validate the shape of the complete set of output paths.
    for src in sources:
        slog = src / "summons.log"
        if slog.is_file():
            stamp = _source_file_stamp(src, slog) if apply else None
            imported = _summons_entries(_read_summons_log(slog))
            summons_lines.update(imported)
            if stamp is not None:
                history_stamps[slog] = stamp

    relative_files = {
        file.relative_to(src) for src, members in members_by_source.items() for file in members
    }
    if summons_lines:
        relative_files.add(Path("summons.log"))
    _validate_output_layout(dest, relative_files)

    for src, members in members_by_source.items():
        profile = src.parent.name
        files = processed_files[src]
        for srcf in members:
            stamp = _source_file_stamp(src, srcf) if apply else None
            if stamp is not None:
                files[srcf] = stamp
            rel = srcf.relative_to(src)
            destf = dest / rel
            current = destf if preview is None else preview.get(destf, destf)
            current_info = _stat_if_present(current)
            retained_at = destf
            if current_info is None:
                _copy(
                    srcf,
                    destf,
                    target=_copy_destination(destf, legacy_roots),
                    source_info=srcf.stat(),
                    expected_target=None,
                    preview=preview,
                    source_descriptor=_descriptor_stamp(srcf) if apply else None,
                )
                dest_origin[rel] = profile
                stats["copied"] += 1
            elif _same_file_contents(srcf, current):
                stats["skipped"] += 1
            else:
                # Divergent: newest mtime wins; archive the loser under its origin.
                source_info = srcf.stat()
                source_wins = source_info.st_mtime_ns > current_info.st_mtime_ns
                target = _copy_destination(destf, legacy_roots) if source_wins else None
                source_descriptor = target_descriptor = None
                if target is not None and apply:
                    source_descriptor = _descriptor_stamp(srcf)
                    target_descriptor = _descriptor_stamp(current)
                loser = current if source_wins else srcf
                loser_info = current_info if source_wins else source_info
                backup_profile = dest_origin.get(rel, profile) if source_wins else profile
                archived_at, backup_created = _archive_conflict(
                    loser,
                    dest / ".migration-backup",
                    backup_profile,
                    rel,
                    preview,
                    legacy_roots=legacy_roots,
                    source_info=loser_info,
                )
                if backup_created:
                    stats["backups"] += 1
                if target is not None:
                    _copy(
                        srcf,
                        destf,
                        target=target,
                        source_info=source_info,
                        expected_target=current_info,
                        preview=preview,
                        source_descriptor=source_descriptor,
                        target_descriptor=target_descriptor,
                    )
                    stats["replaced"] += 1
                    dest_origin[rel] = profile
                    for earlier_source in pending_by_destination.pop(destf, []):
                        retained_files[earlier_source] = archived_at
                elif apply:
                    retained_at = archived_at
                    retained_info = _stat_if_present(current)
                    if retained_info is None or _file_stamp(retained_info) != _file_stamp(current_info):
                        raise OSError(f"{current}: destination changed during migration backup")
                stats["conflicts"] += 1
            if stamp is not None:
                retained_files[srcf] = retained_at
                if retained_at == destf:
                    pending_by_destination.setdefault(destf, []).append(srcf)

    # Only an independent shared log can receive history and make legacy logs safe to clean up.
    if summons_lines or history_stamps:
        log = history_path.resolve()
        in_legacy = _inside_legacy_data(log, legacy_roots)
        if summons_lines:
            with (summons_lock(log) if apply and not in_legacy else nullcontext()):
                expected = _stat_if_present(history_path)
                if expected is not None and not stat.S_ISREG(expected.st_mode):
                    raise ValueError(f"migration path conflict: expected a file at {history_path}")
                previous = _read_summons_log(log, encoding="utf-8") if expected is not None else ""
                existing = _summons_entries(previous)
                stats["history_added"] = len(summons_lines - existing)
                merged = "\n".join(sorted(summons_lines | existing)) + "\n"
                if merged != previous:
                    _validate_output_location(history_path, log, legacy_roots)
                    if apply:
                        _write_summons_log(
                            log, merged, destination=history_path, expected_target=expected
                        )
        if not in_legacy:
            for slog, stamp in history_stamps.items():
                processed_files[slog.parent][slog] = stamp
                retained_files[slog] = history_path

    stats["legacy_roots"] = legacy_roots
    stats["processed_files"] = processed_files
    stats["retained_files"] = retained_files
    return stats


def _write_summons_log(
    path: Path, text: str, *, destination: Path, expected_target: os.stat_result | None
) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, filename = tempfile.mkstemp(prefix=".summons-", dir=path.parent)
    temporary = Path(filename)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(text)
        if expected_target is not None and stat.S_ISREG(expected_target.st_mode):
            temporary.chmod(stat.S_IMODE(expected_target.st_mode))
        if destination.resolve() != path or not _destination_matches(destination, expected_target):
            raise OSError(f"{destination}: destination changed during summons migration")
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def _archive_digest(path: Path) -> str:
    with _open_regular_file(path, "rb") as (file, _):
        return hashlib.file_digest(file, "sha256").hexdigest()


def _descriptor_stamp(path: Path) -> tuple[int, ...]:
    with _open_regular_file(path, "rb") as (_, info):
        return _file_stamp(info)


def _copy_verified_bytes(
    source: Path,
    staged: IO[bytes],
    source_info: os.stat_result,
    *,
    descriptor_stamp: tuple[int, ...] | None = None,
) -> None:
    with _open_regular_file(source, "rb") as (original, opened):
        if _file_state(opened) != _file_state(source_info) or (
            descriptor_stamp is not None and _file_stamp(opened) != descriptor_stamp
        ):
            raise OSError(f"{source} changed during migration copy")
        shutil.copyfileobj(original, staged)
        if _file_stamp(os.fstat(original.fileno())) != _file_stamp(opened):
            raise OSError(f"{source} changed during migration copy")


def _create_archive(
    source: Path,
    target: Path,
    preview: dict[Path, Path] | None,
    *,
    legacy_roots: list[Path],
    source_info: os.stat_result,
    expected_digest: str | None = None,
) -> bool:
    """Publish a complete archive under the migration lock if its slot is free."""
    if target.is_symlink() or target.exists():
        return False
    if preview is not None and target in preview:
        return False

    archive = target.parent.resolve() / target.name
    _validate_output_location(target, archive, legacy_roots)
    if preview is not None:
        preview[target] = source
        return True

    archive.parent.mkdir(parents=True, exist_ok=True)
    fd, filename = tempfile.mkstemp(prefix=".migration-archive-", dir=archive.parent)
    temporary = Path(filename)
    expected_stamp = _file_stamp(source_info)
    try:
        with os.fdopen(fd, "wb") as archived:
            _check_copy_source(source, expected_stamp)
            _copy_verified_bytes(source, archived, source_info)
        shutil.copystat(source, temporary)
        _check_copy_source(source, expected_stamp)
        if expected_digest is not None and _archive_digest(temporary) != expected_digest:
            raise OSError(f"file changed while writing its migration backup: {source}")
        if target.parent.resolve() != archive.parent:
            raise OSError(f"{target}: migration backup directory changed before publication")
        if archive.is_symlink() or archive.exists():
            return False
        os.replace(temporary, archive)
    finally:
        temporary.unlink(missing_ok=True)
    return True


def _is_archive_prefix(archive: Path, source: Path) -> bool:
    with (
        _open_regular_file(archive, "rb") as (partial, _),
        _open_regular_file(source, "rb") as (original, _),
    ):
        while chunk := partial.read(64 * 1024):
            if original.read(len(chunk)) != chunk:
                return False
    return True


def _archive_conflict(
    source: Path,
    root: Path,
    profile: str,
    relative: Path,
    preview: dict[Path, Path] | None,
    *,
    legacy_roots: list[Path],
    source_info: os.stat_result,
) -> tuple[Path, bool]:
    expected_stamp = _file_stamp(source_info)
    first = root / profile / relative
    if _create_archive(source, first, preview, legacy_roots=legacy_roots, source_info=source_info):
        return first, True

    digest = _archive_digest(source)
    if preview is None:
        _check_copy_source(source, expected_stamp)
    first_data = first if preview is None else preview.get(first, first)
    if first_data.is_file() and not first.is_symlink() and _archive_digest(first_data) == digest:
        return first, False

    version = root / ".versions" / profile / digest / relative
    if _create_archive(
        source, version, preview, legacy_roots=legacy_roots,
        source_info=source_info, expected_digest=digest
    ):
        return version, True
    version_data = version if preview is None else preview.get(version, version)
    message = f"migration backup slot contains unexpected data: {version}"
    version_info = _stat_if_present(version_data)
    if version.is_symlink() or version_info is None or not stat.S_ISREG(version_info.st_mode):
        raise FileExistsError(message)
    if _archive_digest(version_data) == digest:
        return version, False
    if (
        version_data != version
        or version_info.st_size >= source.stat().st_size
        or not _is_archive_prefix(version, source)
    ):
        raise FileExistsError(message)
    physical_version = version.parent.resolve(strict=True) / version.name
    _validate_output_location(version, physical_version, legacy_roots)
    if preview is not None:
        preview[version] = source
        return version, True

    _check_copy_source(source, expected_stamp)
    saved = Path(tempfile.mkdtemp(prefix=".migration-incomplete-", dir=physical_version.parent))
    try:
        if (
            version.parent.resolve() != physical_version.parent
            or _file_stamp(physical_version.lstat()) != _file_stamp(version_info)
        ):
            raise OSError(f"{version}: migration backup changed during recovery")
        physical_version.replace(saved / version.name)
    except OSError:
        saved.rmdir()
        raise
    if _create_archive(
        source, version, preview, legacy_roots=legacy_roots,
        source_info=source_info, expected_digest=digest
    ):
        return version, True
    raise FileExistsError(message)


def _inside_legacy_data(path: Path, legacy_roots: list[Path]) -> bool:
    return any(path.is_relative_to(root) for root in legacy_roots)


def _validate_output_location(path: Path, target: Path, legacy_roots: list[Path]) -> None:
    if _inside_legacy_data(target, legacy_roots):
        raise ValueError(f"{path}: migration destination resolves inside legacy data: {target}")


def _copy_destination(path: Path, legacy_roots: list[Path]) -> Path:
    target = path.resolve(strict=path.is_symlink())
    _validate_output_location(path, target, legacy_roots)
    return target


def _copy(
    src: Path,
    dst: Path,
    *,
    target: Path,
    source_info: os.stat_result,
    expected_target: os.stat_result | None,
    preview: dict[Path, Path] | None,
    source_descriptor: tuple[int, ...] | None = None,
    target_descriptor: tuple[int, ...] | None = None,
) -> None:
    if preview is not None:
        preview[dst] = src
        return

    before = _file_stamp(source_info)
    _check_copy_source(src, before)
    if dst.resolve() != target:
        raise OSError(f"{dst}: destination changed before migration replacement")
    target.parent.mkdir(parents=True, exist_ok=True)
    fd, filename = tempfile.mkstemp(prefix=".migration-copy-", dir=target.parent)
    temporary = Path(filename)
    try:
        with os.fdopen(fd, "wb") as staged:
            _copy_verified_bytes(src, staged, source_info, descriptor_stamp=source_descriptor)
        shutil.copystat(src, temporary)
        _check_copy_source(src, before)
        # Pathname ctime can stay stable on Windows; the descriptor stamp cannot.
        if source_descriptor is not None and _descriptor_stamp(src) != source_descriptor:
            raise OSError(f"{src} changed during migration copy")
        if (
            dst.resolve() != target
            or not _destination_matches(dst, expected_target)
            or (target_descriptor is not None and _descriptor_stamp(dst) != target_descriptor)
        ):
            raise OSError(f"{dst}: destination changed before migration replacement")
        os.replace(temporary, target)
    finally:
        temporary.unlink(missing_ok=True)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Merge per-profile global buddy state into ~/.buddy")
    ap.add_argument("--apply", action="store_true", help="write changes (default: dry-run)")
    ap.add_argument("--home", default=str(Path.home()), help="HOME containing the .claude* profiles")
    ap.add_argument("--dest", default=None, help="destination (default: $BUDDY_HOME or <home>/.buddy)")
    args = ap.parse_args(argv)

    home = Path(args.home)
    if args.dest:
        dest = Path(args.dest)
    else:
        dest = Path(os.environ["BUDDY_HOME"]).expanduser() if os.environ.get("BUDDY_HOME") else home / ".buddy"

    try:
        if args.apply:
            # Reject overlapping paths before the lock can create the destination.
            legacy_buddy_dirs(home, dest)
            with migration_lock(dest) as locked:
                if not locked:
                    print(
                        f"Buddy migration is already running for {dest}. Try again when it finishes.",
                        file=sys.stderr,
                    )
                    return 1
                stats = run(home=home, dest=dest, apply=True)
        else:
            stats = run(home=home, dest=dest, apply=False)
    except (OSError, ValueError) as error:
        print(f"Buddy migration failed: {error}", file=sys.stderr)
        return 1
    mode = "APPLIED" if args.apply else "DRY-RUN (no changes written; pass --apply)"
    print(f"[{mode}] dest={dest}")
    print(f"  sources: {', '.join(stats['sources']) or '(none)'}")
    print(f"  copied={stats['copied']} skipped={stats['skipped']} "
          f"conflicts={stats['conflicts']} backups={stats['backups']} "
          f"replaced={stats['replaced']} history_added={stats['history_added']}")
    return 0
