# VNTC 2.0 Linux WebUI

`VNTC 2.0` 客户端控制台与 Linux 部署包。

## 包含内容

- `client_server.py`
  客户端 Web UI 入口
- `static_client/`
  客户端控制台前端
- `vntc_panel/`
  客户端控制台后端逻辑
- `deploy/vntc-panel.service.example`
  客户端面板 systemd 模板
- `deploy/vntc2.service.example`
  客户端核心服务 systemd 模板
- `vntc2.0/linux/`
  当前可直接复用的 VNTC Linux 部署包

## 默认端口

- `VNTC 面板`: `2224`
- `VNTC 控制端口`: `21233`

## 默认账号

- 用户名：`luojiang`
- 密码：`luojiang`

登录后可在 Web UI 的“设置”页面修改账号和密码。

## 运行

```bash
python3 client_server.py
```

## 校验

```bash
python3 -m unittest discover -s tests -p "test_*.py"
python3 -m py_compile client_server.py vntc_panel/*.py
```
