# TGFlow dev 使用与部署指南

这份指南对应 `dev` 分支和 `hoya0803/tgflow:dev`。`main` / `latest` 继续作为稳定汉化版；只有简体中文和英文两种界面语言。dev 的改动不会自动合并进 main。

## 页面入口

| 地址 | 内容 |
| --- | --- |
| `/` | 下载中心。查看账号和订阅状态、下载位置、剩余空间，粘贴消息链接选择附件，搜索和管理任务 |
| `/automations` | 群组订阅。查找群组、查看规则和已分配的目录。添加订阅后可选文件类型、大小、扩展名，在高级设置中开启历史扫描 |
| `/chats?id=<账号ID>&chatId=<聊天ID>` | 浏览聊天文件、搜索在线消息或本地索引、编辑本群自动化规则 |
| `/downloads` | 下载中心的兼容地址，保留原有状态、名称、大小和格式筛选链接 |
| `/files` | 已下载文件。可切换封面和列表、复制路径、预览、下载和批量管理 |
| `/activity` | 活动记录。查看最近完成的文件和仍需处理的失败任务，可直接重试 |
| `/accounts` | 配置应用凭据，添加、登录和管理 Telegram 账号 |
| `/settings` | 常规、存储、代理和账号管理入口。统计、API 和关于位于「更多设置」 |

手机底栏直达下载中心、群组订阅、聊天文件和已下载。其他页面在左上角菜单中。桌面侧栏可折叠并记住偏好。语言、主题和退出登录位于侧栏底部。主题默认跟随系统，也可固定浅色或深色。设置页签、文件筛选、排序和显示方式保存在 URL 中。以下链接可用于检查导航和筛选。

```text
/chats?id=1&chatId=-100&view=grid&type=all&extensions=mp4,mkv&sizeRange=100,2048&sizeUnit=MB
/downloads?downloadStatus=error
/files?view=grid&extensions=mkv
```

这些 ID 只是示例，必须使用自己账号中的实际聊天。已下载页固定查询已完成文件；下载任务页只包含开始过的任务。聊天页保留原有文件列表、批量操作与预览；已有聊天链接地址仍可打开。

## 判断进度和恢复失败任务

- “自动下载待处理”统计当前等待自动化处理的消息。一条消息可能包含多个附件，也可能被过滤。这个数字与队列中的文件数分开显示。
- 单个文件的速度和剩余时间由连续传输样本估算。连接中断、暂停或样本不足时不显示。重新连接后会刷新任务数据。
- 在“下载失败”中展开任务，可查看完整文件名、目录和已记录的错误。空间不足或写入失败时，先检查下载卷的空间与权限。再点“重试”。全选只选中当前已加载的任务，各批量操作只作用于符合条件的任务。
- 已完成文件以记录的实际路径为准。没有分配目录时，界面用“〈群组目录〉”表示未知部分。浏览页面不会创建目录、预留名称或迁移文件。
- 若需回退界面，恢复本次改版前的同版本前后端构建并沿用原挂载。此次变更没有数据库迁移，不需要移动下载文件。

## SSD 与 HDD 分开存储

默认 Compose 使用 `./tgflow:/data` 和 `./downloads:/downloads`，无需 `.env` 文件。需要分盘时，直接将左侧改成实际的 SSD 配置目录与 HDD 下载目录，例如：

```yaml
volumes:
  - /path/on/ssd/tgflow-dev/tgflow:/data
  - /path/on/hdd/tgflow-dev/downloads:/downloads
```

| 主机目录 | 容器路径 | 保存内容 |
| --- | --- | --- |
| `./tgflow` 或指定的 SSD 目录 | `/data` | SQLite 数据库、TDLib 账号会话与索引、设置、日志 |
| `./downloads` 或指定的 HDD 目录 | `/downloads` | TDLib 下载暂存、缩略图缓存和最终附件 |

手动、链接和自动下载都按聊天名称归档。假设 HDD 挂载目录名为 `tgflow`，群名为“旅行摄影”，下载完成后直接打开 `tgflow/旅行摄影/日落.mp4` 即可。无需开启自动转移。

- 同一群的同名文件依次保存为 `日落.mp4`、`日落 (2).mp4`。不同群同名时，后一个群的目录加序号。群名、文件名中的路径分隔符会被替换，超长名称按 UTF-8 字节裁剪。
- 群名首次确定后写入 `/data/chat-folders.json`。相同群 ID 的多个账号共用目录，群改名后继续使用原目录。暂时取不到标题且没有映射时，使用“未命名聊天”并按需加序号。手动移动或改名会使已登记的路径失效。
- `/downloads/.tdlib` 是下载盘上的隐藏暂存目录，保留它可继续未完成的下载。自动转移的“按聊天分组”也使用群名。显式设置的其他目标、添加说明及重复策略仍然生效。

