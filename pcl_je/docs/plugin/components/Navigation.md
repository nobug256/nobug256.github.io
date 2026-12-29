# 页面导航：`PageRoute`、`PageSession`、`PageScope` 与 `PageNavigator`

这一组类型负责「当前显示哪个页面、如何打开子页面、如何返回、如何把参数和状态交给页面」。
源码：[Navigation.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Navigation.kt)（包 `org.pcl_je.plugin`，纯 Kotlin，不依赖任何具体页面）。

> [!NOTE]
> 为什么要有导航栈？启动页、下载页这样的**顶级页面**适合固定在标题栏上；而「实例设置」这类
> 页面只有在选中某个实例后才有意义，它需要**参数**（实例名），并且需要一个**返回按钮**回到来源页。
> 导航器用一个全局的栈来解决这两件事：顶级页面切根，子页面入栈/出栈。

## 一次打开由哪些对象组成

```text
DefaultPageNavigator（栈）
└─ PageRoute          一次具体的打开：pageId + args + instanceId
   └─ PageScope       交给页面和侧边栏的上下文：route / session / title / navigator
      └─ PageSession  这次打开私有的状态容器
```

- **同一条路由**的 `scopeFor(route)` 始终返回同一个 `PageScope`，所以页面和它的侧边栏拿到的是同一个 `session`。
- 每次 `push` 都会生成新的 `instanceId`，因此「同一页面的第二次打开」拥有全新的会话，互不影响。
- 路由被弹出时，导航器只是从栈中移除它；若旧页面还在播放退出动画，它手里的 scope 依然可用，动画结束后随之回收。

---

## `PageRoute`

描述「当前打开的是哪个页面」。

```kotlin
data class PageRoute(
    val pageId: String,
    val args: Map<String, String> = emptyMap(),
    val instanceId: String = newInstanceId()
) {
    fun arg(key: String, default: String = ""): String = args[key] ?: default
}
```

| 成员 | 说明 |
| --- | --- |
| `pageId` | 对应 `@PclPage.id` |
| `args` | 打开页面时传入的字符串参数表，推荐用来传实例 ID、筛选条件等 |
| `instanceId` | 自动生成的唯一标识（形如 `page-1`），区分同一页面的多次打开 |
| `arg(key, default = "")` | 读取参数；不存在时返回 `default` |

### 示例：构造并读取参数

```kotlin
val route = PageRoute(
    pageId = "com.example:page/detail",
    args = mapOf("instance" to "BMTNII")
)

val instance = route.arg("instance")           // "BMTNII"
val missing = route.arg("world", "overworld")  // 没有传 world → 使用默认值
```

### 示例：给路由生成一个字符串，用作 key

```kotlin
// 同一个实例、同一个页面只保留一个 Detail 路由
if (scope.route.pageId == "com.example:page/detail" &&
    scope.arg("instance") == "BMTNII") {
    // 已经在看这个实例了
}
```

> [!TIP]
> 参数只接受 `String`，复杂数据可以存到插件的状态对象里，用字符串作 key；这样路由本身保持可比较、易调试。

---

## `PageSession`

与一条具体路由绑定的、可观察的状态容器。页面、侧边栏以及标题栏（通过 `scope.route` 读取参数）都能使用它。

```kotlin
class PageSession {
    operator fun <T> get(key: String): T?
    operator fun <T> set(key: String, value: T)
    fun remove(key: String)
    fun clear()
    fun contains(key: String): Boolean
    val keys: Set<String>
}
```

| 成员 | 说明 |
| --- | --- |
| `session[key]`（读取） | 按类型读取；类型不匹配时与普通 Map 一样抛 `ClassCastException` |
| `session[key] = value` | 写入；写入 `null` 等价于 `remove` |
| `remove(key)` | 删除一项 |
| `clear()` | 清空当前会话 |
| `contains(key)` / `keys` | 判断与枚举 |

### 示例：页面与侧边栏共享同一个会话

```kotlin
// 页面正文：写入当前选中的实例
@Composable
override fun Content(scope: PageScope) {
    var selected by remember { mutableStateOf(scope.arg("instance")) }

    Text(selected, color = Color.White)

    RippleBox(onClick = {
        selected = "BMTNII"
        scope.session["selectedInstance"] = selected
    }) {
        Text("选择 BMTNII", color = Color.White)
    }
}

// 同一页面的侧边栏：读同一个 session
@Composable
override fun Content(scope: PageScope) {
    val selected: String? = scope.session["selectedInstance"]
    Text(selected ?: "尚未选择实例", color = Color.White)
}
```

