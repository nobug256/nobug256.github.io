# 启动入口：`launchMc` 与 `launchMcFromJson`

`org.pcl_je.launcherMc` 的两个阻塞式启动函数：`launchMc` 直接拼命令行启动，`launchMcFromJson` 读取版本 JSON + 版本设置后交给 `launchMc`；以及配套的 Java 运行时选择、版本 JSON 合并、参数处理。

- 源码：[Launcher.kt](../../shared/src/commonMain/kotlin/org/pcl_je/launcherMc/Launcher.kt)（第一、七之二、八、九、十、十一节）
- 版本与设置：[Versions.md](Versions.md)
- 账号登录：[MicrosoftAuth.md](MicrosoftAuth.md)
- 日志规范：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
- 返回 [启动器文档引导](README.md)

## 目录

1. [快速开始](#快速开始)
2. [`launchMcFromJson`](#launchmcfromjson)
3. [`launchMc`](#launchmc)
4. [Java 运行时选择](#java-运行时选择)
5. [版本 JSON 继承合并](#版本-json-继承合并)
6. [参数与变量替换](#参数与变量替换)
7. [natives 解压与参数归一化](#natives-解压与参数归一化)
8. [日志](#日志)
9. [常见问题](#常见问题)

---

## 快速开始

```kotlin
import org.pcl_je.launcherMc.*

val gameRoot = File("D:/Desktop/.minecraft")
val versionsDir = File(gameRoot, "versions")
val version = getVersion(versionsDir, "BC-26.3") ?: error("版本不存在")

// 离线启动
val exitCode = launchMcFromJson(
    versionsDir = versionsDir,
    libDir = File(gameRoot, "libraries"),
    jsonFile = version.jsonFile,
    playerName = "Steve"
)

// 正版启动（loginMicrosoft 会阻塞到用户在浏览器完成授权）
val account = loginMicrosoft { code -> println(code.message) }
val exitCode2 = launchMcFromJson(
    versionsDir = versionsDir,
    libDir = File(gameRoot, "libraries"),
    jsonFile = version.jsonFile,
    account = account
)
```

> [!IMPORTANT]
> 两个启动函数都是**阻塞**的：一直等到游戏进程退出才返回退出码。在 Compose 界面里请放到 `Dispatchers.IO` 或独立线程调用，不要占用主线程。

---

## `launchMcFromJson`

```kotlin
fun launchMcFromJson(
    versionsDir: File, libDir: File, jsonFile: File,
    playerName: String = "", uuid: String = "", accessToken: String = "",
    clientId: String = "", xuid: String = "", userType: String = "msa",
    versionType: String = "release", account: MicrosoftAccount? = null,
    settings: VersionSettings? = null,
    gameDir: File? = null, assetsDir: File? = null,
    nativesDir: File = File(jsonFile.parentFile, "natives"), clientJar: File? = null,
    launcherName: String = "KotlinLauncher", launcherVersion: String = "0.0.1-alpha-2",
    javaExecutable: String? = null, javaHome: String? = null,
    minMemoryMb: Int? = null, maxMemoryMb: Int? = null,
    width: Int? = null, height: Int? = null, fullscreen: Boolean? = null, demoMode: Boolean = false,
    quickPlayPath: String = "", quickPlaySingleplayer: String = "",
    quickPlayMultiplayer: String = "", quickPlayRealms: String = "",
    extraJvmArgs: List<String> = emptyList(), extraGameArgs: List<String> = emptyList(),
    inheritIO: Boolean = true, timeout: Long? = null
): Int
```

### 参数说明

| 分组 | 参数 | 说明 |
| --- | --- | --- |
| 必填 | `versionsDir` | `<gameRoot>/versions`，用于解析 `inheritsFrom`、默认路径与游戏根目录 |
| 必填 | `libDir` | `<gameRoot>/libraries`，共享库目录（按版本坐标寻址） |
| 必填 | `jsonFile` | `versions/<id>/<id>.json`，不存在会抛 `IllegalArgumentException` |
| 账号 | `playerName` / `uuid` / `accessToken` | 手动提供；全空时退化为离线账号（令牌 `"0"`，UUID 由 `offlineUuid(playerName)` 推导） |
| 账号 | `account` | `loginMicrosoft` 的返回值，传了它就用它覆盖上面几项与 `xuid` / `userType` |
| 账号 | `clientId` / `xuid` / `userType` / `versionType` | 透传给游戏的 `--clientId` / `--xuid` / `--userType` / `--versionType` |
| 设置 | `settings` | `null` 时自动读取 `versions/<版本名>/settings.json` |
| 目录 | `gameDir` | `null` 走版本隔离判定（见 [Versions · 版本隔离](Versions.md#版本隔离)） |
| 目录 | `assetsDir` | `null` 时优先 `versions/<id>/assets`（有 `indexes/`），否则 `<gameRoot>/assets` |
| 目录 | `nativesDir` | 默认 `versions/<id>/natives`，每次启动前清空 |
| 目录 | `clientJar` | 默认按 `<文件夹名>.jar` → `<json id>.jar` → `<clientVersion>.jar` 查找 |
| 标识 | `launcherName` / `launcherVersion` | 填进 `launcher_name` / `launcher_version` 变量与 `-Dminecraft.launcher.*` |
| Java | `javaExecutable` / `javaHome` | 显式指定；两者都空则按 JSON 的 `javaVersion.majorVersion` 自动选 |
| 内存 | `minMemoryMb` / `maxMemoryMb` | `null` 用版本设置；`min` 下限 128、`max` 不小于 `min` |
| 窗口 | `width` / `height` / `fullscreen` | `null` 用版本设置；分辨率需要宽高都非空才会启用 `has_custom_resolution` |
| 快速游玩 | `quickPlayPath` / `quickPlaySingleplayer` / `quickPlayMultiplayer` / `quickPlayRealms` | 非空时打开对应的 `has_quick_plays_support` / `is_quick_play_*` 特性开关 |
| 扩展 | `extraJvmArgs` / `extraGameArgs` | 追加在版本设置参数之后 |
| 进程 | `inheritIO` / `timeout` | `inheritIO = true` 时游戏输出直接接管控制台；`timeout` 到期强杀并等待 |

### 优先级

- 内存 / 窗口 / 全屏 / Java：**显式非 null 参数** > `settings.json` > 内置默认值。
- JVM 参数顺序：`logging` 参数 → JSON 的 `arguments.jvm`（去掉自带 `-cp`、natives 路径归一化）→ `settings.jvmArgs` → `extraJvmArgs`。
- 游戏参数顺序：JSON 的 `arguments.game`（或 `minecraftArguments`）→ `settings.gameArgs` → `extraGameArgs`。
- 主类、资源索引、变量表都来自**合并后的版本 JSON**。

### 实现流程

1. 读 `settings.json`（或 `settings` 参数）并 `normalized()`；
2. 解析游戏目录 / 资源目录（版本隔离判定）；
3. 解析账号（`account` 优先，其次手动参数，最后离线）；
4. `resolveVersionJson` 合并 `inheritsFrom`，取 `id` / `mainClass` / `assets` / `clientVersion`，检查资源索引是否存在；
5. 按 `javaVersion.majorVersion` 调 `resolveJavaExecutable` 选 Java；
6. 遍历 `libraries`：规则过滤（`rules` 的 os / arch / features）→ 普通库进 classpath、natives 库进 natives 列表（只取匹配架构的）；
7. 定位客户端 jar，清空并解压 natives；
8. 填变量表 → 解析 `arguments.jvm` / `arguments.game` → 归一化 natives 子目录参数 → 处理 `logging` 客户端配置；
9. 调 `launchMc` 启动并返回退出码。

---

## `launchMc`

底层函数：不做版本 JSON 解析，所有信息由参数给出（`launchMcFromJson` 最终也是调它）。

```kotlin
fun launchMc(
    javaExecutable: String = "java", javaHome: String? = null,
    minMemoryMb: Int = 1024, maxMemoryMb: Int = 4096,
    useG1GC: Boolean = true, gcThreads: Int? = null,
    extraJvmArgs: List<String> = emptyList(),
    nativesDirectory: File, jnaTmpDir: File? = null,
    lwjglExtractPath: File? = null, nettyWorkDir: File? = null,
    extraSystemProperties: Map<String, String> = emptyMap(),
    classpath: List<File>, mainClass: String = "net.minecraft.client.main.Main",
    gameDirectory: File, assetsDirectory: File, assetsIndex: String? = null,
    username: String, versionName: String, uuid: String, accessToken: String,
    userType: String = "msa", userProperties: String? = null,
    width: Int? = null, height: Int? = null, fullscreen: Boolean = false, demoMode: Boolean = false,
    quickPlaySingleplayer: String? = null, quickPlayMultiplayer: String? = null,
    quickPlayRealms: String? = null, serverAddress: String? = null, serverPort: Int? = null,
    javaAgents: List<File> = emptyList(), extraGameArgs: List<String> = emptyList(),
    workingDirectory: File? = null, redirectErrorStream: Boolean = true,
    inheritIO: Boolean = false, environment: Map<String, String> = emptyMap(),
    timeout: Long? = null, timeoutUnit: TimeUnit = TimeUnit.MILLISECONDS,
    destroyOnTimeout: Boolean = true, skipGameArgs: Boolean = false
): Int
```

| 分组 | 行为 |
| --- | --- |
| Java 路径 | `javaHome != null` 时取 `<javaHome>/bin/java(.exe)`；否则直接用 `javaExecutable` |
| JVM 参数 | `-Xms` / `-Xmx`、`-XX:+UseG1GC`、`-XX:ParallelGCThreads`、`-Djava.library.path`、`-Dorg.lwjgl.librarypath`、jna/lwjgl/netty 目录、`extraSystemProperties`、`-javaagent:`、`extraJvmArgs`、`-cp <classpath>`、主类 |
| 游戏参数 | `skipGameArgs = false`（默认）时自动拼 `--username` / `--version` / `--gameDir` / `--assetsDir` / `--uuid` / `--accessToken` / `--userType` / 窗口 / quickPlay / `--server` / `--port`，再追加 `extraGameArgs`；`launchMcFromJson` 走 `skipGameArgs = true`，游戏参数完全来自 JSON |
| 进程 | `workingDirectory` 默认 `gameDirectory`；`inheritIO` 为 true 用 `ProcessBuilder.inheritIO()`，否则 `redirectErrorStream`；`environment` 追加环境变量 |
| 等待 | 无 `timeout` 一直 `waitFor()`；有 `timeout` 超时后按 `destroyOnTimeout` 决定是否 `destroyForcibly()`，最后返回退出码 |

> [!TIP]
> 单独调用 `launchMc` 时记得自己传 `nativesDirectory`（原生库目录）、`classpath`（含客户端 jar）与 `assetsDirectory`；如果只是想按版本 JSON 启动，用 `launchMcFromJson` 更省事。

---

## Java 运行时选择

```kotlin
fun parseJavaMajorVersion(version: String): Int?      // internal，单测可见
fun probeJavaMajorVersion(javaExecutable: String): Int?
fun probeJavaCandidate(path: String): Int?
fun resolveJavaExecutable(gameRoot: File, requiredMajor: Int?, settings: VersionSettings = VersionSettings(), explicit: String? = null): String
```

| 函数 | 说明 |
| --- | --- |
| `parseJavaMajorVersion` | 把 `"1.8.0_451"` → `8`、`"21.0.3"` → `21`、`"25-ea+37"` → `25`，解析不出返回 `null` |
| `probeJavaMajorVersion` | 跑 `<exe> -version`，用正则取 `version "…"` 再解析；最多等 5 秒，失败返回 `null` |
| `probeJavaCandidate` | 绝对路径时优先读 JDK/JRE 的 `release` 文件（`JAVA_VERSION="25"`），读不到再跑 `-version` |
| `resolveJavaExecutable` | 决定最终用哪个 java，见下表 |

`resolveJavaExecutable` 的选择规则：

| 情况 | 结果 |
| --- | --- |
| 调用方传了 `javaExecutable` / `javaHome`，或 `settings.javaPath` 非空 | 直接用；与 `requiredMajor` 不符只打 `WARN` |
| 未指定 | 按顺序探测候选，取**第一个大版本匹配** `requiredMajor` 的：当前 JVM（`java.home`）→ `JAVA_HOME` → `<gameRoot>/jre`、`<gameRoot>/runtime` 下的各目录 → PATH 里的 `java` → 各磁盘常见 JDK 目录（Java / Eclipse Adoptium / Microsoft / Zulu / BellSoft / Amazon Corretto / Azul / Temurin） |
| `requiredMajor == null`（JSON 没写 `javaVersion`） | 用候选列表第一个 |
| 一个都不匹配 | `WARN` 后回退到候选列表第一个 |

> [!WARNING]
> 版本要求的 Java 太低会直接让模组解析失败。例如 26.3 的模组依赖 `java @ [>=25]`，用 Java 21 启动会看到 `HARD_DEP … depends java @ [>=25]` 然后 `Mod resolution failed`。日志里 `@Core` 的 `Java 已选定 path=…，版本要求 major=…` 一行可以确认选到了哪个 java。

---

## 版本 JSON 继承合并

```kotlin
// 内部函数，由 launchMcFromJson 调用
resolveVersionJson(versionsDir, jsonFile)   // 递归合并 inheritsFrom，最多 8 层
```

- `libraries`：父在前、子在后；按 `name` 去重（**子版本覆盖父版本同名库**），适合 Forge / Fabric / NeoForge 的「补丁版本 JSON」。
- `arguments`：`jvm` / `game` 等数组拼接（父在前、子在后），非数组字段子覆盖父。
- 其他字段（`mainClass` / `assets` / `assetIndex` / `logging` / `id` …）：子版本有就覆盖，没有沿用父版本。
- 父 JSON 不存在时打 `WARN` 并按「无继承」处理；`inheritsFrom` 字段本身不会留在合并结果里。

---

## 参数与变量替换

`arguments.jvm` / `arguments.game` 里支持三类元素：

| 元素 | 处理 |
| --- | --- |
| 字符串 | 做变量替换后原样加入参数表 |
| `{ "rules": [...], "value": "..." }` | 规则匹配才加入 |
| `{ "rules": [...], "value": ["...", "..."] }` | 规则匹配后逐项加入 |

规则（`Rule` / `OsRule`）：`os.name`（`windows` / `osx` / `linux`）、`os.arch`（`x86_64` / `x86` / `arm64`）、`features`（`is_demo_user`、`has_custom_resolution`、`has_quick_plays_support`、`is_quick_play_singleplayer` / `-multiplayer` / `-realms`）；按顺序求值，最后匹配的 `action` 决定去留。

可用变量：

| 变量 | 值 |
| --- | --- |
| `auth_player_name` / `auth_uuid` / `auth_access_token` / `auth_xuid` / `auth_session` | 账号信息（离线令牌 `0`，`auth_session` 形如 `token:<token>:<uuid>`） |
| `clientid` / `user_type` / `user_properties` / `version_type` | 认证与版本类型（`user_properties` 固定 `{}`） |
| `version_name` / `game_directory` / `assets_root` / `assets_index_name` | 合并后 JSON 的 `clientVersion`、解析后的游戏目录与资源目录、资源索引 id |
| `natives_directory` / `library_directory` / `classpath` / `classpath_separator` | 目录与类路径 |
| `launcher_name` / `launcher_version` | 启动器标识 |
| `resolution_width` / `resolution_height` | 窗口宽高（未设置时 `854` / `480`） |
| `quickPlayPath` / `quickPlaySingleplayer` / `quickPlayMultiplayer` / `quickPlayRealms` | 快速游玩参数 |

兼容旧版本：`arguments` 缺失时读 `minecraftArguments` 字符串，按空格切开后做变量替换。

---

## natives 解压与参数归一化

- 只解压匹配当前系统与架构的 natives jar：`natives-windows` / `natives-linux` / `natives-macos` → x86_64；`-x86` / `-32` → x86；`-arm64` → arm64。旧格式 `"natives": { "windows": "natives-windows-${arch}" }` 会用 `32` / `64` 替换 `${arch}`。
- 每个 jar 里的 `.so` / `.dll` / `.dylib` / `.jnilib` 平铺解压到 `nativesDir`（跳过 `META-INF/`），解压前清空目录。
- 新版 JSON 会把路径写成 `-Djava.library.path=${natives_directory}/java`、`-Djna.tmpdir=…/jna`、`-Dorg.lwjgl.system.SharedLibraryExtractPath=…/lwjgl`、`-Dio.netty.native.workdir=…/netty`。启动器会：
  - 把 `nativesDir` 追加到 `-Djava.library.path` 最前面（避免平铺解压的原生库找不到）；
  - 预先创建 `jna.tmpdir` / lwjgl 解压目录 / netty workdir。

---

## 日志

统一用 Apache Log4j，Logger 名 `Core`，格式 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message`（见 [Log4jAndErrors](../plugin/components/Log4jAndErrors.md)）。

| 级别 | 事件 | 示例片段 |
| --- | --- | --- |
| `INFO` | 启动开始、Java 选定、库收集完成、natives 解压完成、进程启动 / 退出 | `Java 已选定 path=…，版本要求 major=25`、`Minecraft 进程已退出 exitCode=0` |
| `DEBUG` | 目录解析、版本 JSON 解析、资源索引、客户端 jar、参数数量 | `目录解析完成 versionDir=…，gameDir=…，版本隔离=true` |
| `TRACE` | 规则匹配、变量替换、库路径、参数解析细节 | `计算库文件路径 name=… -> …` |
| `WARN` | 资源索引缺失、classpath 有缺失库、Java 版本不匹配、父 JSON 缺失、log 配置下载失败、超时 | `没有找到符合版本要求（Java 25）的 Java，回退到 …` |
| `ERROR` | 客户端 jar 不存在、版本文件夹不存在、进程相关失败 | `客户端 jar 不存在 path=…` |

---

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 闪退，日志里 `Mod resolution failed` / `depends java @ [>=25]` | 选到了版本不匹配的 Java | 看 `Java 已选定 path=…`；在 `settings.json` 写 `javaPath` 或安装对应 JDK |
| 报 `fabric-api …+1.21.1` 之类跨版本模组冲突 | 没做版本隔离，读了根目录 `mods` | 参考 [Versions · 版本隔离](Versions.md#版本隔离) |
| 游戏能启动但没声音 / 缺语言 | 资源索引文件缺失 | 查 `WARN 资源索引不存在`，补 `assets/indexes/<id>.json` |
| `ClassNotFoundException` / 模组加载失败 | classpath 缺库 | 查 `WARN classpath 中有 N 个文件不存在`，对照 `libraries/` 下载缺失库 |
| `UnsatisfiedLinkError` / lwjgl 加载失败 | 原生库缺失或架构不匹配 | 查 `natives 解压完成 dir=…，jarCount=…`；确认 `libraries/` 里有对应 `natives-<os>` jar |
| `IllegalArgumentException: 版本 JSON 不存在` | `jsonFile` 传错 | 用 `getVersion(versionsDir, id)?.jsonFile` |
| 启动后很快返回退出码 1 | 版本 JSON 缺字段、Java 起不来或模组冲突 | 开 `inheritIO = true` 看游戏输出，或看游戏自己的 `logs/latest.log` |
| 界面卡住 | 调用了阻塞的启动函数 | 放到 `Dispatchers.IO` / 独立线程 |

## 相关

- 版本扫描与设置：[Versions.md](Versions.md)
- 微软账号登录：[MicrosoftAuth.md](MicrosoftAuth.md)
- 日志与异常：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
