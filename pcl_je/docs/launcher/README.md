# 启动器文档引导

本目录集中存放 Minecraft 启动器（包 `org.pcl_je.launcherMc`）相关文档：版本扫描、版本设置、微软账号登录、Java 运行时选择与两个启动入口。按「我想做什么」查表即可，不必从头读到尾；所有文档都带可运行的 Kotlin 示例。

- 源码：[Launcher.kt](../../shared/src/commonMain/kotlin/org/pcl_je/launcherMc/Launcher.kt)（`shared/src/commonMain/kotlin/org/pcl_je/launcherMc/`）
- 测试：[LauncherVersionTest.kt](../../shared/src/jvmTest/kotlin/org/pcl_je/launcherMc/LauncherVersionTest.kt)
- 日志规范：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
- 返回 [文档索引](../README.md) · [仓库根 README](../../README.md)

## 目录结构

```text
doc/launcher/
├─ README.md            # 本文件：引导与导航
├─ Versions.md          # 版本扫描（getVersionList）、可启动判定、PCL 版本配置（config.v1.yml）、版本隔离、版本设置
├─ Launcher.md          # launchMc / launchMcFromJson、Java 选择、参数与常见问题
└─ MicrosoftAuth.md     # 微软设备码登录、刷新令牌、离线账号与错误码
```

## 按任务快速检索