> [!IMPORTANT]
> `PageSession` 只活在这条路由存在期间（包括退出动画）。回到根页面后再次 `push` 同一个页面会得到**新的**会话；
> 想跨页面、跨启动保存的配置、缓存或列表，应放在插件的状态对象或 `PluginContext.dataDirectory` 下的文件中。

---

## `PageScope`

页面、侧边栏拿到的「当前页面上下文」。由导航器创建（构造函数为 `internal`），插件只需要消费它。

```kotlin
class PageScope internal constructor(
    val route: PageRoute,
    val navigator: PageNavigator,
    val session: PageSession,
    titleState: MutableState<String>
) {
    val title: State<String>
    val currentTitle: String
    fun setTitle(title: String)
    fun push(pageId: String, args: Map<String, String> = emptyMap()): Boolean
    fun back(): Boolean
    fun arg(key: String, default: String = ""): String
}
```

| 成员 | 说明 |
| --- | --- |
| `route` | 当前路由（含参数与实例 ID） |
| `navigator` | 全局导航器；需要更多控制时可直接使用 |
| `session` | 本次打开的会话状态 |
| `title` | 页面标题（Compose `State<String>`），标题栏读取它自动刷新 |
| `currentTitle` | 当前标题的普通值 |
| `setTitle(title)` | 修改标题，`DetailTitleBar` / 自定义标题栏的 `pageTitle` 自动更新 |
| `push(pageId, args)` | 打开子页面（入栈）；页面不存在返回 `false` |
| `back()` | 返回上一页；已在根页面返回 `false` |
| `arg(key, default)` | 读取当前路由参数 |

### 示例：页面内打开带参数的详情页、修改标题、返回

```kotlin
@Composable
override fun Content(scope: PageScope) {
    // 标题随实例变化：进入页面时是默认标题，拿到实例后改成“实例设置 - BMTNII”
    LaunchedEffect(scope.route.instanceId) {
        val instance = scope.arg("instance", "未选择")
        scope.setTitle("实例设置 - $instance")
    }

    Column(modifier = Modifier.padding(24.dp)) {
        Text("当前标题：${scope.currentTitle}", color = Color.White)

        Button(onClick = {
            // 传入参数打开详情页；返回 false 说明目标页面没有注册
            scope.push(
                pageId = "com.example:page/detail",
                args = mapOf("instance" to scope.arg("instance"))
            )
        }) { Text("打开详情") }

        Button(onClick = { scope.back() }) { Text("返回") }
    }
}
```

---

## `PageNavigator`

全局页面栈的接口。默认实现是 `DefaultPageNavigator`，由 `PclApp` 创建并传给页面；测试或自定义宿主可以直接实现它。

```kotlin
interface PageNavigator {
    val current: PageRoute?
    val canGoBack: Boolean
    val stack: List<PageRoute>
    fun push(pageId: String, args: Map<String, String> = emptyMap()): Boolean
    fun back(): Boolean
    fun selectRoot(pageId: String): Boolean
    fun scopeFor(route: PageRoute): PageScope
}
```

| 成员 | 说明 |
| --- | --- |
| `current` | 当前路由；没有任何页面时为 `null`（Compose 状态，读取方自动重组） |
| `canGoBack` | 栈内是否多于一个页面 |
| `stack` | 从根到栈顶的完整路由列表 |
| `push(pageId, args)` | 打开子页面入栈；页面不存在返回 `false` |
| `back()` | 弹出一页；已在根页面返回 `false` |
| `selectRoot(pageId)` | 切换到某个**顶级**页面并清空栈；页面不存在或不是顶级页面返回 `false` |
| `scopeFor(route)` | 获取路由对应的作用域；同一条路由多次调用返回同一实例 |

### 示例一：直接使用默认实现

```kotlin
val registries = PclRegistries().apply { /* 注册页面…… */ }

// 从指定页面开始（不存在或为 null 时回退到默认页面）
val navigator: PageNavigator = DefaultPageNavigator(
    registries = registries,
    initialPageId = "pcl:page/launch"
)

val opened = navigator.push(
    "com.example:page/detail",
    mapOf("instance" to "BMTNII")
)
if (!opened) {
    // 页面不存在，栈没有变化
}

while (navigator.canGoBack) {
    navigator.back()
}
```

### 示例二：用 Log4j 记录导航日志的导航器

需要自定义行为（日志、埋点、测试桩）时实现接口，把实际工作委托给默认实现；日志走 Apache Log4j（格式见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)）：

