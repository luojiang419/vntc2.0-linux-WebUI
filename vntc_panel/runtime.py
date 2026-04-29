from __future__ import annotations

import subprocess
import tomllib
import re
from pathlib import Path
from typing import Any


INFO_KEY_MAP = {
    "Name": "name",
    "Server": "server",
    "Last Connected Time": "last_connected_time",
    "Id": "id",
    "Version": "version",
    "IP": "virtual_ip",
    "Virtual ip": "virtual_ip",
    "Virtual gateway": "virtual_gateway",
    "Virtual netmask": "virtual_netmask",
    "Connection status": "connection_status",
    "Total Clients": "total_clients",
    "Online Clients": "online_clients",
    "P2P Clients": "p2p_clients",
    "NAT type": "nat_type",
    "Relay server": "relay_server",
    "Public ips": "public_ips",
    "Local ip": "local_ip",
    "Ipv6": "ipv6",
    "Public Ipv4": "public_ipv4",
    "Local Ipv4": "local_ipv4",
}

ANSI_ESCAPE = re.compile(r"\x1b\[[0-9;]*m")


class VNTClientRuntimeManager:
    def __init__(self, ctrl_binary: Path, config_path: Path) -> None:
        self.ctrl_binary = ctrl_binary
        self.config_path = config_path

    def snapshot(self) -> dict[str, Any]:
        if not self.ctrl_binary.exists():
            return {
                "available": False,
                "error": f"控制工具不存在：{self.ctrl_binary}",
                "ctrl_port": None,
            }
        ctrl_port = self._current_ctrl_port()
        if ctrl_port == 0:
            return {
                "available": False,
                "error": "当前配置已禁用 ctrl_port，无法读取客户端运行态。",
                "ctrl_port": 0,
            }
        try:
            info = self._run("info", ctrl_port)
            ips = self._run("ips", ctrl_port)
            clients = self._run("clients", ctrl_port)
            route = self._run("route", ctrl_port)
        except RuntimeError as exc:
            return {
                "available": False,
                "error": str(exc),
                "ctrl_port": ctrl_port,
            }

        device = self._parse_info(info)
        if "server" in device and "connection_status" not in device:
            device["connection_status"] = "Connected"
        if "public_ipv4" in device and "public_ips" not in device:
            device["public_ips"] = device["public_ipv4"]

        return {
            "available": True,
            "ctrl_port": ctrl_port,
            "device": device,
            "info_text": self._strip_ansi(info).strip(),
            "ips_text": self._strip_ansi(ips).strip(),
            "clients_text": self._strip_ansi(clients).strip(),
            "route_text": self._strip_ansi(route).strip(),
            "peer_count": self._parse_int(device.get("total_clients")),
            "route_count": self._count_from_header(route),
        }

    def _current_ctrl_port(self) -> int:
        if not self.config_path.exists():
            return 21233
        try:
            parsed = tomllib.loads(self.config_path.read_text(encoding="utf-8"))
        except Exception:
            return 21233
        return int(parsed.get("ctrl_port", 21233))

    def _run(self, command: str, ctrl_port: int) -> str:
        completed = subprocess.run(
            [str(self.ctrl_binary), "-p", str(ctrl_port), command],
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=15,
            check=False,
        )
        if completed.returncode != 0:
            message = completed.stderr.strip() or completed.stdout.strip() or "运行态命令执行失败。"
            raise RuntimeError(message)
        return completed.stdout

    @staticmethod
    def _parse_info(raw: str) -> dict[str, str]:
        parsed: dict[str, str] = {}
        for line in raw.splitlines():
            if ":" not in line:
                continue
            key, value = line.split(":", 1)
            key = key.strip()
            value = value.strip()
            normalized = INFO_KEY_MAP.get(key, key.lower().replace(" ", "_"))
            parsed[normalized] = value
        return parsed

    @staticmethod
    def _clean_lines(raw: str) -> list[str]:
        return [line.rstrip() for line in raw.splitlines() if line.strip()]

    @staticmethod
    def _strip_ansi(raw: str) -> str:
        return ANSI_ESCAPE.sub("", raw)

    @staticmethod
    def _parse_int(value: str | None) -> int:
        try:
            return int(value or "0")
        except ValueError:
            return 0

    @staticmethod
    def _count_from_header(raw: str) -> int:
        match = re.search(r"Total:\s*(\d+)", raw)
        if match:
            return int(match.group(1))
        match = re.search(r"Client List \((\d+)\)", raw)
        if match:
            return int(match.group(1))
        return 0
