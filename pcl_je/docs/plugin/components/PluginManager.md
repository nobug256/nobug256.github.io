# 插件生命周期与 `PluginManager`

`org.pcl_je.plugin` 中描述插件本身、插件上下文与生命周期管理的类。加载器负责「发现并注册」，`PluginManager` 负责「调用生命周期并记录状态」。

- 源码：[Plugin.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Plugin.kt)
- 源码：[PluginManager.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PluginManager.kt)
- 配置项见 [PluginConfigLoader](PluginConfigLoader.md)

## 目录

1. [`Plugin` 接口与示例](#plugin-接口)
2. [`PluginMetadata`](#pluginmetadata)
3. [`PluginState`](#pluginstate)
4. [`PluginInfo`](#plugininfo)
5. [`PluginContext`](#plugincontext)
6. [日志（Apache Log4j）](#日志apache-log4j)
7. [`PluginManager`](#pluginmanager)
8. [`RegisterConflictError`](#registerconflicterror)
9. [生命周期规则](#生命周期规则)

---

## `Plugin` 接口

```kotlin
interface Plugin {
    fun onLoad(context: PluginContext) {}
    fun onEnable() {}
    fun onDisable() {}
}
```

| 方法 | 调用时机 | 通常做什么 |
| --- | --- | --- |
| `onLoad(context)` | 插件被注册后、加载结束时调用一次，**早于** `onEnable` | 读取配置、准备资源、手动注册贡献点（如需要）；此时注册表尚未冻结 |
| `onEnable()` | `onLoad` 成功后调用；运行期 `PluginManager.enable()` 也会调用 | 启动需要启用状态的任务 |
| `onDisable()` | 已被启用后，收到 `disable()` / `shutdown()` 时调用 | 停止任务、释放资源 |

> [!NOTE]
> 加载器只会调用注解「声明」为插件（实现 `Plugin` 接口并标注 `@PclPlugin`）的类；单独标注 `@PclPlugin` 但不实现接口的类会在加载时报错。**贡献类（`@PclPage` 等）不需要实现 `Plugin`。**

### 示例：完整实现生命周期

```kotlin
import org.apache.logging.log4j.LogManager
import org.apache.logging.log4j.Logger
import org.pcl_je.plugin.*

@PclPlugin(
    id = "com.example:lifecycle",
    name = "生命周期示例",
    version = "1.0.0",
    description = "演示加载、启用、禁用",
    order = 10
)
class LifecyclePlugin : Plugin {
    // $name 用插件显示名；宿主 / 核心统一用 "Core"
    private val logger: Logger = LogManager.getLogger("生命周期示例")
    private var configText: String? = null

    override fun onLoad(context: PluginContext) {
        // 读取插件自己的配置（数据目录由框架计算，但不会自动创建）
        val dir = java.io.File(context.dataDirectory)
        val file = java.io.File(dir, "config.txt")
        configText = if (file.isFile) file.readText() else null
        logger.info("loaded, dataDirectory=${dir.absolutePath}")

        // 如果需要在代码里注册贡献点，在这里注册：
        // context.registries.pages.register(myPageDescriptor)
    }

    override fun onEnable() {
        logger.info("enabled")
    }

    override fun onDisable() {
        logger.info("disabled")
    }
}
```

---

## `PluginMetadata`

```kotlin
data class PluginMetadata(
    val id: String,
    val name: String = id,
    val version: String = "1.0.0",
    val description: String = "",
    val order: Int = 0
)
```

| 字段 | 说明 |
| --- | --- |
| `id` | 插件唯一 ID（不能为空白）；贡献注解的 `plugin` 用它建立归属 |
| `name` | 显示名称；注解里留空时加载器用 `id` 作为名称 |
| `version` | 插件版本 |
| `description` | 描述 |
| `order` | 生命周期顺序：`loadAll` 按 `order` 升序调用 `onLoad` 再 `onEnable`，`shutdown` 按 `order` 降序调用 `onDisable` |

### 示例：构造元数据

```kotlin
val metadata = PluginMetadata(
    id = "com.example:demo",
    name = "Demo 插件",
    version = "1.2.0",
    description = "示例",
    order = 20
)
```

---

## `PluginState`

```kotlin
enum class PluginState { REGISTERED, ENABLED, DISABLED, FAILED }
```

| 状态 | 含义 |
| --- | --- |
| `REGISTERED` | 已注册，生命周期尚未成功跑完（或尚未调用 `loadAll`） |
| `ENABLED` | 启用中 |
| `DISABLED` | 已禁用 |
| `FAILED` | 生命周期回调抛出异常，或被自动禁用失败 |

### 示例：根据状态显示提示

```kotlin
val state = manager.get("com.example:demo")?.state
val label = when (state) {
    PluginState.ENABLED -> "运行中"
    PluginState.DISABLED -> "已禁用"
    PluginState.FAILED -> "加载失败"
    PluginState.REGISTERED -> "已注册（未启用）"
    null -> "未找到"
}
println(label)
```

---

## `PluginInfo`

```kotlin
data class PluginInfo(
    val metadata: PluginMetadata,
    val state: PluginState,
    val source: String = ""
)
```

### 示例：列出全部插件

```kotlin
manager.plugins().forEach { info ->
    println("${info.metadata.id} ${info.metadata.version} ${info.state} (来源: ${info.source})")
}
```

`source` 是加载器填入的类全名（如 `org.pcl_je.ui.plugin.builtin.BuiltinPlugin`）；手动注册时用 `source` 参数自己填。

---

## `PluginContext`

```kotlin
class PluginContext(
    val pluginId: String,
    val registries: PclRegistries,
    val dataDirectory: String,
    val config: PluginLoadConfig,
    @Deprecated("请改用 Apache Log4j")
    val logger: PluginLogger = PluginLogger(pluginId)
)
```

| 字段 | 说明 |
| --- | --- |
| `pluginId` | 当前插件 ID |
| `registries` | 全部注册表；`onLoad` 阶段可写入，加载结束后冻结 |
| `dataDirectory` | 数据目录路径：`PluginManager.pluginDataDir(config.pluginDataDirectory, pluginId)`（非法字符替换为 `_`）；**不会自动创建** |
| `config` | 本次加载使用的配置 |
| `logger` | 已弃用（`PluginLogger`）；日志统一改用 Apache Log4j，格式见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范) |

### 示例：在数据目录保存文件

```kotlin
private val logger: Logger = LogManager.getLogger("生命周期示例")

override fun onLoad(context: PluginContext) {
    val dir = java.io.File(context.dataDirectory)
    if (!dir.exists() && !dir.mkdirs()) {
        logger.warn("cannot create data directory: ${dir.absolutePath}")
    }
    val file = java.io.File(dir, "settings.txt")
    file.writeText("hello")
}
```

---

## 日志（Apache Log4j）

插件与宿主统一使用 **Apache Log4j**（`org.apache.logging.log4j.LogManager` / `Logger`，依赖已在 `shared/build.gradle.kts` 中引入）输出日志；`PluginContext.logger` 对应的 `PluginLogger` 已标记 `@Deprecated`，新代码不要再使用。

统一格式（详见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)）：

```text
@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message
```

```text
@SimplePlugin [Main.test:39 INFO](2026-12-26 13:52:05'214) TEST_LOG
@Core [Main.test:90 INFO](2026-12-26 13:52:06'364) TEST_LOG
```

### 示例

```kotlin
import org.apache.logging.log4j.LogManager
import org.apache.logging.log4j.Logger

private val logger: Logger = LogManager.getLogger("SimplePlugin")

logger.info("启动完成")
logger.warn("配置项缺失，使用默认值")
logger.error("保存失败", IllegalStateException("disk full"))
```

> [!TIP]
> `$name` 用插件显示名（如 `SimplePlugin`），宿主 / 核心模块统一用 `Core`；日志正文不要再拼 `[plugin]` 之类的前缀，类名、行号、级别与时间戳由 Log4j 的 PatternLayout 统一生成。

---

## `PluginManager`

```kotlin
class PluginManager(
    val registries: PclRegistries,
    val config: PluginLoadConfig = PluginLoadConfig.DEFAULT,
    private val log: (String) -> Unit = { println(it) }
) {
    fun register(plugin: Plugin, metadata: PluginMetadata, source: String = "")
    fun loadAll()
    fun enable(id: String): Boolean
    fun disable(id: String): Boolean
    fun shutdown()
    fun get(id: String): PluginInfo?
    fun plugins(): List<PluginInfo>

    companion object {
        fun pluginDataDir(root: String, pluginId: String): String
    }
}
```

| 方法 | 行为 | 失败 / 边界 |
| --- | --- | --- |
| `register(plugin, metadata, source)` | 记录插件（状态 `REGISTERED`） | `loadAll` 之后调用 → `IllegalStateException("Plugins are already loaded, cannot register '…'")`；空白 id → `IllegalArgumentException`；重复 id → `RegisterConflictError("Plugin '…' is already registered!")` |
| `loadAll()` | 按 `order` 升序，对每个插件调用 `onLoad(context)` → `onEnable()`；成功记 `ENABLED` 并由 `Core` 输出日志 `enabled <id> (<name> <version>) <- <来源或 unknown>` | 幂等（第二次不重复调用）；任一插件抛异常 → 该插件记 `FAILED`，由 `Core` 输出 `ERROR` 日志 `failed to enable <id>: <message>`，`failOnError = true` 时重抛，其余插件继续 |
| `enable(id)` | `REGISTERED`/`DISABLED` → 调 `onEnable`，成功 `ENABLED`，`Core` 输出日志 `enabled <id>` | 未知 id → `false`；已 `ENABLED` → `true`（不重复调用）；`FAILED` → `false`；异常 → `FAILED` |
| `disable(id)` | 仅对 `ENABLED` 调 `onDisable`，成功 `DISABLED`，`Core` 输出日志 `disabled <id>` | 未知 id → `false`；已 `DISABLED` → `true`；其余状态 → `false`；异常 → `FAILED` |
| `shutdown()` | 按 `order` **降序**禁用所有 `ENABLED` 插件 | 单个失败由 `disable` 处理 |
| `get(id)` | 返回 `PluginInfo?` | — |
| `plugins()` | 返回按 `(order, id)` 排序的 `PluginInfo` 列表 | — |
| `pluginDataDir(root, pluginId)` | 拼出 `<root>/<安全化 pluginId>`；非字母数字且非 `.` `-` `_` 的字符替换为 `_` | 不创建目录 |

### 示例：手动组装一个最小管理器

```kotlin
val registries = PclRegistries()
val manager = PluginManager(registries) { println(it) }

manager.register(
    plugin = LifecyclePlugin(),
    metadata = PluginMetadata(id = "com.example:lifecycle", name = "生命周期示例", order = 10),
    source = "demo"
)

manager.loadAll()
println(manager.get("com.example:lifecycle")?.state)   // ENABLED

manager.disable("com.example:lifecycle")               // true
manager.enable("com.example:lifecycle")                // 重新启用，onLoad 不会再次调用
manager.shutdown()
```

### 示例：按 `order` 控制初始化顺序

```kotlin
manager.register(pluginA, PluginMetadata(id = "com.example:a", order = 20))
manager.register(pluginB, PluginMetadata(id = "com.example:b", order = 10))
manager.loadAll()
// 调用顺序：b.onLoad → b.onEnable → a.onLoad → a.onEnable
// shutdown 时：a.onDisable → b.onDisable
```

### 示例：数据目录名清洗

```kotlin
println(PluginManager.pluginDataDir("plugin-data", "com.example:demo"))
// plugin-data/com.example_demo
```

---

## `RegisterConflictError`

```kotlin
class RegisterConflictError(message: String) : Error(message)
```

**继承 `Error` 而不是 `Exception`**：`catch (e: Exception)` 抓不到它，需要 `catch (e: RegisterConflictError)` 或 `catch (e: Throwable)`。

### 示例：冲突处理

```kotlin
try {
    manager.register(plugin, PluginMetadata(id = "com.example:demo"))
} catch (e: RegisterConflictError) {
    println("插件 ID 重复：${e.message}")
}
```

---

## 生命周期规则

| 规则 | 说明 |
| --- | --- |
| 顺序 | `register`（只记录）→ `loadAll`（`onLoad` → `onEnable`）→ 运行期 `enable`/`disable` → `shutdown` |
| 顺序保证 | `loadAll` 按 `order` 升序；`shutdown` 按 `order` 降序 |
| `onLoad` 只跑一次 | 之后的 `enable` 不再调用 `onLoad`；禁用时也不会撤销 `onLoad` 里的手动注册 |
| 禁用插件的贡献 | 加载阶段由 `disabledPlugins` 或注解 `enabled = false` 过滤；运行期 `disable()` **不移除**已注册到界面注册表的贡献点 |
| 异常 | 生命周期回调异常不会让加载器崩溃（`failOnError = false` 时），但会记 `FAILED` 并写入 `Core` 的 `ERROR` 日志；`failOnError = true` 时向上抛出 |
| `shutdown` | 通常由 `LoadedPlugins.close()` 调用；`PclApp` 本身不负责关闭 |

> [!IMPORTANT]
> 生命周期是「尽力而为」的：`onDisable` 抛异常时插件状态变为 `FAILED`，之后的 `enable` 会直接返回 `false`，需要修复后重新加载。

## 相关

- 配置：[PluginConfigLoader](PluginConfigLoader.md)
- 加载器与 `PluginBootstrap`：[PluginLoader](PluginLoader.md)
- 注册表与冻结：[PclRegistries](PclRegistries.md)
- 异常与日志：[Log4jAndErrors](Log4jAndErrors.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
