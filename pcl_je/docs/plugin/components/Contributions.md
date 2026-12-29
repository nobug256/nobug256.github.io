# 贡献接口、作用域与 `WindowController`

`org.pcl_je.plugin` 中供插件实现或接收的接口与作用域。注解文档关注「怎么声明」，这里给出「接口长什么样」以及每个接口的完整示例。

- 源码：[Contributions.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Contributions.kt)
- 页面上下文与方法：见 [Navigation](Navigation.md)

> [!NOTE]
> 下标里所有接口都由加载器**反射实例化实现类**后调用，因此实现类必须提供无参构造；`@Composable` 方法不要写成顶层函数再反射调用。

## 目录

1. [`PageContribution`](#pagecontribution)
2. [`SidebarContribution`](#sidebarcontribution)
3. [`TitleBarContribution`](#titlebarcontribution)
4. [`TitleBarButtonContribution`](#titlebarbuttoncontribution)
5. [`WindowController`](#windowcontroller)
6. [`TitleBarScope`](#titlebarscope)
7. [`TitleBarButtonScope`](#titlebarbuttonscope)

---

## `PageContribution`

页面正文贡献点（右侧主内容区）。`Content` 收到当前页面的 `PageScope`。

```kotlin
interface PageContribution {
    /** 标题栏导航按钮使用的 SVG 图标，null 表示纯文字 */
    val iconSvg: String? get() = null

    @Composable
    fun Content(scope: PageScope)
}
```

| 成员 | 说明 |
| --- | --- |
| `iconSvg` | 可选。默认标题栏的页面按钮按 18dp 渲染，随选中态着色；`null` / 空串为纯文字 |
| `Content(scope)` | 页面主体。标准 Composable，可用 `remember`、`LaunchedEffect`、`scope` 的导航/会话/标题方法 |

### 示例：带参数、计数与跳转的页面

```kotlin
@PclPage(
    id = "com.example:page/main",
    title = "Demo",
    sidebarWidthDp = 220,
    plugin = "com.example:demo"
)
class MainPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        // scope.session 与同一页面的侧边栏共享
        var count by remember(scope.route.instanceId) {
            mutableStateOf(scope.session.get<Int>("count") ?: 0)
        }

        Column(modifier = Modifier.padding(24.dp)) {
            Text("页面 id：${scope.route.pageId}", color = Color.White)
            Text("计数：$count", color = Color.White)

            androidx.compose.material3.Button(onClick = {
                count += 1
                scope.session["count"] = count   // 侧边栏可以读到同一个值
            }) { Text("+1") }

            androidx.compose.material3.Button(onClick = {
                scope.push(
                    pageId = "com.example:page/detail",
                    args = mapOf("instance" to "BMTNII")
                )
            }) { Text("打开详情") }
        }
    }
}
```

---

## `SidebarContribution`

左侧栏贡献点，按 `@PclPage.sidebarWidthDp` 预留宽度。`Content` 收到与页面正文**相同**的 `PageScope`。

```kotlin
interface SidebarContribution {
    @Composable
    fun Content(scope: PageScope)
}
```

### 示例：读取共享会话的侧边栏

```kotlin
@PclSidebar(id = "com.example:sidebar/main", pageId = "com.example:page/main", plugin = "com.example:demo")
class MainSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val count: Int = scope.session.get("count") ?: 0
        Column(modifier = Modifier.padding(16.dp)) {
            Text("Demo 侧边栏", color = Color.White)
            Text("页面计数：$count", color = Color(0xFFC9D6F2))
            Text("实例：${scope.arg("instance", "（无）")}", color = Color(0xFFC9D6F2))
        }
    }
}
```

| 说明 | 内容 |
| --- | --- |
| 宽度 | 由页面的 `sidebarWidthDp` 决定，> 0 才会显示 |
| 多个侧边栏 | 同一页面可挂多个，按 `order` 纵向排列并均分高度 |
| 背景 | 宿主提供 `boxColor`；内容只需绘制自己 |

---

## `TitleBarContribution`

整条标题栏贡献点。

```kotlin
interface TitleBarContribution {
    @Composable
    fun Content(scope: TitleBarScope)
}
```

### 示例：自定义标题栏

```kotlin
@PclTitleBar(id = "com.example:titlebar/main", order = 10, plugin = "com.example:demo")
class DemoTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.CENTER)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

想直接复用骨架时可调用 `DefaultTitleBar(scope)` 或 `DetailTitleBar(scope)`（见 [DefaultTitleBar](DefaultTitleBar.md)、[DetailTitleBar](DetailTitleBar.md)）。

---

## `TitleBarButtonContribution`

标题栏按钮贡献点。

```kotlin
interface TitleBarButtonContribution {
    /** 按钮图标 SVG；null 表示没有图标（自定义外观时可忽略） */
    val iconSvg: String? get() = null

    @Composable
    fun Content(scope: TitleBarButtonScope)
}
```

内置加载器会把接口的 `iconSvg` 存入 `TitleBarButtonDescriptor.iconSvg`；基类 `IconTitleBarButtonContribution` 会读取它渲染。按钮完全自定义外观时直接实现本接口即可。

### 示例：文字按钮 + 图标按钮

```kotlin
// 完全自定义：显示当前页面标题，点击回到主页
@PclTitleBarButton(
    id = "com.example:titlebar-button/home",
    titleBarId = "",                      // 通配：所有标题栏都显示
    position = TitleBarButtonPosition.START,
    order = 50,
    plugin = "com.example:demo"
)
class HomeButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        androidx.compose.material3.TextButton(
            onClick = { scope.navigator?.selectRoot("pcl:page/launch") }
        ) {
            Text(scope.route?.let { "主页" } ?: "主页", color = Color.White)
        }
    }
}

// 使用便捷基类（图标 + 点击动作）
@PclTitleBarButton(
    id = "com.example:titlebar-button/back",
    titleBarId = "pcl:titlebar/detail",   // 只放在详情标题栏
    position = TitleBarButtonPosition.START,
    order = 5,
    tooltip = "返回上一页",
    plugin = "com.example:demo"
)
class BackButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFFFFF" d="M15 5l-7 7 7 7z"/></svg>"""

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.back()
    }
}
```

---

## `WindowController`

窗口控制抽象，使 UI 层与具体窗口实现（Compose `Window` / 测试桩）解耦。桌面端由 `Main.kt` 实现并传给 `PclApp`。

```kotlin
interface WindowController {
    fun minimize()
    fun toggleMaximize() {}
    fun close()
    val isMaximized: Boolean get() = false
}
```

### 示例：测试/预览桩

```kotlin
class FakeWindowController : WindowController {
    var minimized = false
    var maximized = false
    var closed = false

    override fun minimize() { minimized = true }
    override fun toggleMaximize() { maximized = !maximized }
    override fun close() { closed = true }
    override val isMaximized: Boolean get() = maximized
}
```

`Main.kt` 里的真实实现：

```kotlin
val controller = remember(window) {
    object : WindowController {
        override fun minimize() { window.isMinimized = true }
        override fun toggleMaximize() {
            window.extendedState =
                if (isMaximized) Frame.NORMAL else Frame.MAXIMIZED_BOTH
        }
        override fun close() {
            loaded.close()
            exitApplication()
        }
        override val isMaximized: Boolean
            get() = (window.extendedState and Frame.MAXIMIZED_BOTH) == Frame.MAXIMIZED_BOTH
    }
}
```

---

## `TitleBarScope`

标题栏的上下文：导航、窗口控制、当前页面信息与注册表访问。宿主 `PclApp` 构造它并传给 `TitleBarContribution.Content`；`DefaultTitleBar` / `DetailTitleBar` / 自定义标题栏都通过它工作。

> [!NOTE]
> 在 `PclApp` 宿主里，标题栏会拿到两个 `TitleBarScope`：传给滑动主体的 scope 把 `hideEndButtons` 设为 `true`（`buttons(END)` 返回空列表，避免和宿主重复渲染）；另一个 scope 交给宿主在右侧固定渲染 END 按钮组，并在标题栏切换时淡入淡出。独立调用 `DefaultTitleBar` / `TitleBarButtonGroup` 时默认值 `false`，行为不变。

```kotlin
class TitleBarScope(
    val titleBarId: String,
    val selectedPageId: String,
    val window: WindowController,
    val registries: PclRegistries,
    val appTitle: String = "PCL Java Edition",
    val route: PageRoute? = null,
    val pageTitle: String = "",
    val navigator: PageNavigator? = null,
    navigate: (String) -> Unit = { id -> navigator?.selectRoot(id) ?: Unit },
    hideEndButtons: Boolean = false // 宿主内部使用：隐藏 END 分区按钮
) {
    fun selectPage(pageId: String)
    fun pages(): List<PageDescriptor>
    fun buttons(position: TitleBarButtonPosition): List<TitleBarButtonDescriptor>

    val canGoBack: Boolean
    fun back(): Boolean
    fun pushPage(pageId: String, args: Map<String, String> = emptyMap()): Boolean
}
```

| 成员 | 说明 |
| --- | --- |
| `titleBarId` | 当前标题栏 ID（由页面 `titleBarId` 或默认标题栏解析而来），决定哪些按钮可见 |
| `selectedPageId` | 当前页面 ID；没有页面时为空串 |
| `window` | 窗口控制（最小化 / 最大化 / 关闭 / 是否最大化） |
| `registries` | 全部注册表（已冻结） |
| `appTitle` | 应用标题，宿主传入，默认 `"PCL Java Edition"` |
| `route` | 当前路由（含参数与 `instanceId`）；没有可用页面时为 `null` |
| `pageTitle` | 当前页面标题，页面调用 `PageScope.setTitle` 后自动更新 |
| `navigator` | 当前页面导航器；可用它实现返回、push 或读取 `stack` |
| `selectPage(pageId)` | 请求切换到指定**顶级**页面（宿主用 `selectRoot`，非顶级 / 不存在会被忽略） |
| `pages()` | 显示在导航中的顶级页面（`topLevel = true`），已按 `(order, id)` 排序 |
| `buttons(position)` | 挂载到当前标题栏该分区的按钮（含 `titleBarId = ""` 的通配按钮），已排序。在 `PclApp` 的滑动主体 scope 中，`END` 分区恒为空列表（由宿主固定渲染） |
| `canGoBack` | 当前路由是否多于一个（可返回） |
| `back()` | 返回上一页；在根页面返回 `false` |
| `pushPage(pageId, args)` | 打开子页面；页面不存在返回 `false` |

### 示例：带返回按钮与子页面入口的自定义标题栏

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/demo",
    order = 20,
    plugin = "com.example:demo"
)
class DemoTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(
            modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (scope.canGoBack) {
                TextButton(onClick = { scope.back() }) { Text("返回", color = Color.White) }
            }
            Text(
                text = scope.pageTitle.ifBlank { scope.appTitle },
                color = Color.White,
                modifier = Modifier.widthIn(max = 260.dp),
                maxLines = 1
            )

            scope.pages().forEach { page ->
                TextButton(onClick = { scope.selectPage(page.id) }) {
                    Text(page.title, color = Color.White)
                }
            }

            TextButton(onClick = {
                scope.pushPage("com.example:page/detail", mapOf("instance" to "BMTNII"))
            }) { Text("打开详情", color = Color.White) }

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

> [!TIP]
> `scope.pages()` 只返回顶级页面；想让页面出现在 Tab 中，保留 `@PclPage(topLevel = true)`（默认值）。

---

## `TitleBarButtonScope`

按钮渲染时收到的上下文。宿主 `TitleBarButtonGroup` 为每个按钮创建它。

```kotlin
class TitleBarButtonScope(
    val titleBarId: String,
    val selectedPageId: String,
    val window: WindowController,
    val descriptor: TitleBarButtonDescriptor,
    val registries: PclRegistries,
    val route: PageRoute? = null,
    val navigator: PageNavigator? = null
)
```

| 成员 | 说明 |
| --- | --- |
| `titleBarId` | 当前标题栏 ID |
| `selectedPageId` | 当前页面 ID |
| `window` | 窗口控制 |
| `descriptor` | 当前按钮描述符（`id`、`position`、`titleBarId`、`tooltip`、`iconSvg`） |
| `registries` | 全部注册表 |
| `route` | 当前路由；没有页面时为 `null` |
| `navigator` | 当前页面导航器；可调用 `selectRoot` / `push` / `back` |

### 示例：最大化按钮与「打开当前页详情」按钮

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/maximize",
    titleBarId = "",                    // 通配
    position = TitleBarButtonPosition.END,
    order = -10,
    tooltip = "最大化 / 还原",
    plugin = "com.example:demo"
)
class MaximizeButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="none" stroke="#FFFFFF" stroke-width="1.5"/></svg>"""

    override fun onClick(scope: TitleBarButtonScope) {
        scope.window.toggleMaximize()
    }
}

@PclTitleBarButton(
    id = "com.example:titlebar-button/detail",
    titleBarId = "pcl:titlebar/default",
    position = TitleBarButtonPosition.START,
    order = 30,
    tooltip = "详情",
    plugin = "com.example:demo"
)
class DetailButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        TextButton(onClick = {
            // 用当前页面 ID 作为参数打开详情页
            scope.navigator?.push(
                "com.example:page/detail",
                mapOf("from" to scope.selectedPageId)
            )
        }) { Text("详情", color = Color.White) }
    }
}
```

> [!IMPORTANT]
> 按钮作用域没有 `selectPage`，但可以通过 `scope.navigator?.selectRoot(pageId)` 切到顶级页面；更推荐把「切换 Tab」的逻辑放在 `TitleBarScope`。

## 相关

- 页面导航：[Navigation](Navigation.md)
- 描述符：[Descriptors](Descriptors.md)
- 按钮便捷基类：[IconTitleBarButtonContribution](IconTitleBarButtonContribution.md)
- 注册表：[PclRegistries](PclRegistries.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
