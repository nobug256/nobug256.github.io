# `PclApp`（宿主主界面）

`org.pcl_je.ui.plugin.host.PclApp` 是宿主界面的根 Composable：按当前页面选择标题栏、渲染主内容区与侧边栏，并管理页面导航（`PageNavigator`）与侧边栏宽度动画。

- 源码：[PclApp.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/host/PclApp.kt)
- 页面导航：[Navigation](Navigation.md)
- 默认标题栏：[DefaultTitleBar](DefaultTitleBar.md)
- 标题栏解析：[PclRegistries.titleBarFor](PclRegistries.md#titlebarfor)

## `PclApp` 签名

```kotlin
@Composable
fun PclApp(
    registries: PclRegistries,
    windowController: WindowController,
    appTitle: String = "PCL Java Edition",
    overlay: @Composable () -> Unit = {},
    titleBarDragArea: @Composable (@Composable () -> Unit) -> Unit = { content -> content() },
    navigator: PageNavigator? = null
)
```

| 参数 | 说明 |
| --- | --- |
| `registries` | 已冻结的注册表 |
| `windowController` | 窗口控制（最小化 / 最大化 / 关闭），由 `Main.kt` 用 `Window` 状态实现 |
| `appTitle` | 应用标题；页面没有标题时显示它，也传给 `TitleBarScope.appTitle` |
| `overlay` | 叠加在界面最上层的 Composable，宿主用来放全局弹窗（如 `SettingsDialogHost()`） |
| `titleBarDragArea` | 包裹标题栏内容的拖拽容器；桌面端传 `{ content -> WindowDraggableArea { content() } }` 让标题栏可拖动窗口；默认直接渲染 |
| `navigator` | 可选的页面导航器；默认 `remember(registries) { DefaultPageNavigator(registries) }`。测试/预览时可传入自己的导航器或预置初始页面 |

## 渲染结构与规则

```
Box(外边距 8dp)
 └ Box(圆角 8dp 裁剪 + backgroundBrush)
    ├ 标题栏区域 (高 48dp, 背景 titleColor, 受 titleBarDragArea 包裹)
    │   ├ 标题栏主体 Content(TitleBarScope)（新标题从右滑入，旧标题向左滑出）
    │   └ END 按钮组（固定在右侧，切换标题栏时淡入淡出）
    ├ 内容区 (顶部内边距 48dp)
    │   ├ 页面区域 (左侧内边距 = 侧边栏宽度动画值)
    │   │   └ 当前页面 Content(PageScope)
    │   └ 侧边栏区域 (宽 = 侧边栏宽度动画值, 背景 boxColor)
    │       └ 当前页面的侧边栏（按 order 纵向均分高度）
    └ overlay()
```

| 规则 | 说明 |
| --- | --- |
| 默认页面 | `navigator.current` 初始为 `initialPageId`（若提供且已注册）否则 `registries.defaultPage()`；没有页面时 `route == null` |
| 标题栏选择 | 有页面：`registries.titleBarFor(selectedPage)`（`titleBarId` 为空用默认；指定且存在用指定；不存在警告并回退默认）。没有页面：`registries.defaultTitleBar()` |
| 标题栏上下文 | `TitleBarScope` 包含 `route`、`pageTitle`（页面调用 `setTitle` 后的标题，否则页面 `title`，再否则 `appTitle`）、`navigator`（宿主导航器）等。传给滑动主体的 scope 设置了内部标记隐藏 END 分区按钮，END 按钮单独用另一个 scope 由宿主固定渲染 |
| 标题栏动画 | 标题栏 ID 变化时（`contentKey = descriptor?.id`）：主体用 220ms `EaseInOutExpo` 水平滑动——**新标题从右侧进入、旧标题从左侧退出**（`push` 与返回按钮一致）；END 分区按钮固定在右侧，只做 220ms 淡入淡出。同一标题栏 ID 跨页面复用时不播放切换动画 |
| 标题栏缺失 | 有页面时按 `page.titleBarId` → 默认标题栏的顺序解析，结果为空；没有可用页面时 `defaultTitleBar()` 也为空；此时标题栏区域左上角显示 `appTitle` 纯文本 |
| 页面切换 | 由 `TitleBarScope.selectPage` / 页面 `PageScope.push` 等改变导航器；默认标题栏的 Tab 只显示顶级页面（`topLevel = true`） |
| 子页面 | 通过 `push(pageId, args)` 进入；同一个 `PageRoute.instanceId` 对应同一个 `PageScope`（带独立 `PageSession` 与可修改的 `title`） |
| 页面渲染 | `key(route.instanceId) { content(pageScope) }`；返回上一页时根页面不重建（同一 `instanceId` 的 scope 保持不变） |
| 页面为空 | 内容区居中显示 `"没有可用的页面，请检查插件配置。"` |
| 侧边栏 | 宽度由页面的 `sidebarWidthDp` 决定；切换页面时用 220ms `EaseInOutExpo` 动画；同一页面的多个侧边栏按 `order` 排序后均分高度 |
| 侧边栏为空 | 不渲染任何侧边栏；无页面的页面区域不被裁剪 |
| 标题栏 ID | 传给标题栏的 `TitleBarScope.titleBarId` 是解析出的标题栏 ID，按钮按它 + 通配过滤 |
| 动画 | 页面切换：垂直位移 + 淡入淡出；侧边栏切换：水平位移 + 淡入淡出；页面切换动画的 key 含页面和参数 |
| overlay | 位于根容器最上层，覆盖整个窗口（包括标题栏区域） |

> [!NOTE]
> `PclApp` 不会自动加载插件或创建窗口。加载由 `PluginBootstrap.load()`（或 `PluginLoader`）完成，窗口由 `Main.kt` 的 `Window { ... }` 创建，窗口控制器由调用方实现。

## 示例：桌面端标准接法

```kotlin
fun main() {
    val loaded = PluginBootstrap.load()
    application {
        Window(
            onCloseRequest = { loaded.close(); exitApplication() },
            title = "PCL Java Edition",
            undecorated = true,
            transparent = true
        ) {
            window.minimumSize = Dimension(800, 450)
            val controller = remember(window) {
                object : WindowController {
                    override fun minimize() { window.isMinimized = true }
                    override fun toggleMaximize() {
                        window.extendedState = if (isMaximized) Frame.NORMAL else Frame.MAXIMIZED_BOTH
                    }
                    override fun close() {
                        loaded.close()
                        exitApplication()
                    }
                    override val isMaximized: Boolean
                        get() = (window.extendedState and Frame.MAXIMIZED_BOTH) == Frame.MAXIMIZED_BOTH
                }
            }
            DisposableEffect(Unit) { onDispose { loaded.close() } }

            PclApp(
                registries = loaded.registries,
                windowController = controller,
                overlay = { SettingsDialogHost() },
                titleBarDragArea = { content -> WindowDraggableArea { content() } }
            )
        }
    }
}
```

## 示例：预览/测试时注入导航器与自定义标题

```kotlin
val registries = PclRegistries()
// ... 注册页面与标题栏 ...
val nav = DefaultPageNavigator(registries, initialPageId = "com.example:page/detail")

PclApp(
    registries = registries,
    windowController = FakeWindowController(),
    appTitle = "Demo 预览",
    navigator = nav,
    overlay = {}
)
```

## 示例：不启用拖拽（非桌面预览）

```kotlin
PclApp(
    registries = loaded.registries,
    windowController = controller
    // titleBarDragArea 默认就是直接渲染，不做拖拽
)
```

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 窗口全白/没有内容 | 注册表为空或所有页面被禁用 | 检查 `@Core` 的 Log4j 加载日志与 `disabledPlugins`；页面为空时内容区会显示提示文字 |
| 标题栏显示成纯文本应用标题 | 没有匹配到页面标题栏，且 `defaultTitleBar()` 为空 | 确认有 `isDefault = true` 的 `@PclTitleBar`，或 `pcl:builtin` 插件未被禁用 |
| 标题栏按钮没出现 | 按钮的 `titleBarId` 与当前标题栏 ID 不一致（且不为空） | 改用通配 `titleBarId = ""`，或设为当前标题栏的 ID |
| 点了 Tab 没反应 | `selectPage` 只接受顶级页面 | 子页面必须用 `push`；Tab 中只显示 `topLevel = true` 的页面 |
| 切换页面后侧边栏宽度不对 | 页面 `sidebarWidthDp` 为 0 或动画值尚未稳定 | 宽度是动画值，稍等 220ms；0 表示不显示侧边栏 |

## 相关

- 页面导航（`PageScope` / `PageSession` / `push`）：[Navigation](Navigation.md)
- 默认标题栏与按钮组：[DefaultTitleBar](DefaultTitleBar.md)
- 贡献接口与作用域：[Contributions](Contributions.md)
- 注册表：[PclRegistries](PclRegistries.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
