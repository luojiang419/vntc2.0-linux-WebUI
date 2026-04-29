from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from vntc_panel.configuration import VNTClientConfigManager


class ClientConfigManagerTests(unittest.TestCase):
    def test_load_existing_config(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            config_path = root / "config.toml"
            config_path.write_text(
                "\n".join(
                    [
                        'network_code = "game"',
                        'server = ["quic://127.0.0.1:2222"]',
                        "ctrl_port = 21233",
                        "mtu = 1400",
                        "compress = true",
                        'input = ["192.168.1.0/24,10.26.0.3"]',
                    ]
                )
                + "\n",
                encoding="utf-8",
            )
            manager = VNTClientConfigManager(config_path, root / ".backups")
            snapshot = manager.load()
            self.assertEqual(snapshot["structured"]["network_code"], "game")
            self.assertEqual(snapshot["structured"]["server"], ["quic://127.0.0.1:2222"])
            self.assertTrue(snapshot["structured"]["compress"])

    def test_save_structured_creates_backup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            config_path = root / "config.toml"
            config_path.write_text('network_code = "game"\nserver = ["quic://127.0.0.1:2222"]\n', encoding="utf-8")
            manager = VNTClientConfigManager(config_path, root / ".backups")
            snapshot = manager.save_structured(
                {
                    "network_code": "game",
                    "server": ["quic://127.0.0.1:2222"],
                    "ctrl_port": 21233,
                    "mtu": 1400,
                    "device_name": "demo",
                    "no_tun": False,
                    "no_nat": False,
                    "allow_mapping": False,
                }
            )
            self.assertTrue(Path(snapshot["backup_path"]).exists())
            self.assertIn('device_name = "demo"', snapshot["raw"])
