# `Config`、`ConfigNode` 与 JSON 工具

`org.pcl_je.plugin` 中的通用 JSON 配置 API：把 JSON 配置文件映射为 Gson `JsonObject`，通过 `config["a"]["b"]` 读写嵌套配置，类型化读取数值 / 布尔 / 字符串，写操作自动持久化，并使用 Apache Log4j 记录操作日志。

- 源码：[`Config.kt`](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Config.kt)
- 日志规范：[Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md)

## 目录

1. [快速开始](#快速开始)
2. [JSON 构造与转换辅助](#json-构造与转换辅助)
3. [`Config`](#config)
4. [`ConfigNode`](#confignode)
5. [路径与自动创建规则](#路径与自动创建规则)
6. [类型转换与默认值](#类型转换与默认值)
7. [异常](#异常)
8. [持久化与线程安全](#持久化与线程安全)
9. [日志](#日志)
10. [常见问题](#常见问题)

---

## 快速开始

```kotlin
import org.pcl_je.plugin.Config
import org.pcl_je.plugin.json

val config = Config("config.json")

// 嵌套赋值：缺失的中间对象会自动创建
config["window"]["width"] = 1280
config["window"]["height"] = 720

config["test"]["a1"] = json(
    "a" to 1,
    "b" to 2.1f,
    "c" to 2.55,
    "d" to "str",
    "e" to 12355346745L
)

// 类型化读取
val width = config["window"]["width"].toInt        // 1280
val a = config["test"]["a1"]["a"].toInt            // 1
val b = config["test"]["a1"]["b"].toFloat          // 2.1f
val c = config["test"]["a1"]["c"].toDouble         // 2.55
val d = config["test"]["a1"]["d"].toStr            // "str"
val e = config["test"]["a1"]["e"].toLong           // 12355346745L

// 2.1f 是小数，不能直接转 Int：使用默认值或 toFloat / toDouble
val fallback = config["test"]["a1"]["b"].toInt(0)  // 0
// config["test"]["a1"]["b"].toInt                 // 抛 TypeError

// 读取 / 替换整个根对象
val snapshot = config.toJsonObject()
config.set(json("a" to 1, "b" to 2.4))
```

文件默认以 UTF-8 读写；`config["..."]["..."] = ...` 这类写操作会在修改后自动保存回文件。

---

## JSON 构造与转换辅助

```kotlin
fun json(entry: Pair<String, Any?>): JsonObject
fun json(vararg entries: Pair<String, Any?>): JsonObject
fun toJson(value: Any?): JsonElement
fun fileToJsonObject(file: File): JsonObject
```

| 函数 | 说明 |
| --- | --- |
| `json("a" to 1, ...)` | 用键值对构造 `JsonObject`，值会经 `toJson` 转换；`json("a" to 1)` 与 `json(Pair("a", 1))` 均可 |
| `toJson(value)` | 把 Kotlin 值转换为 `JsonElement`，用于赋值、`json()` 与嵌套配置 |
| `fileToJsonObject(file)` | 读取文件并解析为根 `JsonObject`；文件内容不是对象时抛 `IllegalArgumentException`，并记录 `WARN` 日志 |

`toJson(value)` 支持的输入：

| 输入类型 | 转换结果 |
| --- | --- |
| `null` | `JsonNull` |
| `JsonElement` | 原样返回（`JsonObject` / `JsonArray` / `JsonPrimitive`） |
| `Boolean` / `Number` / `String` / `Char` | 对应 `JsonPrimitive` |
| `Map<*, *>` | `JsonObject`（键用 `toString()`） |
| `Collection<*>` / `Array<*>` | `JsonArray`（递归转换元素） |
| `Function0<*>` | 先调用再转换返回值 |
| `ConfigNode` | 当前节点的 JSON 值副本（节点不存在时抛 `ConfigException`） |
| 其他 POJO / Bean | 交给 Gson 的 `toJsonTree` 兜底 |

---

## `Config`

```kotlin
class Config(val configFile: Path) {
    constructor(file: String) : this(Path(file))
    constructor(file: File) : this(file.toPath())
}
```

三个构造入口等价：`Config(Path("config.json"))`、`Config("config.json")`、`Config(File("config.json"))`。`configFile` 是公开只读属性。

### 初始化行为

| 情况 | 行为 |
| --- | --- |
| `configFile` 是已存在的目录 | 记录 `ERROR` 并抛 `IllegalArgumentException`（消息 `... 为文件夹`） |
| 父目录不存在 | 自动 `createDirectories()` |
| 文件不存在 | 创建空文件并写入 `{}`；记录 `INFO` 日志 `config created: ...` |
| 文件存在且为空 / 只有空白 | 视为空对象 `{}`；记录 `DEBUG` 日志 |
| 文件存在且是合法对象 | 读取为根对象；记录 `INFO` 日志 `config loaded: ... (N root keys)` |
| 文件开头带 UTF-8 BOM | 读取时自动去掉 BOM |
| JSON 语法错误 / 根不是对象 | 记录 `ERROR` 并抛 `ConfigException` |

### 成员一览

| 成员 | 行为 |
| --- | --- |
| `toJsonObject(): JsonObject` | 返回根对象的深拷贝；外部修改副本不会影响内部状态 |
| `keys: Set<String>` | 根对象的所有键 |
| `size: Int` | 根对象的键数量 |
| `contains(key)` / `key in config` | 根对象是否包含该键 |
| `get(key: String): ConfigNode` | 取得对象节点，用于嵌套访问和赋值 |
| `set(key, value)` / `config[key] = value` | 设置根对象下的键并自动保存；缺失的中间对象/数组会创建 |
| `replaceRoot(value)` | 用参数替换整个根对象，值必须是 JSON 对象（`JsonObject` / `Map` 等），否则抛 `TypeError` |
| `set(value)` | `replaceRoot(value)` 的别名，支持 `config.set(json(...))` |
| `remove(key): Boolean` | 删除根对象的一个键；成功返回 `true` 并保存 |
| `clear()` | 清空根对象并保存 |
| `reload()` | 丢弃内存修改，重新从磁盘读取；文件不存在时重建为空对象 |
| `save()` | 将当前内存中的根对象写回文件 |
| `toString()` | 返回根对象的紧凑 JSON 字符串 |

> [!NOTE]
> `Config` 没有 `var` 形式的根属性，`config = json(...)` 不会通过编译；请使用 `config.set(json(...))` 或 `config.replaceRoot(...)`。

### 示例：读写根对象与批量查询

```kotlin
val config = Config("data/config.json")

config["theme"] = "dark"
config["window"] = mapOf("width" to 1280, "height" to 720)
config["servers"] = listOf("alpha", "beta")

check("theme" in config)
check(config.size == 3)
check(config.keys == setOf("theme", "window", "servers"))

val snapshot: JsonObject = config.toJsonObject()
val theme = config["theme"].toStr
val width = config["window"]["width"].toInt
val secondServer = config["servers"][1].toStr // "beta"

config.remove("theme")
config.clear()
```

---

## `ConfigNode`

`config["a"]["b"]` 返回 `ConfigNode`，表示配置文件中的一个路径节点。节点本身是轻量的「路径引用」，实际数据始终从 `Config` 的根对象解析，因此重新 `reload()` 后已有节点仍指向同一路径。

```kotlin
class ConfigNode internal constructor(
    private val config: Config,
    internal val path: List<ConfigPathSegment>
)
```

### 访问与赋值

| 成员 | 说明 |
| --- | --- |
| `node[key: String]` | 返回子对象键节点（未写入时也可以继续向下索引） |
| `node[index: Int]` | 返回数组下标节点 |
| `node[key] = value` | 写入子键，自动创建缺失的中间对象/数组，修改后保存 |
| `node[index] = value` | 写入数组元素；下标大于当前长度时补 `null`，下标为负抛 `ConfigException` |
| `key in node` / `node.contains(key)` | 当前节点（对象）是否包含该键 |
| `index in node` / `node.contains(index)` | 当前节点（数组）是否包含该下标 |
| `node.remove(key): Boolean` | 删除对象键，成功返回 `true` 并保存 |
| `node.remove(index): Boolean` | 删除数组元素，后续元素前移，成功返回 `true` 并保存 |
| `node.clear(): Boolean` | 清空当前对象 / 数组；有变化返回 `true` 并保存；非容器抛 `TypeError` |

### 状态与 JSON 互操作

| 成员 | 说明 |
| --- | --- |
| `exists: Boolean` | 路径是否存在（`JsonNull` 也算存在） |
| `isNull: Boolean` | 路径存在且值为 JSON `null` |
| `isObject` / `isArray` / `isPrimitive` | 当前节点值是否为对应 JSON 类型 |
| `keys: Set<String>` | 当前节点为对象时的键集合；非对象抛 `TypeError` |
| `size: Int` | 对象键数 / 数组长度；缺失、`null` 视为 0；基本类型抛 `TypeError` |
| `toJsonElement(): JsonElement?` | 当前节点的 JSON 元素深拷贝；缺失或路径中途类型不匹配返回 `null` |
| `requireJsonElement(): JsonElement` | 同上，但缺失时抛 `ConfigException` |
| `toJsonObject(): JsonObject` | 当前节点必须是对象，否则抛 `TypeError` |
| `toJsonArray(): JsonArray` | 当前节点必须是数组，否则抛 `TypeError` |
| `toString()` | 当前节点的 JSON 字符串；缺失时为 `"null"` |

> [!TIP]
> `toJsonElement()` / `toJsonObject()` / `toJsonArray()` 返回的都是副本，修改返回值不会写回配置文件；要写入请通过 `node[...] = ...`。

### 类型化读取

| 属性 | 行为 |
| --- | --- |
| `toInt: Int` | 读取整数；必须是整数值且在 `Int` 范围内，否则抛 `TypeError` |
| `toLong: Long` | 读取长整数；必须是整数值且在 `Long` 范围内，否则抛 `TypeError` |
| `toFloat: Float` | 读取有限数值；超出 `Float` 范围抛 `TypeError` |
| `toDouble: Double` | 读取有限数值；`Infinity` / `NaN` 等抛 `TypeError` |
| `toBoolean: Boolean` | 读取 JSON 布尔值，或字符串 `"true"` / `"false"`（忽略大小写和首尾空白），否则抛 `TypeError` |
| `toStr: String` | 读取基本类型的字符串形式（数字 / 布尔也可），对象 / 数组 / `null` 抛 `TypeError` |

每个类型都有对应的空安全 / 默认值方法：

```kotlin
fun toIntOrNull(): Int?
fun toInt(default: Int): Int
fun toLongOrNull(): Long?
fun toLong(default: Long): Long
fun toDoubleOrNull(): Double?
fun toDouble(default: Double): Double
fun toFloatOrNull(): Float?
fun toFloat(default: Float): Float
fun toBooleanOrNull(): Boolean?
fun toBoolean(default: Boolean): Boolean
fun toStrOrNull(): String?
fun toStr(default: String): String
```

- `xxxOrNull()`：配置项缺失或类型不匹配时返回 `null`，不抛异常。
- `xxx(default)`：在 `xxxOrNull()` 为 `null` 时返回默认值。
- 直接读取 `toInt` 等属性时：配置项缺失抛 `ConfigException`，值存在但类型不匹配抛 `TypeError`。

---

## 路径与自动创建规则

写入时（`config["a"]["b"] = ...` / `node[...] = ...`）会自动创建缺失的中间容器，容器类型由路径的下一段决定：

| 路径下一段 | 创建的容器 |
| --- | --- |
| `Key`（`node["name"]`） | `JsonObject` |
| `Index`（`node[0]`） | `JsonArray` |

示例：

```kotlin
val config = Config("config.json")

config["test"]["a1"] = json("a" to 1)
// 自动创建 {"test": {"a1": {"a": 1}}}

config["list"][2] = "c"
// 自动创建 {"list": [null, null, "c"]}

config["matrix"][1][0] = 9
// 自动创建 {"matrix": [null, [9]]}
```

边界规则：

- 如果路径上的已有值**不是所需容器**（例如 `config["x"] = 1` 后执行 `config["x"]["y"] = 2`），抛 `TypeError`，不会静默覆盖已有数据。
- 路径上的已有值为 `JsonNull` 时，写入会把它替换为所需容器。
- 数组下标必须是 `0` 或正整数；下标大于当前长度时用 `JsonNull` 填充中间位置，写入后数组长度为 `index + 1`。
- 读取时如果路径中途遇到非对象 / 非数组（例如对数字继续 `["key"]`），严格读取抛 `TypeError`；`exists`、`isNull`、`contains`、`toJsonElement()` 这类探测接口返回 `null` / `false`。
- 删除数组元素后，后面的元素下标会前移。

---

## 类型转换与默认值

以配置值 `"b" to 2.1f` 为例：

```kotlin
config["test"]["b"].toFloat       // 2.1f
config["test"]["b"].toDouble      // 2.1
config["test"]["b"].toInt         // 抛 TypeError（有小数部分）
config["test"]["b"].toInt(0)      // 0
config["test"]["b"].toIntOrNull() // null
```

- 数值转换接受 JSON 数字和可解析的数字字符串（如 `"123"`）；布尔值不能当数字。
- `toInt` / `toLong` 使用精确转换：`2.0` 这类值为整数的 JSON 数字可以转换，`2.1` / `2.55` / 超出范围的值抛 `TypeError`。
- `toFloat` / `toDouble` 拒绝 `NaN` 与无穷大。
- 布尔转换只接受 JSON 布尔值或字符串 `"true"` / `"false"`（忽略大小写与首尾空白）。
- `toStr` 返回基本类型的字符串形式；对象、数组、`null` 抛 `TypeError`。
- JSON `null` 与「配置项缺失」不同：缺失在直接读取时抛 `ConfigException`，`null` 在直接读取时抛 `TypeError`；两者的 `xxxOrNull()` 都返回 `null`。

---

## 异常

| 异常 | 父类 | 触发条件 |
| --- | --- | --- |
| `ConfigException` | `RuntimeException` | 配置文件不是合法 JSON、根节点不是 JSON 对象、配置项缺失（`requireJsonElement` / 直接类型读取）、数组下标为负 |
| `TypeError` | `ConfigException` | 配置值类型与期望不符（如 `2.1f.toInt`）、路径中途容器类型不匹配、根替换值不是 JSON 对象 |
| `IllegalArgumentException` | `RuntimeException` | `Config` 构造时路径是已存在的文件夹；`fileToJsonObject` 读取到非对象根 |

> [!IMPORTANT]
> `TypeError` 继承 `ConfigException`，`ConfigException` 继承 `RuntimeException`；需要区分「缺失」与「类型错误」时分别捕获，或者用 `toIntOrNull()` / `toInt(default)` 避免异常。

---

## 持久化与线程安全

- **自动保存**：`config[key] = value`、`config[index] = value`、`node[...] = ...`、`replaceRoot` / `set(value)`、`remove`、`removeAt`、`clear`、`clearAt` 成功后都会立即写回文件。
- **手动保存 / 重载**：`save()` 强制写回当前内存根对象；`reload()` 丢弃内存修改并重新读取文件。
- **编码与格式**：UTF-8；写入时使用美化输出（`setPrettyPrinting`）并关闭 HTML 转义（`disableHtmlEscaping`）。
- **原子写入**：先写入同目录下的 `<文件名>.tmp`，再用 `Files.move(..., REPLACE_EXISTING, ATOMIC_MOVE)` 替换目标文件；平台不支持原子移动时回退为普通替换移动。
- **线程安全**：`Config` 使用 `ReentrantLock` 保护根对象的读写与写盘；对外返回的 `JsonObject` / `JsonElement` 都是深拷贝，外部修改副本不会影响内部状态。
- **批量写入**：当前没有批量事务 API，每次赋值都会写一次文件；需要连续修改大量字段时可以将新根对象一次 `set` 进去。

---

## 日志

`Config.kt` 统一使用 Apache Log4j，Logger 名为 `Core`（`LogManager.getLogger("Core")`）；格式与 PatternLayout 遵循 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)。

| 级别 | 事件 | 示例正文 |
| --- | --- | --- |
| `INFO` | 创建 / 加载 / 重载 / 保存 / 根替换 / 设置 / 删除 / 清空 | `config loaded: config.json (3 root keys)`、`config set: config.json test.a1` |
| `DEBUG` | 写盘细节、创建缺失容器、空文件回退为空对象、缺失键、`fileToJsonObject` 读取 | `config file written: config.json`、`creating config object for path: test.a1` |
| `TRACE` | `json()` / `toJson()` 构建转换、节点访问、路径解析、状态探测、类型化读取、被设置的值 | `config resolve path: config.json test.a1 (strict=true)` |
| `WARN` | 类型不匹配、根替换被拒绝、`fileToJsonObject` 根不是对象 | `config type mismatch: TypeError: 配置项 test.a1.b 不是可转换为 Int 的整数` |
| `ERROR` | 配置文件解析失败、配置根不是对象、配置路径是文件夹 | `failed to parse config file: config.json` |

> [!TIP]
> 日志正文包含配置文件路径与配置路径（对象键用点号、数组下标用 `[index]`，例如 `test.a1[0].name`），便于按文件名或键名检索。日志级别默认由 Log4j 配置决定；需要看到 `TRACE` / `DEBUG` 时请在 `log4j2.xml` 中调整根 Logger 或 `Core` Logger 的级别。

---

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `config["a"]["b"].toInt` 抛 `ConfigException: 配置项不存在` | 路径缺失 | 先写入，或使用 `toInt(default)` / `toIntOrNull()` |
| `toInt` 抛 `TypeError`，但值看起来是数字 | 值是小数（如 `2.1f`）或超出 `Int` 范围；也可能是布尔值 | 改用 `toFloat` / `toDouble`；需要整数时用 `toInt(default)` 或先写入整数 |
| `config = json(...)` 编译不通过 | `config` 是 `val`，没有可赋值属性 | 使用 `config.set(json(...))` 或 `config.replaceRoot(...)` |
| 读取到的 `JsonObject` 改了但文件没变 | `toJsonObject()` / `toJsonElement()` 返回副本 | 通过 `config[...] = ...` / `node[...] = ...` 写入，或 `replaceRoot` 后自动保存 |
| 每次赋值都写文件，担心性能 | 写操作默认自动保存 | 先构造完整的 `JsonObject`，再一次性 `config.set(...)` |
| 看不到 `INFO` / `TRACE` 日志 | Log4j 默认级别或未配置 `log4j2.xml` | 在 `log4j2.xml` 中设置根 Logger / `Core` Logger 的级别为 `TRACE` / `DEBUG` / `INFO` |
| 配置文件损坏后启动失败 | 抛 `ConfigException` 且记录了 `ERROR` 日志 | 查看 `@Core` 的 `failed to parse config file` 日志，修复 JSON 或删除损坏文件让它重建 |

## 相关

- 日志与异常：[Log4jAndErrors](Log4jAndErrors.md)
- 插件生命周期与数据目录：[PluginManager](PluginManager.md)
- 插件配置加载（`plugins.json`）：[PluginConfigLoader](PluginConfigLoader.md)
- 命名规则（文件 / 成员命名）：[naming-conventions](../../naming-conventions.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)