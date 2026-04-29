from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from pathlib import Path


@dataclass(slots=True)
class ClientPanelSettings:
    host: str
    port: int
    username: str
    password: str
    session_ttl_seconds: int
    session_secret: str
    service_name: str
    config_path: Path
    backup_dir: Path
    credentials_path: Path
    ctrl_binary: Path
    static_dir: Path

    @property
    def working_dir(self) -> Path:
        return self.config_path.parent

    @classmethod
    def from_env(cls) -> "ClientPanelSettings":
        root_dir = Path(__file__).resolve().parent.parent
        config_path = Path(
            os.getenv("VNTC_CONFIG_PATH", "/root/vntc2.0/config.toml")
        ).expanduser()
        backup_dir = Path(
            os.getenv(
                "VNTC_CONFIG_BACKUP_DIR",
                str(config_path.parent / ".backups"),
            )
        ).expanduser()
        credentials_path = Path(
            os.getenv(
                "VNTC_PANEL_AUTH_FILE",
                str(root_dir / "data" / "vntc-auth.json"),
            )
        ).expanduser()
        ctrl_binary = Path(
            os.getenv("VNTC_CTRL_BINARY", str(config_path.parent / "vnt2_ctrl"))
        ).expanduser()
        return cls(
            host=os.getenv("VNTC_PANEL_HOST", "0.0.0.0"),
            port=int(os.getenv("VNTC_PANEL_PORT", "2224")),
            username=os.getenv("VNTC_PANEL_USERNAME", "luojiang"),
            password=os.getenv("VNTC_PANEL_PASSWORD", "luojiang"),
            session_ttl_seconds=int(os.getenv("VNTC_PANEL_SESSION_TTL", "43200")),
            session_secret=os.getenv("VNTC_PANEL_SECRET") or secrets.token_urlsafe(48),
            service_name=os.getenv("VNTC_SERVICE_NAME", "vntc2.service"),
            config_path=config_path,
            backup_dir=backup_dir,
            credentials_path=credentials_path,
            ctrl_binary=ctrl_binary,
            static_dir=root_dir / "static_client",
        )
