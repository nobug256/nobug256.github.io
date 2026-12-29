# Log4j 日志与异常

本页汇总插件加载、生命周期、配置解析与界面解析中会遇到的异常、日志规范与排查方法。

- 配置读取：[PluginConfigLoader](PluginConfigLoader.md)
- 加载流程：[PluginLoader](PluginLoader.md)
- 生命周期：[PluginManager](PluginManager.md)
- 注册表：[PclRegistries](PclRegistries.md)

## Log4j 日志规范

项目统一使用 **Apache Log4j**（`org.apache.logging.log4j`，依赖见 `shared/build.gradle.kts` 中的 `log4j-api` / `log4j-core`）输出日志。早期用于展示的 `PluginLogger` 已标记 `@Deprecated`，新代码与插件一律使用 `LogManager` / `Logger`，不要用 `println` 打日志。

所有日志必须符合下面的格式（占位符以 `$` 开头，输出时不含 `$` 本身）：

```text
@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message
```

示例：

```text
@SimplePlugin [Main.test:39 INFO](2026-12-26 13:52:05'214) TEST_LOG
@Core [Main.test:90 INFO](2026-12-26 13:52:06'364) TEST_LOG
```

| 占位符 | 含义 | 示例 |
| --- | --- | --- |
| `$name` | 日志名：插件日志用插件显示名（如 `SimplePlugin`），宿主 / 核心统一用 `Core` | `SimplePlugin`、`Core` |
| `$class` | 输出日志的类名 | `Main` |
| `$functionName` | 输出日志的函数（方法）名 | `test` |
| `$line` | 日志调用所在的源码行号 | `39` |
| `$logLevel` | 日志级别：`TRACE` / `DEBUG` / `INFO` / `WARN` / `ERROR` / `FATAL` | `INFO` |
| `yyyy-mm-dd HH:MM:SS'MS` | 日期时间，毫秒前固定用 `'` 分隔 | `2026-12-26 13:52:05'214` |
| `$message` | 日志正文；不要再手动拼 `[plugin]` 之类的前缀 | `TEST_LOG` |

固定分隔符：行首 `@` 紧跟 `$name`；`$name` 后一个空格；`[` 内 `$class.$functionName:$line` 与 `$logLevel` 之间一个空格；`]` 后紧跟 `(`…`)`；`)` 后一个空格再写 `$message`。

### 用 Log4j 2 PatternLayout 实现

在 `log4j2.xml`（或等价配置）里使用下面的 PatternLayout 即可得到该格式：

```xml
<PatternLayout pattern="@%c [%C{1}.%M:%L %p](%d{yyyy-MM-dd HH:mm:ss}''%d{SSS}) %m%n"/>
```

- `%c` → `$name`（Logger 名）；`%C{1}` → `$class`（简单类名）；`%M` → `$functionName`；`%L` → `$line`；`%p` → `$logLevel`；
- 两次 `%d{...}` 取同一个事件时间：`yyyy-MM-dd HH:mm:ss` 与 `SSS`（毫秒），中间用 `''` 输出一个单引号 `'`；
- `%m` → `$message`，`%n` → 换行。

### 在代码里打日志

```kotlin
import org.apache.logging.log4j.LogManager
import org.apache.logging.log4j.Logger

// 插件：$name 用插件显示名；宿主 / 核心：用 "Core"
private val logger: Logger = LogManager.getLogger("SimplePlugin")

logger.info("TEST_LOG")
logger.warn("未找到配置文件，使用默认值")
logger.error("操作失败", e)   // 异常对象直接传给 Log4j，堆栈会跟随输出
```

规则：

- `$name`：插件日志写插件显示名（与 `@PclPlugin.name` 一致，如 `SimplePlugin`），宿主 / 核心模块统一写 `Core`。
- 日志正文只写「发生了什么」：时间、级别、类名、行号与 `@name` 都由 PatternLayout 统一生成，不要在消息里再拼 `[plugin]` 前缀。
- 级别语义：`TRACE` / `DEBUG` 调试细节，`INFO` 正常流程，`WARN` 可恢复的异常情况，`ERROR` 失败但仍可继续。
- 排查用的日志带上关键 ID（插件 ID、页面 ID、标题栏 ID 等），便于按关键字搜索。

## 异常速查

