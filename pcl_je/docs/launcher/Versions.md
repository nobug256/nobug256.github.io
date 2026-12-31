# 版本扫描、版本隔离与版本设置

`org.pcl_je.launcherMc` 中与「有哪些版本、每个版本怎么隔离、每个版本怎么设置」相关的 API：`getVersionList`、`VersionInfo`、`PclVersionConfig`、`detectIsolatedGameDir`、`resolveGameDir`、`VersionSettings`。

- 源码：[Launcher.kt](../../shared/src/commonMain/kotlin/org/pcl_je/launcherMc/Launcher.kt)、[PclVersionConfig.kt](../../shared/src/commonMain/kotlin/org/pcl_je/launcherMc/PclVersionConfig.kt)
- 启动入口：[Launcher.md](Launcher.md)
- 日志规范：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
- 返回 [启动器文档引导](README.md)

## 目录

1. [快速开始](#快速开始)
2. [可启动判定](#可启动判定)
3. [getVersionList](#getversionlist)
4. [PCL 版本配置（config.v1.yml）](#pcl-版本配置configv1yml)
5. [版本隔离](#版本隔离)
6. [版本设置](#版本设置)
7. [库与资源如何按版本区分](#库与资源如何按版本区分)
8. [常见问题](#常见问题)

---

## 快速开始

```kotlin
import org.pcl_je.launcherMc.*

val gameRoot = File("D:/Desktop/.minecraft")
val versionsDir = File(gameRoot, "versions")

// 1. 找出所有可启动版本（<版本名>.json + <版本名>.jar）
val versions = getVersionList(versionsDir)
versions.forEach { logger.info("可启动版本：" + it.id + "，type=" + it.type + "，隔离=" + it.isolatedGameDir) }

// 2. 修改某个版本的设置（写到 versions/<版本名>/settings.json）
val settings = updateVersionSettings(versionsDir, "BC-26.3") { old ->
    old.copy(minMemoryMb = 1024, maxMemoryMb = 6144, width = 1280, height = 720)
}

// 3. 版本隔离：版本文件夹里有 mods / options.txt 就自动用它当游戏目录
val version = versions.first()
val gameDir = resolveGameDir(versionsDir, version.dir, settings)

// 4. 读取 PCL 写入的 versions/<版本名>/PCL/config.v1.yml（没有则为 null）
val pcl = version.pclConfig
logger.info("PCL 信息：" + (pcl?.info ?: "<无配置>") + "，Fabric=" + (pcl?.versionFabric ?: "<无>"))
```

---

## 可启动判定

规则只有一条：**文件夹名即版本 id，文件夹内同时存在 `<id>.json` 与 `<id>.jar`**，并且 JSON 能解析成对象。

```kotlin
fun isLaunchableVersionDir(dir: File): Boolean
```

| 情况 | 结果 | 日志 |
| --- | --- | --- |
| `versions/1.21.1/1.21.1.json` + `1.21.1.jar` 齐全 | ✅ 可启动 | `DEBUG` 识别到可启动版本 |
| 只有 JSON 或只有 jar | ❌ 跳过 | `DEBUG` 打印 `json存在=…，jar存在=…` |
| 文件名和文件夹名不一致（如文件夹 `bc` 里是 `BC-26.3.json`） | ❌ 跳过 | 同上 |
| JSON 语法错误 / 根不是对象 | ❌ 跳过 | `WARN` 版本 JSON 解析失败 |
| 空文件夹（PCL 的 `natives`、只有配置没有 jar 的目录） | ❌ 跳过 | `DEBUG` |

> [!NOTE]
> `PCL/config.v1.yml` 不参与可启动判定：只有 PCL 配置、缺少 `<id>.json` / `<id>.jar` 的文件夹仍然不可启动，但用 `onlyLaunchable = false` 扫描时 [VersionInfo.pclConfig](#pcl-版本配置configv1yml) 照样会被解析出来。

`VersionInfo` 字段：

```kotlin
data class VersionInfo(
    val id: String,                 // 文件夹名
    val dir: File,                  // versions/<id>
    val jsonFile: File,             // versions/<id>/<id>.json
    val jarFile: File,              // versions/<id>/<id>.jar
    val launchable: Boolean,        // json 可解析 + jar 存在
    val type: String? = null,       // JSON 的 type（release / snapshot …）
    val inheritsFrom: String? = null,
    val mainClass: String? = null,
    val lastModified: Long = 0L,    // 文件夹修改时间
    val isolatedGameDir: Boolean = false, // 是否像 PCL 一样做了版本隔离
    val pclConfigFile: File = pclVersionConfigFile(dir), // versions/<id>/PCL/config.v1.yml
    val pclConfig: PclVersionConfig? = null  // 解析后的 PCL 版本配置，没有文件/为空时为 null
)
```

> [!NOTE]
> `launchable` 与 `isolatedGameDir` 在扫描时就计算好；`type` / `inheritsFrom` / `mainClass` 来自版本 JSON 顶层字段，缺失为 `null`；`pclConfig` 在扫描时读取 `PCL/config.v1.yml`，文件不存在或没有任何有效 key 时为 `null`。
>
> `VersionInfo` 还提供 `hasPclConfig` 与每个 PCL key 的顶层快捷属性（`pclState`、`pclInfo`、`pclVersionFabric` …），见 [PCL 版本配置](#pcl-版本配置configv1yml)。

---

## getVersionList

```kotlin
fun getVersionList(versionsDir: File, onlyLaunchable: Boolean = true): List<VersionInfo>
fun getVersion(versionsDir: File, versionId: String): VersionInfo?
```

| 参数 / 行为 | 说明 |
| --- | --- |
| `onlyLaunchable = true`（默认） | 只返回可启动版本，适合直接喂给版本选择界面 |
| `onlyLaunchable = false` | 返回 `versions/` 下全部子文件夹，用 `launchable` 区分；适合「显示所有实例并标灰不可启动项」 |
| 排序 | 按文件夹名小写升序，结果稳定可复现 |
| `versionsDir` 不存在 | `WARN` 日志并返回空列表 |
| `getVersion` | 取单个版本信息（不要求可启动）；文件夹不存在返回 `null` 并打 `WARN` |

---

## 版本隔离

版本隔离决定游戏从哪个目录读 `mods` / `saves` / `options.txt`（也就是游戏参数 `--gameDir`）。

```kotlin
fun detectIsolatedGameDir(versionDir: File): Boolean
fun resolveGameDir(versionsDir: File, versionDir: File, settings: VersionSettings = VersionSettings()): File
```

判定标记（版本文件夹里出现任一即视为独立游戏目录）：

`mods` · `saves` · `options.txt` · `servers.dat` · `config` · `screenshots` · `resourcepacks` · `shaderpacks`

解析优先级（`resolveGameDir`）：

| 顺序 | 条件 | 结果 |
| --- | --- | --- |
| 1 | `settings.gameDir` 非空 | 直接用该目录 |
| 2 | `settings.isolateGameDir` 非 `null` | `true` → 版本文件夹；`false` → `versions/` 的上一级 |
| 3 | 自动探测 | 有标记 → 版本文件夹；没有 → `versions/` 的上一级（根 `.minecraft`） |

> [!WARNING]
> 没做版本隔离时，根目录 `.minecraft/mods` 里的模组会被所有版本一起加载。例如根目录留着一个 `fabric-api-0.115.0+1.21.1.jar`，启动 26.3 时 Fabric 会报 `fabric-api 0.115.0+1.21.1 {depends minecraft @ [>=1.21- <1.21.2-]}` 冲突。看到这种「26.3 加载了 1.21.1 的东西」的日志，先检查 `gameDir` 是不是被解析到了根目录。

---

## PCL 版本配置（config.v1.yml）

PCL2 会把每个版本的识别结果写到 `versions/<版本名>/PCL/config.v1.yml`。`getVersionList` / `getVersion` 扫描时会顺带解析它，放进 `VersionInfo.pclConfig`。

```kotlin
const val PCL_VERSION_CONFIG_DIR_NAME = "PCL"
const val PCL_VERSION_CONFIG_FILE_NAME = "config.v1.yml"

fun pclVersionConfigFile(versionDir: File): File       // versions/<id>/PCL/config.v1.yml
fun loadPclVersionConfig(versionDir: File): PclVersionConfig?  // 文件不存在 / 解析为空 → null
fun parsePclYaml(text: String): Map<String, String>     // 扁平 YAML → key/value 原始标量
```

### 字段与 key 对照

| yml key | `PclVersionConfig` 字段 | 类型 | 说明 |
| --- | --- | --- | --- |
| `State` | `state` | `Int?` | 版本状态码（PCL 内部用，9 = 已安装正式版等） |
| `Info` | `info` | `String` | 版本描述，如 `正式版 26.3, Fabric 0.20.1` |
| `Logo` | `logo` | `String` | 版本图标（PCL 里通常是 `pack://…` 资源地址） |
| `ReleaseTime` | `releaseTime` | `String` | 发布时间，形如 `2026-09-15 19:23` |
| `VersionFabric` | `versionFabric` | `String` | Fabric Loader 版本 |
| `VersionLegacyFabric` | `versionLegacyFabric` | `String` | Legacy Fabric 版本 |
| `VersionQuilt` | `versionQuilt` | `String` | Quilt 版本 |
| `VersionLabyMod` | `versionLabyMod` | `String` | LabyMod 版本 |
| `VersionOptiFine` | `versionOptiFine` | `String` | OptiFine 版本 |
| `VersionLiteLoader` | `versionLiteLoader` | `String` | LiteLoader 版本；PCL 写 `false` 时归一成空串 |
| `VersionForge` | `versionForge` | `String` | Forge 版本 |
| `VersionNeoForge` | `versionNeoForge` | `String` | NeoForge 版本 |
| `VersionCleanroom` | `versionCleanroom` | `String` | Cleanroom 版本 |
| `VersionVanillaName` | `versionVanillaName` | `String` | 原版版本名，如 `26.3` |
| `VersionVanilla` | `versionVanilla` | `String` | 原版完整版本号，如 `26.3.0` |
| `VersionArgumentIndieV2` | `versionArgumentIndieV2` | `Boolean` | 是否使用新版（V2）版本独立参数 |
| `VersionLaunchCount` | `versionLaunchCount` | `Int` | 启动次数统计 |
| 其它未知 key | `extra` | `Map<String, String>` | 原样保留，兼容 PCL 后续新增字段 |

`VersionInfo` 上的顶层快捷访问：`pclState`、`pclInfo`、`pclLogo`、`pclReleaseTime`、`pclVersionFabric`、`pclVersionLegacyFabric`、`pclVersionQuilt`、`pclVersionLabyMod`、`pclVersionOptiFine`、`pclVersionLiteLoader`、`pclVersionForge`、`pclVersionNeoForge`、`pclVersionCleanroom`、`pclVersionVanillaName`、`pclVersionVanilla`、`pclVersionArgumentIndieV2`、`pclVersionLaunchCount`（配置缺失时均为 `null`），以及 `hasPclConfig`。

### 示例文件

```yaml
State: 9
Info: '正式版 26.3, Fabric 0.20.1'
Logo: pack://application:,,,/Plain Craft Launcher 2;component/Images/Blocks/Fabric.png
ReleaseTime: 2026-09-15 19:23
VersionFabric: 0.20.1
VersionLegacyFabric: ''
VersionQuilt: ''
VersionLabyMod: ''
VersionOptiFine: ''
VersionLiteLoader: false
VersionForge: ''
VersionNeoForge: ''
VersionCleanroom: ''
VersionVanillaName: 26.3
VersionVanilla: 26.3.0
VersionArgumentIndieV2: true
VersionLaunchCount: 38
```

### 解析规则

- 不引入 YAML 依赖，按 PCL 的扁平格式逐行解析（只取顶层 `Key: Value`）。
- 支持 UTF-8 BOM、空行、`#` 注释行、行尾 ` # 注释`；缩进的子层级行直接跳过。
- 单引号字符串按 YAML 规则还原 `''` → `'`；双引号字符串处理 `\"`、`\\`、`\n`、`\t`、`\r`。
- 普通标量 `~` / `null` 归一成空串；`true` / `false` 在布尔字段上按布尔解析。
- 文件缺失、读取失败、或没有任何有效 key（只有注释/空行）→ `pclConfig = null`，不影响其他字段。
- 解析成功时打 `DEBUG` 日志（info / fabric / forge / neoforge / vanilla / launchCount）；文件存在但解析为空时打 `WARN`。

```kotlin
val info = getVersionList(versionsDir).first { it.id == "BC-26.3" }
if (info.hasPclConfig) {
    val cfg = info.pclConfig!!
    logger.info(cfg.info + "，Fabric=" + cfg.versionFabric + "，启动次数=" + cfg.versionLaunchCount)
}
// 或者用快捷属性
logger.info("原版：" + info.pclVersionVanilla + "，Fabric：" + info.pclVersionFabric)
```

---

## 版本设置

每个版本一份设置，保存在 `versions/<版本名>/settings.json`（文件名常量 `VERSION_SETTINGS_FILE_NAME = "settings.json"`，路径函数 `versionSettingsFile(versionDir)`）。

```kotlin
data class VersionSettings(
    val minMemoryMb: Int = 1024,
    val maxMemoryMb: Int = 4096,
    val javaPath: String = "",          // 空 = 自动选择
    val width: Int? = null,
    val height: Int? = null,
    val fullscreen: Boolean = false,
    val gameDir: String = "",           // 空 = 走版本隔离判定
    val isolateGameDir: Boolean? = null,// null = 自动
    val jvmArgs: List<String> = emptyList(),
    val gameArgs: List<String> = emptyList()
)
```

### 读写 API

```kotlin
fun loadVersionSettings(versionDir: File): VersionSettings
fun saveVersionSettings(versionDir: File, settings: VersionSettings): File
fun updateVersionSettings(versionDir: File, transform: (VersionSettings) -> VersionSettings): VersionSettings
fun updateVersionSettings(versionsDir: File, versionId: String, transform: (VersionSettings) -> VersionSettings): VersionSettings
```

| 函数 | 行为 |
| --- | --- |
| `loadVersionSettings` | 文件不存在 → 默认值（`DEBUG` 日志）；JSON 损坏 → `WARN` 并回退默认值 |
| `saveVersionSettings` | 先 `normalized()` 再美化写入（UTF-8），返回写入的文件，并打 `INFO` 日志 |
| `updateVersionSettings(versionDir, …)` | 读取 → 应用 `transform` → 写入，返回修改后的设置 |
| `updateVersionSettings(versionsDir, versionId, …)` | 同上，先按 id 定位文件夹；文件夹不存在时打 `ERROR` 并抛 `IllegalArgumentException` |

### `normalized()` 规则

| 字段 | 修正 |
| --- | --- |
| `maxMemoryMb` | 下限 128 |
| `minMemoryMb` | 夹在 `128..maxMemoryMb` 之间（设置 9000/8192 会被收成 8192/8192） |
| `width` / `height` | `<= 0` 视为 `null`（不传分辨率） |
| `javaPath` / `gameDir` | 去首尾空白 |
| `jvmArgs` / `gameArgs` | 逐项去空白并丢弃空字符串 |

### settings.json 示例

```json
{
  "minMemoryMb": 1024,
  "maxMemoryMb": 6144,
  "javaPath": "",
  "width": 1280,
  "height": 720,
  "fullscreen": false,
  "gameDir": "",
  "isolateGameDir": true,
  "jvmArgs": ["-XX:+UseG1GC"],
  "gameArgs": []
}
```

> [!TIP]
> 手写 `settings.json` 时可以省略任意字段（缺失按默认值处理）；`isolateGameDir` 省略表示自动判定。

---

## 库与资源如何按版本区分

- **libraries**：只读取**本版本 JSON**（`inheritsFrom` 递归合并后）的 `libraries` 数组；路径优先用 `downloads.artifact.path`（旧格式 natives 用 `downloads.classifiers[classifier].path`），否则按 Maven 坐标拼 `libraries/<group>/<artifact>/<version>/<artifact>-<version>[-<classifier>].jar`。共享的 `libraries/` 目录里，不同版本的同名库（`fabric-loader/0.16.14` 与 `0.20.1`）不会互相串用。
- **natives**：只取本版本 JSON 里匹配当前系统与 CPU 架构的 classifier（`natives-windows` / `-x86` / `-32` / `-arm64`），平铺解压到 `<版本目录>/natives`，每次启动前清空旧文件。
- **assets**：资源索引 id 取版本 JSON 的 `assets` 或 `assetIndex.id`（例如 26.3 → `34`，1.21.1 → `17`）；资源目录优先用版本自带的 `versions/<id>/assets`（存在 `indexes/` 时），否则用根 `.minecraft/assets`。索引文件缺失会打 `WARN`。
- **客户端 jar**：`versions/<id>/<文件夹名>.jar` → `<json id>.jar` → `<clientVersion>.jar` 依次尝试，也可以用 `clientJar` 参数直接指定。

---

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `getVersionList` 返回空 | `versionsDir` 写错，或文件夹里没有同名 `.json` + `.jar` | 对照上表「可启动判定」；用 `onlyLaunchable = false` 看全部文件夹与日志 |
| 某个版本不出现在列表里 | JSON 损坏 / 只有 JSON 没 jar | 看 `@Core` 的 `WARN` / `DEBUG` 日志 |
| 26.3 启动了却报 1.21.1 模组冲突 | 版本没隔离，根目录 `mods` 被一起加载 | 检查 `isolateGameDir` / `gameDir`，或把该版本的模组放进版本文件夹 |
| 设置改了不生效 | 改了内存但调用时显式传了 `maxMemoryMb` 等参数（显式参数优先） | 去掉显式参数，或改调用处的值 |
| `updateVersionSettings(versionsDir, id, …)` 抛异常 | 版本文件夹不存在 | 先用 `getVersion` 确认 id |
| settings.json 写坏了 | 解析失败回退默认值并打 `WARN` | 修复 JSON 或删除文件让它重建 |
| `pclConfig` 是 `null` | 版本文件夹下没有 `PCL/config.v1.yml`，或文件只有注释/空行 | 确认路径是 `versions/<id>/PCL/config.v1.yml`；看 `@Core` 的 `WARN` / `DEBUG` 日志 |
| PCL 里没装的加载器在配置里是 `''` / `false` | PCL 用空串表示未安装 | `versionFabric` 等字段为空串即表示未安装，`versionLiteLoader` 的 `false` 已归一成空串 |

## 相关

- 启动入口与 Java 选择：[Launcher.md](Launcher.md)
- 微软账号登录：[MicrosoftAuth.md](MicrosoftAuth.md)
- 版本 JSON 数据结构：[Minecraft Wiki · Client.json](https://minecraft.wiki/w/Client.json)