```kotlin
import org.apache.logging.log4j.LogManager
import org.apache.logging.log4j.Logger

class Log4jNavigator(
    private val delegate: PageNavigator
) : PageNavigator {
    private val logger: Logger = LogManager.getLogger("Core")

    override val current: PageRoute? get() = delegate.current
    override val canGoBack: Boolean get() = delegate.canGoBack
    override val stack: List<PageRoute> get() = delegate.stack

    override fun push(pageId: String, args: Map<String, String>): Boolean {
        logger.info("push $pageId $args")
        return delegate.push(pageId, args)
    }

    override fun back(): Boolean {
        logger.info("back from ${delegate.current?.pageId}")
        return delegate.back()
    }

    override fun selectRoot(pageId: String): Boolean {
        logger.info("select root $pageId")
        return delegate.selectRoot(pageId)
    }

    override fun scopeFor(route: PageRoute): PageScope = delegate.scopeFor(route)
}
```

把自定义导航器传给宿主：

```kotlin
val base = DefaultPageNavigator(loaded.registries)
val navigator = Log4jNavigator(base)   // 日志输出形如 @Core [Log4jNavigator.push:14 INFO](...) push com.example:page/main {}

PclApp(
    registries = loaded.registries,
    windowController = controller,
    navigator = navigator
)
```

---

## `DefaultPageNavigator`

```kotlin
class DefaultPageNavigator(
    private val registries: PclRegistries,
    initialPageId: String? = null
) : PageNavigator
```

| 行为 | 说明 |
| --- | --- |
| 初始化 | 有 `initialPageId` 且该页面已注册时用页面标题作为初始标题；否则使用 `registries.defaultPage()`（`isDefault` 优先，否则 `order` 最小者）；没有任何页面时栈为空 |
| `push` | 校验 `registries.pages[pageId]` 存在；每次创建 `PageRoute(pageId, args.toMap())` 与新的 `PageScope`，标题初始为页面注解的 `title` |
| `back` | 栈大小 ≤ 1 时返回 `false`；否则弹出栈顶并释放它的 scope |
| `selectRoot` | 页面必须存在且 `topLevel = true`；已经只打开该根页面时直接返回 `true`（不重建，标题与会话保留）；否则清空旧栈并建立新根 |
| `scopeFor` | 未找到时创建一个（标题取页面注解的 `title`）；已找到时返回缓存实例 |

### 示例：只能在子页面里显示的设置页

```kotlin
@PclPage(
    id = "com.example:page/detail",
    title = "详情",
    titleBarId = "pcl:titlebar/detail",
    topLevel = false,
    plugin = "com.example:demo"
)
class DetailPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val instance = scope.arg("instance")
        LaunchedEffect(instance) { scope.setTitle("实例设置 - $instance") }
        Text("正在查看 $instance", color = Color.White)
    }
}
```

`topLevel = false` 带来两个效果：

1. 默认标题栏的页面导航（`scope.pages()`）**不会**显示它；
2. `selectRoot("com.example:page/detail")` 会返回 `false`，只能通过 `push` 打开。

返回则由标题栏完成：`titleBarId = "pcl:titlebar/detail"` 使用内置的 `DetailTitleBar`，当 `canGoBack` 为 true 时显示返回箭头并调用 `back()`。

### 示例：用 `PclApp` 指定初始页面

```kotlin
PclApp(
    registries = loaded.registries,
    windowController = controller,
    navigator = DefaultPageNavigator(
        registries = loaded.registries,
        initialPageId = "pcl:page/download"
    )
)
```

---

## 常见组合与坑

| 场景 | 做法 |
| --- | --- |
| 顶部 Tab 切换 | `scope.selectPage(page.id)`（`TitleBarScope`），只对顶级页面生效 |
| 打开详情子页 | `scope.push("...id...", mapOf("instance" to id))`（页面内用 `PageScope.push`，标题栏用 `TitleBarScope.pushPage`） |
| 详情页返回 | `scope.back()`（`PageScope` / `TitleBarScope` 都有；按钮场景用 `scope.navigator?.back()`） |
| 子页面动态标题 | 在页面里 `LaunchedEffect(...) { scope.setTitle("...") }`，标题栏读 `scope.pageTitle` |
| 页面与侧边栏共享选择项 | 写 `scope.session["key"]`，两边取同一个 `PageScope` |
| 禁用选择已不存在的页面 | `push` / `selectRoot` 都返回 `false`，不会改栈 |
| 想持久化状态 | 写到插件自己的状态对象或 `PluginContext.dataDirectory` 下的文件 |

> [!CAUTION]
> 不要长期持有某个 `PageScope` 并期望它在页面被弹出后继续有效；它代表「这一次打开」。跨页面的状态请放在插件级对象里。

## 相关

- 宿主渲染与标题栏解析：[PclApp](PclApp.md)
- 详情标题栏：[DetailTitleBar](DetailTitleBar.md)
- 页面与侧边栏注解：[`@PclPage`](../annotation/PclPage.md)、[`@PclSidebar`](../annotation/PclSidebar.md)
- 作用域成员：[Contributions](Contributions.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