| 我想…… | 先看 |
| --- | --- |
| 扫描 `versions/`，找出所有可启动版本 | [Versions · getVersionList](Versions.md#getversionlist) |
| 判断一个文件夹是不是可启动版本（`xxx.json` + `xxx.jar`） | [Versions · 可启动判定](Versions.md#可启动判定) |
| 读取 PCL 写入的版本信息（`PCL/config.v1.yml`：Fabric/Forge/NeoForge、启动次数等） | [Versions · PCL 版本配置](Versions.md#pcl-版本配置configv1yml) |
| 改某个版本的内存 / 窗口 / Java / 附加参数 | [Versions · 版本设置](Versions.md#版本设置) |
| 让不同版本的 `mods` / `saves` 互不干扰（版本隔离） | [Versions · 版本隔离](Versions.md#版本隔离) |
| 直接用版本 JSON 启动游戏 | [Launcher · launchMcFromJson](Launcher.md#launchmcfromjson) |
| 自己给 JVM 参数 / 类路径，走底层启动 | [Launcher · launchMc](Launcher.md#launchmc) |
| 选对 Java 版本（例如 26.3 需要 Java 25） | [Launcher · Java 运行时选择](Launcher.md#java-运行时选择) |
| 微软正版登录、刷新令牌、查 XSTS 错误码 | [MicrosoftAuth](MicrosoftAuth.md) |
| 离线账号 / 离线 UUID | [MicrosoftAuth · 离线账号](MicrosoftAuth.md#离线账号) |
| 启动失败、闪退、模组报版本冲突 | [Launcher · 常见问题](Launcher.md#常见问题) |

## 一次启动都发生了什么

1. `getVersionList(versionsDir)` 扫描 `versions/`，只把「`<文件夹名>.json` + `<文件夹名>.jar` 齐全且 JSON 可解析」的文件夹当作可启动版本，同时解析 `PCL/config.v1.yml` 填进 `VersionInfo.pclConfig`；
2. `launchMcFromJson(...)` 解析版本 JSON（含 `inheritsFrom` 递归合并），再叠加 `versions/<版本名>/settings.json` 的版本设置；
3. 按 JSON 的 `javaVersion.majorVersion` 选出匹配的 Java；
4. 只按**本版本 JSON** 收集 `libraries`（不串用其他版本的库），解压匹配当前架构的 natives，解析资源索引 `assetIndex.id`；
5. 解析 `arguments.jvm` / `arguments.game`（或旧版 `minecraftArguments`），做变量替换，`-cp` 由启动器统一注入，natives 子目录参数归一化；
6. `launchMc(...)` 起进程并阻塞等待（可设 `timeout`），返回退出码。

## 模块与包

| 包 / 位置 | 职责 |
| --- | --- |
| `org.pcl_je.launcherMc`（`shared/src/commonMain/kotlin/org/pcl_je/launcherMc/`） | 全部启动器逻辑：`launchMc`、`launchMcFromJson`、`getVersionList`、`VersionInfo`、`PclVersionConfig`、`VersionSettings`、微软登录、Java 探测 |
| `shared/src/jvmTest/kotlin/org/pcl_je/launcherMc/` | 版本扫描、版本设置、版本隔离与离线 UUID 的离线测试 |

> [!NOTE]
> 启动器代码放在 `commonMain`，但目前仍直接使用 JVM API（`java.io.File`、`java.net.http.HttpClient`、`ProcessBuilder`），与 `org.pcl_je.plugin.Config` 的现状一致；当前唯一目标平台是 Desktop (JVM)。

## 设计约束与已知限制

- **版本隔离自动判定**：版本文件夹里出现 `mods` / `saves` / `options.txt` / `servers.dat` / `config` / `screenshots` / `resourcepacks` / `shaderpacks` 任一，就把该文件夹当作独立游戏目录；否则用 `versions/` 的上一级（根 `.minecraft`）。可用 `VersionSettings.gameDir` / `isolateGameDir` 覆盖。
- **PCL 版本配置只读**：扫描时解析 `versions/<版本名>/PCL/config.v1.yml`（扁平 YAML，不引入 YAML 依赖），全部 key 映射到 `PclVersionConfig`，未知 key 进 `extra`；启动器不回写该文件。
- **库与资源按版本区分**：只取本版本 JSON 声明的 `libraries`；路径优先 `downloads.artifact.path` / `downloads.classifiers[classifier].path`，否则按 Maven 坐标（`group/artifact/version/classifier`）计算；资源走版本 JSON 的 `assets` / `assetIndex.id`。
- **不绑死 Java**：显式指定 > 当前 JVM > `JAVA_HOME` > `<gameRoot>/jre`、`runtime` > PATH > 常见 JDK 安装目录，按版本要求的 `majorVersion` 匹配。
- **正版登录不落盘**：`loginMicrosoft` 只返回 `MicrosoftAccount`，刷新令牌与账号保存由调用方决定（仓库目前没有账号系统）。
- **启动阻塞**：`launchMc` / `launchMcFromJson` 都会阻塞到进程退出（或 `timeout` 到期强杀），需要异步请在协程 / 独立线程里调用。
- **不做补全下载**：缺库、缺资源索引、缺客户端 jar 只打日志，不会自动补全；`logging` 配置除外（缺失时会尝试下载）。
- **版本 JSON 兼容**：支持 `inheritsFrom`、`minecraftArguments`（1.12 及更早）、旧格式 `natives` 映射与带 classifier 的新格式；`default-user-jvm` 不参与解析（内存与 GC 由启动器决定）。

## 阅读路径

- **只想启动游戏**：[Launcher.md](Launcher.md) 的「快速开始」→ 需要账号时看 [MicrosoftAuth.md](MicrosoftAuth.md)。
- **做版本列表 / 实例设置页面**：[Versions.md](Versions.md) 的 `getVersionList` 与 `VersionSettings`。
- **排查启动问题**：[Launcher.md · 常见问题](Launcher.md#常见问题) → 对照 `@Core` 的 Log4j 日志。

## 相关入口

- [版本与版本设置](Versions.md)
- [启动入口](Launcher.md)
- [微软账号登录](MicrosoftAuth.md)
- [日志格式与异常](../plugin/components/Log4jAndErrors.md)
- [命名规则](../naming-conventions.md)
- [贡献指南](../contributing.md)
- [文档索引](../README.md)
- [仓库根 README](../../README.md)