| 异常 | 抛出位置 | 触发条件 | 处理 |
| --- | --- | --- | --- |
| `RegisterConflictError`（**继承 `Error`**） | `ContributionRegistry.register`、`registerAll` | 同一注册表内 ID 重复 | 修改贡献点 ID；检查是否被加载两次 |
| `RegisterConflictError` | `PluginManager.register` | 插件 ID 重复 | 修改 `@PclPlugin.id` |
| `IllegalArgumentException` | `ContributionRegistry.register`、`PluginManager.register` | `id` 为空白 | 填写非空 ID |
| `IllegalStateException` | `ContributionRegistry` 的写入方法 | 注册表已冻结（加载完成后） | 只在 `onLoad` 中手动注册；运行期不能增删贡献点 |
| `IllegalStateException` | `PluginManager.register` | `loadAll()` 之后注册插件 | 在 `loadAll` 前注册 |
| `ClassNotFoundException` / 实例化异常 | `PluginLoader` | 找不到类、没有可访问的无参构造 | 用无参构造；检查依赖是否在类路径/同一插件目录 |
| `Throwable`（原始异常） | `PluginLoader`（`failOnError = true` 时） | 类加载、实例化、注册失败 | 修复后重启；查看 `Core` 的 `PluginLoader` 日志 |
| 生命周期原始异常 | `PluginManager`（`failOnError = true` 时） | `onLoad` / `onEnable` / `onDisable` 抛出 | 修复插件代码，查看 `Core` 的 `PluginManager` 日志 |
| `ConfigException` | `Config` / `ConfigNode` | 配置文件不是合法 JSON、根不是对象、配置项缺失、数组下标为负 | 修复 JSON / 使用默认值或 `OrNull()`；查看 `Core` 的 `Config` 日志 |
| `TypeError`（继承 `ConfigException`） | `Config` / `ConfigNode` | 配置值类型不匹配、路径容器类型不匹配、根替换值不是 JSON 对象 | 改用匹配的 `toXxx` 或 `toXxx(default)`；查看 `WARN` 类型不匹配日志 |

## 日志来源

所有日志都套用上面的 Log4j 格式，区别只在 `$name` 与输出位置：

| `$name` | 来源 | 输出内容 |
| --- | --- | --- |
| `Core` | `PluginConfigLoader` | 配置文件缺失、解析失败、未知字段 |
| `Core` | `PluginLoader` | 类加载、实例化、注册失败；显式插件缺少注解；`failOnError` 时的错误信息 |
| `Core` | `PluginLoader` / `PluginManager` | 跳过已禁用插件、跳过未加载插件的贡献、生命周期状态变化、最终统计 |
| `Core` | `PclRegistries.titleBarFor` | 页面引用不存在的标题栏，回退默认标题栏（`WARN`） |
| `Core` | `Config` | 配置文件创建 / 加载 / 保存 / 修改 / 删除 / 清空，路径解析与类型读取，类型不匹配与解析失败 |
| `<插件显示名>` | 插件自己的 Log4j Logger | 插件自身的 `TRACE` / `DEBUG` / `INFO` / `WARN` / `ERROR` 日志，如 `@SimplePlugin` |

### 典型日志

下表只列 `$message` 正文，完整行请按上面的格式补上 `@$name`、`[$class.$functionName:$line $logLevel]` 与时间戳：

