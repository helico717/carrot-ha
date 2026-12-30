"""Folder explorer for the parking recording save location.

Lists the HA storage roots and the network shares HA has mounted, reads folders and
creates new ones. Nothing here deletes, renames or mounts anything. Every path is kept
inside /media or /share, without traversal, hidden folders or symbolic links.
"""
from __future__ import annotations

import os
from pathlib import Path, PurePosixPath
import re
import shutil

LOCAL_ROOTS = (("미디어", "/media"), ("공유 폴더", "/share"))
NETWORK_FS = {"nfs", "nfs4", "cifs", "smb3", "smbfs"}
MOUNTS_FILE = "/proc/mounts"
MAX_DIRS = 500
FOLDER_NAME_RE = re.compile(r'^[^/\\:*?"<>|.\x00-\x1f][^/\\:*?"<>|\x00-\x1f]{0,63}$')


def _unescape(value: str) -> str:
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m.group(1), 8)), value)


def network_mounts(mounts_file: str = MOUNTS_FILE) -> list[dict]:
    """Network shares mounted under /media or /share, one entry per mount point."""
    seen: dict[str, dict] = {}
    try:
        lines = Path(mounts_file).read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    for line in lines:
        parts = line.split()
        if len(parts) < 3 or parts[2] not in NETWORK_FS:
            continue
        device, point = _unescape(parts[0]), _unescape(parts[1])
        pp = PurePosixPath(point)
        if not any(pp.is_relative_to(r) and pp != PurePosixPath(r) for _, r in LOCAL_ROOTS):
            continue
        if device.startswith("//"):
            server, _, share = device[2:].partition("/")
            share = "/" + share if share else ""
        else:
            server, _, share = device.partition(":")
        seen[point] = {"name": pp.name, "path": point, "server": server, "share": share}
    return list(seen.values())


def _free(path: str):
    try:
        return shutil.disk_usage(path).free
    except OSError:
        return None


def roots(target: str, mounts_file: str = MOUNTS_FILE) -> list[dict]:
    if target == "nas":
        result = network_mounts(mounts_file)
    elif target == "local":
        result = [{"name": n, "path": p} for n, p in LOCAL_ROOTS if os.path.isdir(p)]
    else:
        raise ValueError("저장 위치는 local 또는 nas여야 합니다.")
    for item in result:
        item["free_bytes"] = _free(item["path"])
    return result


def _root_for(target: str, path: str, mounts_file: str) -> tuple[dict, PurePosixPath, list[str]]:
    if not isinstance(path, str) or not path.startswith("/"):
        raise ValueError("올바른 경로가 아닙니다.")
    pp = PurePosixPath(path)
    if ".." in pp.parts or "." in pp.parts[1:]:
        raise ValueError("올바른 경로가 아닙니다.")
    mounts = network_mounts(mounts_file)
    mount_points = [m["path"] for m in mounts]
    candidates = mounts if target == "nas" else [{"name": n, "path": p} for n, p in LOCAL_ROOTS]
    root = None
    for item in candidates:
        rp = PurePosixPath(item["path"])
        if pp == rp or pp.is_relative_to(rp):
            if root is None or len(rp.parts) > len(PurePosixPath(root["path"]).parts):
                root = item
    if root is None:
        raise ValueError("이 저장 공간 밖의 폴더입니다.")
    if target == "local" and any(pp == PurePosixPath(m) or pp.is_relative_to(m) for m in mount_points):
        raise ValueError("NAS 폴더는 NAS에서 고르세요.")
    rp = PurePosixPath(root["path"])
    current = Path(root["path"])
    for name in pp.relative_to(rp).parts:
        if name.startswith("."):
            raise ValueError("숨김 폴더는 열 수 없습니다.")
        current = current / name
        if current.is_symlink():
            raise ValueError("심볼릭 링크 폴더는 열 수 없습니다.")
    if not current.is_dir():
        raise ValueError("폴더를 찾을 수 없습니다.")
    return root, pp, mount_points


def _crumbs(root: dict, pp: PurePosixPath) -> list[dict]:
    rp = PurePosixPath(root["path"])
    crumbs = [{"name": root["name"], "path": root["path"]}]
    acc = rp
    for name in pp.relative_to(rp).parts:
        acc = acc / name
        crumbs.append({"name": name, "path": str(acc)})
    return crumbs


def browse(target: str, path: str, mounts_file: str = MOUNTS_FILE) -> dict:
    root, pp, mount_points = _root_for(target, path, mounts_file)
    dirs = []
    with os.scandir(str(pp)) as it:
        for entry in it:
            if entry.name.startswith(".") or entry.is_symlink() or not entry.is_dir(follow_symlinks=False):
                continue
            child = str(pp / entry.name)
            if target == "local" and child in mount_points:
                continue
            dirs.append({"name": entry.name, "path": child})
    dirs.sort(key=lambda d: d["name"].casefold())
    return {"path": str(pp), "crumbs": _crumbs(root, pp), "dirs": dirs[:MAX_DIRS]}


def mkdir(target: str, path: str, name: str, mounts_file: str = MOUNTS_FILE) -> dict:
    _root_for(target, path, mounts_file)
    name = str(name or "").strip()
    if not FOLDER_NAME_RE.match(name):
        raise ValueError("폴더 이름에 쓸 수 없는 글자가 있습니다.")
    new = Path(path) / name
    if new.exists():
        raise ValueError("같은 이름의 폴더가 있습니다.")
    new.mkdir()
    return {"path": str(PurePosixPath(path) / name)}
