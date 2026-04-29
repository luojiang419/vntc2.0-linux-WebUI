# VNTC 2.0 Linux 快速部署

这个目录包含当前正在使用的 `vnt2_cli` Linux 端部署文件：

- `vnt2_cli`
- `vnt2_ctrl`
- `vnt2_web`
- `config.toml`
- `vntc2.service`
- `install.sh`

## 快速部署

1. 将整个 `linux` 目录上传到目标服务器
2. 按需修改 `config.toml`
3. 使用 root 执行：

```bash
chmod +x ./install.sh ./vnt2_cli ./vnt2_ctrl ./vnt2_web
./install.sh
```

默认会部署到：

```bash
/root/vntc2.0
```

如果你想改部署路径：

```bash
./install.sh /your/custom/path
```

## 需要重点修改的配置

- `network_code`
  客户端加入的虚拟网络编号
- `server`
  当前示例使用 `quic://127.0.0.1:2222`
  如果客户端不和服务端在同一台机器上，请改成服务端的实际地址
- `device_name` / `device_id`
  建议每台客户端都配置成唯一值
- `ctrl_port`
  控制端口，默认 `21233`

## 常用检查命令

```bash
systemctl status vntc2.service
systemctl restart vntc2.service
journalctl -u vntc2.service -f
/root/vntc2.0/vnt2_ctrl -p 21233 info
```
