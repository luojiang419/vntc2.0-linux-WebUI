# VNTC 2.0 Linux 快速部署

这个目录是可直接复用的 `VNTC 2.0` Linux 部署包。

包含文件：

- `vnt2_cli`
- `vnt2_ctrl`
- `vnt2_web`
- `config.toml`
- `vntc2.service`
- `install.sh`

## 适用环境

- Linux 服务器或 Linux 客户端节点
- 需要 `root` 权限
- 建议系统已启用 `systemd`

## 默认部署路径

```bash
/root/vntc2.0
```

## 一键部署

```bash
chmod +x ./install.sh ./vnt2_cli ./vnt2_ctrl ./vnt2_web
./install.sh
```

如果你想部署到其他目录：

```bash
./install.sh /your/custom/path
```

## 部署前建议先改的配置

编辑：

```bash
config.toml
```

重点字段：

- `network_code`
- `server`
- `device_name`
- `device_id`
- `ctrl_port`
- `cert_mode`

## 部署后验证

```bash
systemctl status vntc2.service
ss -lntp | grep 21233
/root/vntc2.0/vnt2_ctrl -p 21233 info
journalctl -u vntc2.service -n 50 --no-pager
```

## 如果你还要部署 Web UI

这个目录只负责 `VNTC` 核心服务。

如果你还想部署客户端控制面板，请回到仓库根目录，使用：

- `client_server.py`
- `deploy/vntc-panel.service.example`

## 升级方式

后续升级时，通常只需要：

1. 替换 `vnt2_cli / vnt2_ctrl / vnt2_web`
2. 按需更新 `config.toml`
3. 重启服务

```bash
systemctl restart vntc2.service
```
