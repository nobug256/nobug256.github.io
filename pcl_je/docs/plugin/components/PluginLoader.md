# `PluginLoader`、`PluginBootstrap` 与 `LoadedPlugins`

`org.pcl_je.plugin.loader`（JVM 侧）中的加载入口：发现插件与贡献类 → 注册 → 调用生命周期 → 冻结注册表 → 返回可关闭的 `LoadedPlugins`。

- 源码：[PluginLoader.kt](../../../shared/src/jvmMain/kotlin/org/pcl_je/plugin/loader/PluginLoader.kt)
- 配置：[PluginConfigLoader](PluginConfigLoader.md)
- 生命周期：[PluginManager](PluginManager.md)

## 目录

1. [`PluginBootstrap`](#pluginbootstrap)
2. [`PluginLoader`](#pluginloader)
3. [`LoadedPlugins`](#loadedplugins)
4. [加载流程](#加载流程)
5. [类加载与外部 jar](#类加载与外部-jar)
6. [错误与日志](#错误与日志)
7. [示例](#示例)

---

## `PluginBootstrap`

一键加载的最简入口，桌面端 `Main.kt` 就用它。

```kotlin
object PluginBootstrap {
    fun load(
        configPath: String? = null,
        config: PluginLoadConfig? = null,
        rootClassLoader: ClassLoader = PluginLoader::class.java.classLoader,
        log: (String) -> Unit = { println(it) }
    ): LoadedPlugins
}
```

| 参数 | 说明 |
| --- | --- |
| `configPath` | 传给 `PluginConfigLoader.load(configPath, rootClassLoader, log)` 的显式路径；`config` 非空时忽略 |
| `config` | 直接提供配置，跳过配置文件查找 |
| `rootClassLoader` | classpath 扫描与资源查找使用的父类加载器 |
| `log` | 加载日志输出回调；日志统一走 Apache Log4j，格式见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范) |

### 示例：最简加载与自定义路径

```kotlin
// 走配置文件查找流程（显式参数 → 系统属性 → 工作目录 plugins.json → classpath → 默认）
val loaded = PluginBootstrap.load()

// 指定配置文件
val loaded2 = PluginBootstrap.load(configPath = "conf/plugins.json")

// 直接用代码构造的配置，跳过文件查找
val loaded3 = PluginBootstrap.load(
    config = PluginLoadConfig(
        pluginDirectories = listOf("my-plugins"),
        failOnError = true
    )
)
```

### 示例：在 `main` 中使用并确保退出时关闭

```kotlin
fun main() {
    val loaded = PluginBootstrap.load()
    try {
        // 启动应用；loaded.registries 已是冻结的只读注册表
        runApp(loaded)
    } finally {
        loaded.close()
    }
}
```

> [!NOTE]
> `PluginBootstrap.load` 内部一定先构造配置（若未传 `config`，则调用 `PluginConfigLoader.load`），再调用 `PluginLoader(...).load()`。失败时是否抛异常取决于配置里的 `failOnError`。

---

## `PluginLoader`

可复用的加载器对象（每次 `load()` 都产生新的结果）。在测试里或需要自定义加载时机时直接使用。

```kotlin
class PluginLoader(
    val config: PluginLoadConfig = PluginLoadConfig.DEFAULT,
    private val rootClassLoader: ClassLoader = PluginLoader::class.java.classLoader,
    private val log: (String) -> Unit = { println(it) }
) {
    fun load(): LoadedPlugins
}
```

| 参数 | 说明 |
| --- | --- |
| `config` | 加载配置 |
| `rootClassLoader` | 父类加载器：扫描它的 `java.class.path` 与 URL（默认系统类加载器） |
| `log` | 日志输出回调（由 `Core` 以 Log4j 统一格式输出） |

### 示例：在测试中加载 fixture

```kotlin
// 假设测试 fixture 已把插件 jar 放进临时目录
val tempDir = java.nio.file.Files.createTempDirectory("pcl-plugins-test").toFile()
val jar = java.io.File(tempDir, "fixture-plugin.jar")
// ... 构建或复制 jar 到 jar 路径 ...

val config = PluginLoadConfig(
    scanClasspath = false,              // 只看外部 jar，测试更稳定
    pluginDirectories = listOf(tempDir.absolutePath),
    pluginDataDirectory = tempDir.resolve("data").absolutePath,
    failOnError = true
)

val loaded = PluginLoader(config).load()
try {
    println(loaded.plugins.map { it.metadata.id })   // 插件已注册并启用
    println(loaded.registries.pages.all().map { it.id })
} finally {
    loaded.close()                      // 调用 manager.shutdown() 并关闭 URLClassLoader
}
```

> [!TIP]
> 测试插件加载时把 `scanClasspath` 设为 `false` 可以避免扫描当前测试类路径上的其他类；`failOnError = true` 让任何加载错误直接失败，便于定位。

---

## `LoadedPlugins`

```kotlin
class LoadedPlugins(
    val registries: PclRegistries,
    val manager: PluginManager,
    val config: PluginLoadConfig,
    internal val classLoader: URLClassLoader? = null
) {
    val plugins: List<PluginInfo>
    fun close()
}
```

| 成员 | 说明 |
| --- | --- |
| `registries` | 加载完成后已冻结的注册表 |
| `manager` | 插件管理器（可查询状态、运行期 `enable`/`disable`） |
| `config` | 实际使用的配置 |
| `plugins` | `manager.plugins()` 的快照 |
| `close()` | 调用 `manager.shutdown()`，然后关闭外部 jar 的 `URLClassLoader`（忽略关闭异常） |
| `classLoader` | 实现细节：`pluginDirectories` 中 jar 的共享类加载器；没有外部 jar 时为 `null` |

### 示例：查询状态与安全关闭

```kotlin
val loaded = PluginBootstrap.load()
try {
    loaded.plugins.forEach { info ->
        println("${info.metadata.id}: ${info.state} (来源 ${info.source})")
    }
    println("页面：${loaded.registries.pages.all().map { it.title }}")
    println("已禁用：${loaded.config.disabledPlugins}")

    // 运行期禁用某个插件（不会撤销界面注册，只会调用 onDisable）
    loaded.manager.disable("com.example:demo")
} finally {
    loaded.close()
}
```

> [!WARNING]
> 关闭应用时调用 `close()`；`Main.kt` 在两个位置调用了它：窗口 `onCloseRequest` 与 `DisposableEffect(Unit){ onDispose { loaded.close() } }`。重复调用是幂等的：插件都已是 `DISABLED` 后不会再触发 `onDisable`，`URLClassLoader.close()` 也可重复调用。

---

## 加载流程

`PluginLoader.load()` 依次执行：

1. **收集外部 jar**：遍历 `config.pluginDirectories`（相对路径解析到当前工作目录；不存在/非目录被跳过），递归找出所有 `.jar` 文件（路径排序后的列表，去重）。
2. **创建类加载器**：若找到 jar，创建一个 `URLClassLoader(jarUrls, rootClassLoader)`，**父优先**（先找应用类路径，再找插件 jar）；否则为 `null`。
3. **扫描候选类**：
   - 外部 jar 中的类（扫描 jar 条目，跳过 `META-INF/`、`module-info`、`package-info`、类名含 `$` 的嵌套/匿名类）；
   - `config.scanClasspath == true` 时，扫描 `rootClassLoader` 可见的类路径（`java.class.path` 与父 `URLClassLoader` 的 URL），按 `scanPackages` 过滤（类名等于包名或以 `<包名>.` 开头）；
   - `config.explicitPlugins` 中的类名；若不在已收集集合里，最后用 `Class.forName(className, false, 外部加载器或 root)` 兜底。
   - 用 `putIfAbsent` 合并：同时出现在外部 jar 与类路径的同名类，**外部 jar 优先**。
4. **第一遍：注册插件类**（标注 `@PclPlugin` 的候选）：
   - 注解 `id` 为空白时回退为类全名；
   - `enabled == false` 或 `id ∈ disabledPlugins` → `Core` 记录 `skipped disabled plugin <id> (<类名>)` 并跳过；
   - 类未实现 `Plugin` 接口 → `Core` 记录 `ERROR`：`@PclPlugin class <类名> must implement org.pcl_je.plugin.Plugin`；
   - 实例化（`getDeclaredConstructor().apply { isAccessible = true }.newInstance()`）并 `manager.register(...)`，显示名留空时用 `id`，`source` 为类名。
   - 没有任何 `@PclPlugin` 注解的显式类 → `Core` 记录 `explicit plugin <类名> is missing @PclPlugin annotation`。
5. **第二遍：发现贡献类**（`discoverContributions == true` 时）：依次处理 `@PclPage` → `@PclSidebar` → `@PclTitleBar` → `@PclTitleBarButton`：
   - 注解 `enabled == false`、`plugin ∈ disabledPlugins` → 跳过（`Core` 记录 `skipped page/sidebar/titlebar/titlebar button …: owning plugin '<id>' is not loaded`）；
   - `plugin` 非空且不属于已注册插件 ID → 同样跳过；
   - 其余实例化（无参构造即可，构造器自动设可访问）并校验实现的接口（页面 / 侧边栏 / 标题栏 / 按钮），再登记到对应注册表；
   - ID：页面与按钮必填；侧边栏空白回退类名；标题栏空白回退 `"titlebar:<类名>"`；同一类上的多个贡献注解都会处理（后注册的重复 ID 会抛 `RegisterConflictError`）。
   - 贡献类实现接口的 `iconSvg` 会读入对应的 `PageDescriptor.iconSvg` / `TitleBarButtonDescriptor.iconSvg`。
6. **调用生命周期**：`manager.loadAll()`（按 `order` 升序调用 `onLoad` → `onEnable`）。
7. **冻结注册表**：`registries.freeze()`。
8. **统计日志**：`Core` 输出 `loaded <N> plugins, pages=<a> sidebars=<b> titlebars=<c> titlebarButtons=<d>`。
9. 返回 `LoadedPlugins(registries, manager, config, 外部类加载器)`。

> [!NOTE]
> 第一遍只注册 `@PclPlugin` 类，第二遍才处理贡献——所以一个插件可以把自己的页面、侧边栏、标题栏放在任意包/类里，只要 `plugin = "<该插件 id>"`；但贡献类的 `plugin` 必须指向一个**已注册**的插件 ID，否则会被跳过并记录日志。

---

## 类加载与外部 jar

| 主题 | 规则 |
| --- | --- |
| 外部 jar 来源 | `pluginDirectories` 下的 `.jar`（递归、路径排序、去重）。不存在/非目录的目录会被跳过 |
| 类加载器 | 所有外部 jar 共用一个 `URLClassLoader`，父类加载器是 `rootClassLoader`；父优先 |
| 应用类路径 | `scanClasspath = true` 时才会扫描；扫描的是 `java.class.path` 与父 URL 类加载器中的 URL（类路径本身并不会被整体加载，而是逐个类按包过滤） |
| jar 内嵌套 jar | 不加载 |
| 嵌套类 / 匿名类 | 文件名含 `$` 的被跳过 |
| 重复类 | 同名类已收集过则保留先发现的（外部 jar 优先于类路径） |
| 显式指定 | `explicitPlugins` 的类即使包不在 `scanPackages` 内也会被检查；有 `@PclPlugin` 就当插件，否则记一条日志 |
| 共享依赖 | 外部 jar 的依赖（父加载器里没有的类）需要和插件 jar 放在同一目录（都会被加入 URLClassLoader） |
| 热重载 | 不支持；修改插件后重新加载/重启应用 |
| 关闭 | `LoadedPlugins.close()` 关闭外部 jar 的类加载器，并调用所有已启用插件的 `onDisable` |

> [!IMPORTANT]
> 类加载是父优先的。如果插件 jar 里打包了与应用**同名**的类（例如重复打包了应用 API），实际加载的是父加载器中的版本。

---

## 错误与日志

所有日志都走 Apache Log4j，完整格式为 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message`（见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)）；加载器自己的日志 `$name` 统一为 `Core`。下表 `$message` 只列正文：

| `$message` | 级别 | 含义 | 例子 |
| --- | --- | --- | --- |
| `failed to load class …` / `failed to instantiate …` / `failed to load plugin 'x': <msg>` | `ERROR` | 类/实例化/注册/扫描失败 | `failed to load class com.example.Foo from ...: <msg>` |
| `explicit plugin <类名> is missing @PclPlugin annotation` | `WARN` | explicitPlugins 的类没有 `@PclPlugin` | `explicit plugin com.example.X is missing @PclPlugin annotation` |
| `skipped disabled plugin <id> (<类名>)` | `INFO` | 被配置或注解禁用的插件 | 不注册、不启用 |
| `skipped page/sidebar/titlebar/titlebar button …` | `WARN` | 贡献类被禁用或其归属插件未加载 | 不注册 |
| `failed to enable <id>: <message>` | `ERROR` | 生命周期抛出异常 | `manager` 记录状态 `FAILED` |
| `enabled <id> …` / `disabled <id>` | `INFO` | 生命周期成功 | — |
| `invalid JSON: …` 等配置日志 | `ERROR` / `WARN` | 配置文件读取/解析问题 | 见 [PluginConfigLoader](PluginConfigLoader.md) |
| `page '…' references unknown titlebar '…', falling back to default` | `WARN` | 页面引用了不存在的标题栏 | 回退默认标题栏，见 [PclRegistries](PclRegistries.md#titlebarfor) |

当 `config.failOnError == true` 时，加载错误会抛出：优先抛原始异常（如类加载/实例化异常），没有原始异常时抛 `IllegalStateException`；生命周期异常由 `PluginManager` 重抛。

### 示例：捕获加载失败

```kotlin
val loaded = try {
    PluginLoader(PluginLoadConfig(failOnError = true)).load()
} catch (e: Throwable) {
    println("插件加载失败：${e.message}")
    e.printStackTrace()
    null
} ?: return
```

> [!WARNING]
> `RegisterConflictError` 继承 `Error` 而不是 `Exception`，只捕获 `Exception` 会漏掉它。

> [!NOTE]
> 日志行示例：`@Core [PluginManager.load:59 INFO](2026-12-26 13:52:05'214) enabled com.example:demo (Demo 插件 1.0.0) <- com.example.demo.DemoPlugin`。插件自己的日志用插件显示名作为 `$name`，如 `@SimplePlugin`。

---

## 示例

### 示例：配置多个加载目录与禁用

```json
{
  "scanPackages": ["org.pcl_je", "com.example"],
  "pluginDirectories": ["plugins", "plugins-dev"],
  "disabledPlugins": ["com.example:demo"]
}
```

### 示例：组合多个加载器（应用启动并加载额外插件）

```kotlin
val base = PluginLoader(PluginLoadConfig(pluginDirectories = emptyList())).load()
// base.registries 已冻结，无法再追加贡献点；需要追加时应该在加载前把所有目录/类写进配置，
// 或者在 Plugin 的 onLoad 中注册。
```

> [!TIP]
> 需要「运行期加载新插件」目前不支持：注册表在加载完成后已冻结。请修改配置后重启，或使用 `PluginManager` 禁用/启用已加载的插件。

### 示例：`PluginLoader` 与 `PluginBootstrap` 的关系

```kotlin
// PluginBootstrap 的实现思路等价于：
val config = PluginConfigLoader.load(configPath, rootClassLoader, log)
val loaded = PluginLoader(config, rootClassLoader, log).load()
```

## 相关

- 配置：[PluginConfigLoader](PluginConfigLoader.md)
- 生命周期：[PluginManager](PluginManager.md)
- 冻结与查询：[PclRegistries](PclRegistries.md)
- 宿主界面：[PclApp](PclApp.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
