from __future__ import annotations

import json
import shutil
import tomllib
from datetime import datetime
from pathlib import Path
from typing import Any


FIELD_ORDER = (
    "network_code",
    "server",
    "ip",
    "password",
    "cert_mode",
    "device_name",
    "device_id",
    "tun_name",
    "ctrl_port",
    "mtu",
    "rtx",
    "compress",
    "fec",
    "no_punch",
    "no_nat",
    "no_tun",
    "allow_mapping",
    "input",
    "output",
    "udp_stun",
    "tcp_stun",
    "port_mapping",
)


class VNTClientConfigManager:
    def __init__(self, config_path: Path, backup_dir: Path) -> None:
        self.config_path = config_path
        self.backup_dir = backup_dir

    def default_payload(self) -> dict[str, Any]:
        return {
            "network_code": "game",
            "server": ["quic://127.0.0.1:2222"],
            "ip": "",
            "password": "",
            "cert_mode": "skip",
            "device_name": "",
            "device_id": "",
            "tun_name": "vnt-tun",
            "ctrl_port": 21233,
            "mtu": 1400,
            "rtx": False,
            "compress": False,
            "fec": False,
            "no_punch": False,
            "no_nat": False,
            "no_tun": False,
            "allow_mapping": False,
            "input": [],
            "output": [],
            "udp_stun": [],
            "tcp_stun": [],
            "port_mapping": [],
        }

    def load(self) -> dict[str, Any]:
        try:
            if self.config_path.exists():
                raw = self.config_path.read_text(encoding="utf-8")
            else:
                raw = self.render(self.default_payload())
        except PermissionError as exc:
            raise RuntimeError(
                f"无法读取配置文件 {self.config_path}，请确认面板进程有足够权限。"
            ) from exc
        except OSError as exc:
            raise RuntimeError(f"读取配置文件失败：{exc}") from exc
        parsed = tomllib.loads(raw)
        return {
            "path": str(self.config_path),
            "raw": raw,
            "structured": self.extract_structured(parsed),
            "updated_at": self._format_timestamp(self.config_path) if self.config_path.exists() else None,
        }

    def save_structured(self, payload: dict[str, Any]) -> dict[str, Any]:
        normalized = self.normalize_payload(payload)
        self.validate(normalized)
        return self._write(self.render(normalized))

    def save_raw(self, raw: str) -> dict[str, Any]:
        if not raw.strip():
            raise ValueError("TOML 内容不能为空。")
        tomllib.loads(raw)
        return self._write(raw.rstrip() + "\n")

    def extract_structured(self, parsed: dict[str, Any]) -> dict[str, Any]:
        payload = self.default_payload()
        for field in FIELD_ORDER:
            if field not in parsed:
                continue
            payload[field] = parsed[field]
        for key in ("network_code", "ip", "password", "cert_mode", "device_name", "device_id", "tun_name"):
            payload[key] = str(payload.get(key, "") or "")
        for key in ("ctrl_port", "mtu"):
            payload[key] = int(parsed.get(key, payload[key]))
        for key in ("rtx", "compress", "fec", "no_punch", "no_nat", "no_tun", "allow_mapping"):
            payload[key] = bool(parsed.get(key, payload[key]))
        for key in ("server", "input", "output", "udp_stun", "tcp_stun", "port_mapping"):
            payload[key] = self._string_list(parsed.get(key, payload[key]))
        return payload

    def normalize_payload(self, payload: dict[str, Any]) -> dict[str, Any]:
        normalized = self.default_payload()
        for field in FIELD_ORDER:
            if field not in payload:
                continue
            if field in ("server", "input", "output", "udp_stun", "tcp_stun", "port_mapping"):
                normalized[field] = self._string_list(payload.get(field, []))
            elif field in ("ctrl_port", "mtu"):
                normalized[field] = int(payload.get(field, normalized[field]))
            elif field in ("rtx", "compress", "fec", "no_punch", "no_nat", "no_tun", "allow_mapping"):
                normalized[field] = bool(payload.get(field))
            else:
                normalized[field] = str(payload.get(field, "") or "").strip()
        return normalized

    def validate(self, payload: dict[str, Any]) -> None:
        if not payload["network_code"]:
            raise ValueError("network_code 不能为空。")
        if not payload["server"]:
            raise ValueError("至少需要一个 server 地址。")
        for address in payload["server"]:
            if "://" not in address:
                raise ValueError(f"server 地址 {address} 必须包含协议前缀，例如 quic://。")
        cert_mode = payload["cert_mode"]
        if cert_mode and cert_mode not in {"skip", "standard", "finger"} and not cert_mode.startswith("finger:"):
            raise ValueError("cert_mode 只支持 skip、standard、finger 或 finger:<指纹>。")
        if payload["ctrl_port"] < 0 or payload["ctrl_port"] > 65535:
            raise ValueError("ctrl_port 必须在 0 到 65535 之间。")
        if payload["mtu"] <= 0:
            raise ValueError("mtu 必须大于 0。")

    def render(self, payload: dict[str, Any]) -> str:
        lines: list[str] = []
        lines.append(f"network_code = {json.dumps(payload['network_code'], ensure_ascii=False)}")
        lines.append(f"server = {json.dumps(payload['server'], ensure_ascii=False)}")
        self._append_optional(lines, "ip", payload["ip"])
        self._append_optional(lines, "password", payload["password"])
        self._append_optional(lines, "cert_mode", payload["cert_mode"])
        self._append_optional(lines, "device_name", payload["device_name"])
        self._append_optional(lines, "device_id", payload["device_id"])
        self._append_optional(lines, "tun_name", payload["tun_name"])
        lines.append(f"ctrl_port = {payload['ctrl_port']}")
        lines.append(f"mtu = {payload['mtu']}")
        for flag in ("rtx", "compress", "fec", "no_punch", "no_nat", "no_tun", "allow_mapping"):
            lines.append(f"{flag} = {str(bool(payload[flag])).lower()}")
        for key in ("input", "output", "udp_stun", "tcp_stun", "port_mapping"):
            if payload[key]:
                lines.append(f"{key} = {json.dumps(payload[key], ensure_ascii=False)}")
        return "\n".join(lines).rstrip() + "\n"

    def _write(self, raw: str) -> dict[str, Any]:
        try:
            self.config_path.parent.mkdir(parents=True, exist_ok=True)
            backup_path = self._backup_existing_file()
            self.config_path.write_text(raw, encoding="utf-8")
        except PermissionError as exc:
            raise RuntimeError(
                f"无法写入配置文件 {self.config_path}，请确认面板进程有足够权限。"
            ) from exc
        except OSError as exc:
            raise RuntimeError(f"写入配置文件失败：{exc}") from exc
        snapshot = self.load()
        snapshot["backup_path"] = str(backup_path) if backup_path else None
        return snapshot

    def _backup_existing_file(self) -> Path | None:
        if not self.config_path.exists():
            return None
        self.backup_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup_path = self.backup_dir / f"{self.config_path.stem}-{timestamp}.toml"
        shutil.copy2(self.config_path, backup_path)
        return backup_path

    @staticmethod
    def _append_optional(lines: list[str], key: str, value: str) -> None:
        if value:
            lines.append(f"{key} = {json.dumps(value, ensure_ascii=False)}")

    @staticmethod
    def _string_list(values: Any) -> list[str]:
        if not isinstance(values, list):
            return []
        return [str(item).strip() for item in values if str(item).strip()]

    @staticmethod
    def _format_timestamp(path: Path) -> str | None:
        if not path.exists():
            return None
        return datetime.fromtimestamp(path.stat().st_mtime).astimezone().isoformat(timespec="seconds")
