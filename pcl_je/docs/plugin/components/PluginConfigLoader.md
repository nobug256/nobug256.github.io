# `PluginConfigLoader` 与 `PluginLoadConfig`

`org.pcl_je.plugin.loader`（仅在 JVM 侧）中的加载配置与解析器。它负责从「显式路径 → 系统属性 → 当前工作目录的 `plugins.json` → classpath 资源 `plugins.json` → 默认值」找到并解析配置。

- 源码：[PluginLoadConfig.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PluginLoadConfig.kt)
- 源码：[PluginConfigLoader.kt](../../../shared/src/jvmMain/kotlin/org/pcl_je/plugin/loader/PluginConfigLoader.kt)

## 目录

1. [`PluginLoadConfig`](#pluginloadconfig)
2. [`PluginConfigLoader.load`](#pluginconfigloaderload)
3. [`parse` 与 `parseFile`](#parse-与-parsefile)
4. [配置文件查找顺序](#配置文件查找顺序)
5. [JSON 解析规则](#json-解析规则)
6. [示例配置](#示例配置)

---

## `PluginLoadConfig`

```kotlin
data class PluginLoadConfig(
    val scanClasspath: Boolean = true,
    val scanPackages: List<String> = listOf("org.pcl_je"),
    val pluginDirectories: List<String> = listOf("plugins"),
    val explicitPlugins: List<String> = emptyList(),
    val disabledPlugins: List<String> = emptyList(),
    val discoverContributions: Boolean = true,
    val pluginDataDirectory: String = "plugin-data",
    val failOnError: Boolean = false
)
```

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `scanClasspath` | `true` | 是否扫描 classpath 上的类（应用类路径 + 父类加载器 URL） |
| `scanPackages` | `["org.pcl_je"]` | 只扫描这些包及子包下的类 |
| `pluginDirectories` | `["plugins"]` | 外部 jar 目录；相对路径相对**进程工作目录**；不存在或非目录时被忽略 |
| `explicitPlugins` | `[]` | 额外指定的插件类全名，即使不在扫描范围内也会被加载 |
| `disabledPlugins` | `[]` | 被禁用的插件 ID：不会注册、也不会启用；其贡献点被跳过 |
| `discoverContributions` | `true` | 是否发现 `@PclPage` / `@PclSidebar` / `@PclTitleBar` / `@PclTitleBarButton` 贡献类 |
| `pluginDataDirectory` | `"plugin-data"` | 插件数据目录的根；每个插件的数据目录为 `<root>/<安全化 id>` |
| `failOnError` | `false` | 为 `true` 时加载/生命周期错误直接抛出并中止，而不是记录日志后继续 |

`PluginLoadConfig.DEFAULT = PluginLoadConfig()`。

### 示例：代码里直接构造配置

```kotlin
val config = PluginLoadConfig(
    scanClasspath = true,
    scanPackages = listOf("org.pcl_je", "com.example"),
    pluginDirectories = listOf("plugins", "extra-plugins"),
    explicitPlugins = listOf("com.example.external.ExternalPlugin"),
    disabledPlugins = listOf("com.example:demo"),
    discoverContributions = true,
    pluginDataDirectory = "plugin-data",
    failOnError = false
)
```

> [!NOTE]
> 配置只描述「去哪里找、启用哪些」。禁用一个插件 ID 会同时跳过它的 `@PclPlugin` 类和以 `plugin = "<id>"` 归属它的贡献类；**核心贡献**（`plugin = ""`）不受 `disabledPlugins` 影响。

---

## `PluginConfigLoader.load`

```kotlin
object PluginConfigLoader {
    const val PROPERTY_KEY = "pcl.plugins.config"
    const val DEFAULT_FILE_NAME = "plugins.json"

    fun load(
        path: String? = null,
        rootClassLoader: ClassLoader = PluginConfigLoader::class.java.classLoader,
        log: (String) -> Unit = { println(it) }
    ): PluginLoadConfig
}
```

| 参数 | 说明 |
| --- | --- |
| `path` | 显式配置文件路径；相对路径相对工作目录。显式指定但文件不存在时会打印警告，然后继续按顺序查找 |
| `rootClassLoader` | 用于查找 classpath 资源 `plugins.json` 的类加载器 |
| `log` | 配置器的日志输出回调；日志统一走 Apache Log4j，`$name` 为 `Core`，格式见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范) |

### 示例：默认加载与显式路径

```kotlin
// 走完整查找流程
val config = PluginConfigLoader.load()

// 显式指定文件
val config2 = PluginConfigLoader.load(path = "conf/plugins.json")

// 自定义日志输出
val config3 = PluginConfigLoader.load { line -> println("[my-loader] $line") }

// 把配置直接交给加载器（跳过配置文件查找）
val loaded = PluginBootstrap.load(config = config)
```

### 示例：解析配置并在 `main` 中提前读取

```kotlin
fun main() {
    val config = PluginConfigLoader.load(path = "config/plugins.json")
    println("扫描包：${config.scanPackages}")
    println("禁用：${config.disabledPlugins}")
    // 也可以直接把 config 交给 PluginBootstrap.load(config = config)
}
```

---

## `parse` 与 `parseFile`

```kotlin
fun parseFile(file: File, log: (String) -> Unit = { println(it) }): PluginLoadConfig

fun parse(
    json: String,
    defaults: PluginLoadConfig = PluginLoadConfig.DEFAULT,
    log: (String) -> Unit = { println(it) }
): PluginLoadConfig
```

| 参数 | 说明 |
| --- | --- |
| `file` | 任意存在的 `File`；内部调用 `readText(Charsets.UTF_8)` |
| `json` | JSON 文本。根必须是 **JSON 对象**；字段类型必须匹配 |
| `defaults` | 未填写的字段使用该默认值，可传自定义默认配置 |
| `log` | 日志输出回调；统一走 Apache Log4j（`$name = Core`） |

### 示例：测试里传入内存 JSON

```kotlin
val json = """
{
  "pluginDirectories": ["my-plugins"],
  "disabledPlugins": ["com.example:demo"],
  "failOnError": true
}
"""
val cfg = PluginConfigLoader.parse(json) { line -> println("[test] $line") }
println(cfg.pluginDirectories)   // [my-plugins]
println(cfg.disabledPlugins)     // [com.example:demo]
println(cfg.failOnError)         // true
println(cfg.scanClasspath)       // true（未填写 → 默认值）

// 自定义默认值
val base = PluginLoadConfig(scanClasspath = false, failOnError = true)
val merged = PluginConfigLoader.parse("""{"scanPackages":["com.x"]}""", defaults = base)
println(merged.failOnError)      // true（来自 defaults）
```

### 示例：直接解析文件

```kotlin
val file = java.io.File("plugins.json")
val cfg = PluginConfigLoader.parseFile(file) { line -> println("[test] $line") }
```

| 情况 | 行为 |
| --- | --- |
| 文件读不到 / 解析失败 | `Core` 记录 `ERROR`：`failed to parse <path>: <msg>, fallback to defaults`，返回默认值 |
| JSON 语法错误 | `Core` 记录 `ERROR`：`invalid JSON: <msg>, fallback to defaults`，返回默认值 |
| 根不是对象 | `Core` 记录 `ERROR`：`root JSON must be an object, fallback to defaults`，返回默认值 |
| 字段类型不对（如 `failOnError` 写成字符串） | 该字段回退为默认值（不报错） |
| 数组元素不是字符串 | 只保留字符串元素 |
| 未知字段 | `Core` 记录 `WARN`：`unknown keys ignored: …` 并忽略 |

> [!TIP]
> 解析失败不会抛异常，只会回退到默认值。若想确认配置是否生效，注意看 `@Core` 开头的日志行，例如 `@Core [PluginConfigLoader.parse:… WARN](2026-12-26 13:52:05'214) unknown keys ignored: …`。

---

## 配置文件查找顺序

`load(path)` 按以下顺序查找，**命中第一个存在的文件即停止**：

1. 显式 `path`（非空白）——文件不存在时由 `Core` 记录 `WARN`：`config file not found (explicit path): <绝对路径>, fallback to defaults` 后继续查找；
2. 系统属性 `pcl.plugins.config`（非空白）——不存在时由 `Core` 记录对应 `WARN`（`system property pcl.plugins.config`）后继续；
3. 当前工作目录的 `plugins.json`（`File("plugins.json")`）；
4. classpath 资源 `plugins.json`（通过 `rootClassLoader.getResourceAsStream`，UTF-8 读取）；
5. 以上都不存在 → `PluginLoadConfig.DEFAULT`。

> [!NOTE]
> 相对路径、当前工作目录与 classpath 是三个不同的概念：`gradlew run` 的工作目录通常是子项目目录（如 `shared/` 或 `desktopApp/`），打包运行时可能是可执行文件所在目录。不知道从哪读，就先跑一次，看 `@Core` 的配置日志。

### 示例：用系统属性指定配置文件

```bash
# 命令行启动时
java -Dpcl.plugins.config=conf/plugins.json -jar desktop-app.jar

# Gradle 运行时可设置 JVM 参数，例如在 desktopApp 的 run 配置里：
# jvmArgs("-Dpcl.plugins.config=conf/plugins.json")
```

---

## JSON 解析规则

| 规则 | 说明 |
| --- | --- |
| 编码 | UTF-8 |
| 根类型 | 必须是对象（`{ ... }`） |
| 布尔字段 | 必须是 JSON 布尔值；其他类型回退默认值 |
| 字符串字段 | 必须是 JSON 字符串；`pluginDataDirectory` 不是字符串时回退默认值 |
| 列表字段 | 必须是 JSON 数组；只收集字符串元素，非字符串元素被跳过 |
| 未知字段 | `Core` 记录 `WARN`：`unknown keys ignored: …` 后忽略 |
| 缺失字段 | 使用 `defaults` 中对应值 |
| 错误 | 解析失败不抛异常，回退默认值并由 `Core` 记录 `ERROR` 日志 |

支持的字段名（必须完全一致）：

- `scanClasspath`
- `scanPackages`
- `pluginDirectories`
- `explicitPlugins`
- `disabledPlugins`
- `discoverContributions`
- `pluginDataDirectory`
- `failOnError`

> [!IMPORTANT]
> JSON 字段名是固定白名单；拼写错误（如 `disablePlugins`）会被当作未知字段忽略并回退为默认值。

---

## 示例配置

放在工作目录的 `plugins.json`：

```json
{
  "scanClasspath": true,
  "scanPackages": ["org.pcl_je", "com.example.demo"],
  "pluginDirectories": ["plugins", "plugins-extra"],
  "explicitPlugins": ["com.example.external.ExternalPlugin"],
  "disabledPlugins": ["com.example:demo"],
  "discoverContributions": true,
  "pluginDataDirectory": "plugin-data",
  "failOnError": false
}
```

最小配置（其余走默认值）：

```json
{
  "disabledPlugins": ["com.example:demo"]
}
```

完全默认（等价于不提供配置）：

```json
{}
```

## 相关

- 加载流程：[PluginLoader](PluginLoader.md)
- 生命周期：[PluginManager](PluginManager.md)
- 日志与异常：[Log4jAndErrors](Log4jAndErrors.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