| `$message` | 级别 | 含义 | 处理 |
| --- | --- | --- | --- |
| `invalid JSON: … , fallback to defaults` | `ERROR` | `plugins.json` 不是合法 JSON | 修正 JSON；注意注释与尾逗号 |
| `unknown keys ignored: …` | `WARN` | 字段名拼错或不是支持的字段 | 对照 [配置字段](PluginConfigLoader.md#pluginloadconfig) |
| `skipped disabled plugin <id> (<类名>)` | `INFO` | `enabled = false` 或 `disabledPlugins` 包含该 id | 这是预期行为；需要启用就修改配置/注解 |
| `@PclPlugin class <类名> must implement org.pcl_je.plugin.Plugin` | `ERROR` | `@PclPlugin` 标注在不实现 `Plugin` 的类上 | 实现 `Plugin`（贡献类不需要 `@PclPlugin`） |
| `skipped page/sidebar/titlebar/titlebar button …: owning plugin '<id>' is not loaded` | `WARN` | 贡献类的 `plugin` 不在已注册插件 ID 中，或该插件被禁用 | 检查 `plugin` 拼写；确认插件类有 `@PclPlugin` 且未被禁用 |
| `failed to enable <id>: <message>` | `ERROR` | 生命周期抛出异常 | 查询 `manager.get(id)?.state == FAILED`，修复插件 |
| `page '<pageId>' references unknown titlebar '<titleBarId>', falling back to default` | `WARN` | 页面 `titleBarId` 不存在 | 修正标题栏 ID 或注册对应标题栏；当前会回退到默认标题栏 |
| `loaded N plugins, pages=… sidebars=… titlebars=… titlebarButtons=…` | `INFO` | 加载完成统计 | 用数量快速核对是否全部加载 |
| `config loaded: <path> (N root keys)` / `config set: <path> <配置路径>` | `INFO` | `Config` 加载配置文件 / 写入配置项 | 正常记录；可按文件路径与配置路径检索 |
| `config type mismatch: …` | `WARN` | `Config` 类型转换失败或路径容器类型不匹配 | 检查值类型，改用 `toXxxOrNull()` / `toXxx(default)` 或修正配置 |
| `failed to parse config file: <path>` / `config root is not a JSON object: <path>` | `ERROR` | `Config` 读取的 JSON 非法或根不是对象 | 修正 JSON / 删除损坏文件让其重建 |
| `config path is a directory: <path>` | `ERROR` | `Config` 构造时路径是文件夹 | 传入配置文件路径而不是目录 |

完整日志行示例：

```text
@Core [PluginManager.load:59 INFO](2026-12-26 13:52:05'214) enabled com.example:demo (Demo 插件 1.0.0) <- com.example.demo.DemoPlugin
@Core [PluginLoader.load:410 INFO](2026-12-26 13:52:05'480) loaded 2 plugins, pages=5 sidebars=5 titlebars=2 titlebarButtons=2
```

## 示例：读取插件状态并打印错误报告

> 以下示例省略 `import org.apache.logging.log4j.LogManager` 与 `import org.apache.logging.log4j.Logger`。

```kotlin
val logger: Logger = LogManager.getLogger("Core")
val loaded = PluginBootstrap.load()
loaded.plugins.forEach { info ->
    when (info.state) {
        PluginState.FAILED -> logger.error("FAILED ${info.metadata.id} (${info.source})")
        PluginState.ENABLED -> logger.info("OK ${info.metadata.id} v${info.metadata.version}")
        else -> logger.info("${info.state} ${info.metadata.id}")
    }
}
```

## 示例：捕获 ID 冲突与冻结异常

```kotlin
val logger: Logger = LogManager.getLogger("Core")
val registries = PclRegistries()

try {
    registries.pages.register(pageDescriptorA)
    registries.pages.register(pageDescriptorB) // 与 A 同 ID
} catch (e: RegisterConflictError) {          // 注意：不是 Exception
    logger.error("页面 ID 重复：${e.message}", e)
}

registries.freeze()
try {
    registries.pages.unregister(pageDescriptorA.id)
} catch (e: IllegalStateException) {
    logger.error("已冻结：${e.message}", e)
}
```

## 示例：捕获加载失败（`failOnError` 模式）

```kotlin
val logger: Logger = LogManager.getLogger("Core")
val config = PluginLoadConfig(failOnError = true)
val loaded = try {
    PluginLoader(config).load()
} catch (t: Throwable) {
    logger.error("加载失败：${t::class.simpleName} - ${t.message}", t)
    return
}
```

## 示例：在插件中记录日志

```kotlin
class DemoPlugin : Plugin {
    private val logger: Logger = LogManager.getLogger("SimplePlugin")

    override fun onLoad(context: PluginContext) {
        logger.info("开始加载 ${context.pluginId}")
        logger.warn("未找到配置文件，使用默认值")
        try {
            // 可能出错的操作
        } catch (e: Exception) {
            logger.error("操作失败", e)
        }
    }
}
```

输出示例：

```text
@SimplePlugin [DemoPlugin.onLoad:12 INFO](2026-12-26 13:52:05'214) 开始加载 com.example:demo
@SimplePlugin [DemoPlugin.onLoad:13 WARN](2026-12-26 13:52:05'215) 未找到配置文件，使用默认值
```

## 排查顺序建议

1. 先看 `Core` 最后一行 `loaded N plugins, …` 统计：数量是否为 0？某个计数是否比预期少？
2. 搜索 `skipped`：插件是否被配置/注解禁用？贡献类的 `plugin` 是否写错？
3. 搜索 `failed` / `ERROR`：生命周期是否抛异常？状态是否 `FAILED`？
4. 搜索 `WARN`：页面 `titleBarId` 是否写错？配置解析是否回退默认值？
5. 按 `@<插件名>` 过滤插件自己的日志，确认插件确实在执行到预期位置。
6. 确认所属插件 ID 与 `@PclPlugin.id` 完全一致（区分大小写、冒号等字符）。
7. 构建/运行目录是否正确：`plugins` 相对工作目录、`plugins.json` 查找顺序见 [配置查找顺序](PluginConfigLoader.md#配置文件查找顺序)。

## 相关

- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