“设置 → 存储”显示实际容器目录，主机路径仍在 Compose 修改。使用非 root 的 `PUID/PGID` 时，两个专用目录及已有子目录须允许该 UID/GID 读写；启动脚本调整配置目录的所有者，但对下载目录只调整挂载根目录，不递归改动整个 HDD。

确认访问地址和目录后，在该部署目录执行：

```bash
docker compose -p tgflow-dev config --quiet
docker compose -p tgflow-dev pull
docker compose -p tgflow-dev up -d
docker compose -p tgflow-dev logs -f tgflow
```

按 README 的步骤初始化管理员，然后添加 Telegram 账号。当前镜像验证平台是 `linux/amd64`。

### 在 WebUI 配置 Telegram

容器无需 Telegram 环境变量即可启动。完成管理员初始化并登录后，打开“账号管理 → Telegram 应用凭据”，填写从 [my.telegram.org](https://my.telegram.org) 获取的 API ID / Hash 并保存，然后再添加账号。手机号、验证码、两步验证密码、扫码登录及账号代理选项继续保留。

API ID / Hash 供所有账号共用；Telegram 日志级别在“高级设置”中调整，默认 `0`，连接初始化时生效。配置文件保存在 SSD 配置卷的 `telegram-application.json` 中，重建容器后保留。Hash 保存后不回显，留空会保留原值；更换 API ID 时需要同时填写匹配的新 Hash。当前下载不会因保存设置而被强制重连。

旧环境变量仍兼容，WebUI 保存值优先。已有实例建议先保留旧变量更新镜像，在页面点击保存导入后，再从 Compose 删除 `TELEGRAM_API_ID`、`TELEGRAM_API_HASH`、`TELEGRAM_LOG_LEVEL`。直接换用精简 Compose 时，在页面重新填写原凭据即可；原账号记录和会话保留，保存后会恢复连接。

### 在 Compose 中设置 Telegram 代理

如需在登录前直接使用代理，在现有服务的 `environment` 中添加：

```yaml
TELEGRAM_PROXY_URL: http://proxy-host:6666
```

支持 `http://host:port` 和 `socks5://host:port`，需要认证时使用 `scheme://user:password@host:port`，特殊字符须做 URL 编码。示例 Compose 也可通过同名宿主机环境变量或 `.env` 传入；不设置时保持原有 WebUI 代理方式。填写后重新创建容器，程序会在每次 TDLib 初始化（含新账号登录和休眠唤醒）时暂停网络，启用代理后再开放 Telegram 连接；代理配置失败时不切换为直连。此时代理由 Compose 管理，优先于 WebUI 中保存的账号代理；修改或停用请编辑该环境变量并重建容器。普通 `HTTP_PROXY` / `HTTPS_PROXY` 不能替代此 Telegram 设置。

### 已有实例与回退

建议给 dev 使用独立项目名、端口、配置目录和下载目录。不要让 main、dev 或原项目同时写同一数据库、账号会话或下载目录。

新示例不再读取 `.env` 中的 `PORT`、`CONFIG_DIR`、`DATA_DIR`、`DOWNLOAD_DIR`、`PUID/PGID`；直接修改 Compose 中对应数值或挂载左侧路径。已有部署必须沿用原主机配置目录并挂载到 `/data`，例如原来是 `./config:/app/data`，现在写 `./config:/data`。不要将已有数据误指向新建的空目录。镜像内部保留 `/app/data` 指向 `/data` 的兼容路径，让旧账号和文件记录继续可用；新记录使用 `/data`。升级前停止自己的 TGFlow 实例，备份完整配置目录、下载目录及 `.env`；恢复时使用同一次备份。

升级后旧文件仍按原路径读取。默认只改变新下载的保存位置。需要把历史文件归入群名目录时，使用仓库内的 `scripts/migrate-chat-folders.py`，适用于 Python 3.9+、SQLite 和支持同盘硬链接的专用下载卷。

1. 先备份配置和下载数据，保留旧镜像。启动新版，让已登录账号为自动化群组生成 `/data/chat-folders.json`。检查群名映射。没有映射的历史群组不会自动猜测名称。
2. 在宿主机将 `DATA`、`DOWNLOADS` 设为实际挂载目录。先预演，核对数量、重名数和缺失名称。预演只读，缺少映射时以临时名称统计。确认 `missing_names` 为 0 后停掉写入该目录的 TGFlow 实例，复查没有其他写入。
3. 正式整理使用同盘硬链接，逐个核对设备、文件编号和字节数，事务更新 SQLite 的 `local_path`。没有登记的附件按原目录的群归属保留，不创建下载记录。识别范围为 `files/账号ID/聊天ID/消息ID-摘要/文件` 和 `账号ID/聊天ID/文件`。发现未知文件结构、符号链接、登记文件缺失或大小不一致时中止。

```bash
python3 scripts/migrate-chat-folders.py --data "$DATA" --downloads "$DOWNLOADS"
# 停止 TGFlow 并核对备份后执行，回滚目录必须尚不存在
BACKUP="$DOWNLOADS/.tgflow-rollback-$(date +%Y%m%d-%H%M%S)"
python3 scripts/migrate-chat-folders.py --data "$DATA" --downloads "$DOWNLOADS" --apply "$BACKUP"
# 复查待整理数量为 0，再启动容器，检查已下载列表与文件预览
python3 scripts/migrate-chat-folders.py --data "$DATA" --downloads "$DOWNLOADS"
```

回滚时先停写，运行 `python3 scripts/migrate-chat-folders.py --data "$DATA" --downloads "$DOWNLOADS" --restore "$BACKUP"`。回滚目录内保留原目录及路径清单，硬链接与新文件共享内容，无法保护文件内容免遭修改。保留期间删除新目录中的文件不会立即释放对应空间。若应用已写入其他新数据，先核对冲突，必要时使用匹配版本的完整备份恢复。

## HTTPS 反向代理

容器和主机默认都使用 HTTP `8027`。Lucky 负责外层 HTTPS，后端填 `http://NAS地址:8027`；同网络容器间可用 `http://tgflow:8027`。Java 内部 API 使用 `18028`，Nginx 的 API 和 WebSocket 转发均指向该端口。外部域名监听 `6270` 等其他端口也可以，与容器端口不必相同。

手动使用 `host` 网络时，网页入口 `8027` 和内部 API `18028` 都需要空闲；此模式不使用 `ports` 映射。NAS 原有的 `8080` 服务和监听 `8028` 的极空间音乐服务可继续运行，Lucky 后端仍填写 `8027`。

日常自用部署无需写 `HTTP_ALLOWED_ORIGINS`、`HTTP_SECURE_COOKIES`：

- 来源默认根据本次请求的原始主机、端口和协议自动识别。更换域名或改主机端口不再需要更新白名单。已有的局域网来源列表也不会阻止新域名的同源访问。
- Cookie 默认为自动：HTTP 使用普通 Cookie，HTTPS 使用 Secure Cookie；管理员会话、CSRF Cookie 和 Telegram Web 会话保持一致。局域网 IP 的 HTTP 登录与域名的 HTTPS 登录可各自使用。
- 外层反代保留 Host 或 `X-Forwarded-Host`（含端口），设置实际 `X-Forwarded-Proto` 并转发 WebSocket。容器保留有效的外部主机和协议，应用只接受本机 Nginx 传来的这些信息。

Compose 使用固定镜像 `hoya0803/tgflow:dev`。`APP_ROOT=/data`、`DOWNLOAD_ROOT=/downloads` 已作为镜像默认值，日志默认为 `INFO`，无需在 Compose 填写。只修改挂载的主机路径，配置和下载仍分别落在 SSD 与 HDD。程序继续采用生产模式、SQLite 与自动来源 / Cookie 策略。

镜像自带 Docker 定期健康检查，每 30 秒访问本容器的 `/api/health`，同时验证 TGFlow API 身份，其他服务返回 200 不会被视为健康。健康状态本身不会触发重启；Java 或 Nginx 任一进程退出会结束整个容器，由现有重启策略处理。旧 Compose 中重复的 `healthcheck` 可以删除，无需另建应用或 NAS 定时任务。

如有特殊需求，可选参数仍兼容；请在 Compose 的 `environment` 中显式添加，仅写在宿主机 `.env` 不会传入容器：

| 参数 | 用途 |
| --- | --- |
| `HTTP_ALLOWED_ORIGINS` | 额外允许的跨域前端，多个来源以逗号分隔；不再作为当前同源地址的强制白名单 |
| `HTTP_SECURE_COOKIES=auto` | 默认行为；可以直接省略 |
| `HTTP_SECURE_COOKIES=true/false` | 显式固定 Cookie 属性；旧配置继续生效 |

保留了登录、CSRF 与其他网站来源的拒绝规则，省去的是日常手填部署参数。

### 从旧 dev 升级

上一版 dev 的 `8026:8026` 应改为 `8027:8027`；也可用 `8026:8027` 保留主机端口。旧 Compose 的 `6543:80` 同样需要对齐新的容器端口：推荐改为 `8027:8027`，也可用 `6543:8027` 保留原来的主机端口。相应更新 Lucky 的后端目标，并删除旧 Compose 中重复的 `healthcheck`；新镜像自带健康检查。端口调整不迁移或改写下载文件与数据库。

删除旧部署中固定的 `HTTP_SECURE_COOKIES=true/false`，或改为 `auto`，即可使用自动模式。`HTTP_ALLOWED_ORIGINS` 可以删除；保留旧值也不会阻挡同源域名。修改部署配置后重新部署容器以应用环境变量，仅点普通重启不会更新变量。

CI 对同一镜像分别测试默认自动模式、显式 true、显式 false，走真实 TLS 代理，并覆盖 Host 被外层改写、外部非默认端口、HTTP/HTTPS 登录、Cookie 属性、会话、CSRF 和 WS/WSS。显式模式还验证已有来源列表与自动同源访问能同时工作。

## 分享与 BT 永久禁用

dev 在代码中固定禁用 telegram-seed 平台分享、节点绑定、BT 下载和做种。启动链路已移除分享后台，不启动平台心跳、任务轮询或 qBittorrent 客户端；Telegram 下载、暂停、继续和取消直接走 TDLib。

`SHARE_ENABLED=true`、`SEED_PLATFORM_URL`、`QBITTORRENT_*` 等旧环境变量不会启用这些功能；旧数据库中的 `shareEnabled=true` 和浏览器缓存也不生效。Compose 无需填写 `SHARE_ENABLED`，代码层固定禁用，不能通过参数重新开启。分享 API 返回 `SHARE_DISABLED`，界面入口及 `/share` 页面已移除。

正常 Telegram 下载、自动化、已下载文件的本地预览与浏览器下载保留。数据库中的历史分享记录和已有文件不删除。此限制只针对 dev；main / latest 保持原有行为。

更新自己的容器到包含此改动的 dev 镜像后生效。此项目不会管理或停止独立 qBittorrent 实例中的既有任务。

## 自动化怎么配置

原项目的自动化按聊天配置，包含三个独立开关：

1. **自动预加载**：只建立文件索引，不下载附件。先在“聊天文件”选择账号、聊天，点“自动化设置 → 编辑”，启用预加载，保持自动下载／转移关闭。建立索引后，可用本地模式查询。
2. **自动下载**：按规则将附件放入下载盘。首次建议只在一个聊天启用。填写大小和扩展名，例如最小 `100` MB、最大 `2048` MB、`mp4, mkv`。空字段代表不限；大小按 1024 进制换算（1 MB = 1,048,576 字节）。
3. 在“高级”选择 Telegram 附件类型。某些视频以文档发送，应同时选“视频”和“文件”，或保持类型为空表示全部。搜索词、大小、扩展名、类型与高级表达式共同限定范围。历史扫描和新消息使用相同判断；修复了中文类型值误传给 API 的问题。
4. 先关闭“下载历史文件”，只观察新消息；需要补下载时再打开。修改历史下载规则并保存后，会重新扫描旧消息，已有下载记录会去重。讨论区附件是额外功能，初次配置可关闭。
5. **自动转移**：可选的下载后整理功能。保留文件原名时关闭“把说明添加到文件名”。初次关闭转移即可；需要时将目标设在可写的容器挂载内，例如 `/downloads/organized`，重复策略建议“跳过”。

最后点“提交”。“自动化”页面内也提供上述指南。先用一个匹配文件和一个不匹配文件核对规则、磁盘位置、暂停与继续，再扩大范围。并发先设为 1–2；下载时间限制是共享设置，`00:00–00:00` 表示不限。

高级表达式可留空。例如至少 100 MiB：

```java
f.size() >= 104857600
```

下载与落盘的明确失败会记录原因和发生时间，刷新／重启后仍可查看并重试。旧记录未保存的原因会显示未知，不推测；网络短暂断开且 TDLib 仍在重试时，不会凭空标记成失败。

## 聊天文件的大小与格式筛选

在线 Telegram 模式和本地索引模式都支持大小范围、扩展名（忽略大小写，可用逗号分隔）。类型指 Telegram 附件分类，扩展名指文件名称后缀；输入扩展名时先使用全部类型，再按需收窄。

Telegram 没有通用的大小／后缀组合搜索接口，在线模式会向前扫描消息并筛选。一次请求最多扫描 8 页，保留真实游标；当这批没有匹配而尚未查完时，点击“继续加载”继续查更早的消息。未知总数不会显示成精确总量。本地模式只查已建立的索引，不代表频道全部历史。

## 验证范围

新增测试覆盖规则一致性、稀疏分页、SQLite 组合筛选、错误持久化、原名与重名落盘，以及下载失败→重试→暂停→恢复→完成→预览→删除的应用链路。TDLib 网关在这些测试中使用可控实现；浏览器使用合成 API 数据验证保存请求、CSRF、路由、语言、筛选与手机导航。

CI 另执行完整回归、正式前端导出、AMD64 镜像构建和带两处独立挂载的容器检查，再推送同一个镜像。上述证据不等于真实 Telegram 下载或 NAS 验收；首次接入自己的账号后仍需完成上面的少量文件核对。
