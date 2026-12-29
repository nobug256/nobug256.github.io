# `IconTitleBarButtonContribution`

`org.pcl_je.ui.plugin.host.IconTitleBarButtonContribution` 是一个写「图标 + 点击动作」按钮的抽象基类。它实现 `TitleBarButtonContribution`：渲染一个方形圆角按钮，内含 13dp 的 SVG 图标，点击时调用 `onClick(scope)`。

- 源码：[IconTitleBarButtonContribution.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/host/IconTitleBarButtonContribution.kt)
- 按钮接口：[Contributions](Contributions.md#titlebarbuttoncontribution)
- 内置窗口按钮：[BuiltinContributions](BuiltinContributions.md)

## 类签名

```kotlin
abstract class IconTitleBarButtonContribution : TitleBarButtonContribution {
    override val iconSvg: String get() = ""

    open val iconSize: Dp get() = 13.dp

    open val tintColor: Color get() = Color.White

    protected abstract fun onClick(scope: TitleBarButtonScope)

    @Composable
    override fun Content(scope: TitleBarButtonScope)
}
```

| 成员 | 说明 |
| --- | --- |
| `iconSvg` | 按钮图标的备选来源（SVG 文本）。基类优先使用 `scope.descriptor.iconSvg`（来自按钮接口实例或手动注册时传入），若为空或空白才用这里的 `iconSvg` |
| `iconSize` | 图标边长，默认 `13.dp`；按钮外壳为 `iconSize + 15.dp`（默认 28dp），点击区域为圆角 15dp 的 `RippleBox` |
| `tintColor` | 图标着色，默认白色（`ColorFilter.tint`） |
| `onClick(scope)` | 点击回调，`protected`；由 `Content` 在点击时调用 |
| `Content(scope)` | 渲染实现：`RippleBox` + `Image(svgStringToPainter(...))`，内容描述取 `descriptor.tooltip`，为空时用 `descriptor.id` |

### 示例：带图标的按钮（返回上一页）

```kotlin
private const val BACK_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFFFFF" d="M15 5l-7 7 7 7z"/></svg>"""

@PclTitleBarButton(
    id = "com.example:titlebar-button/back",
    titleBarId = "pcl:titlebar/detail",
    position = TitleBarButtonPosition.START,
    order = 0,
    tooltip = "返回上一页",
    plugin = "com.example:demo"
)
class BackTitleBarButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = BACK_SVG

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.back()
    }
}
```

### 示例：自定义图标大小与颜色（最大化 / 还原）

```kotlin
private const val MAXIMIZE_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="none" stroke="#FFFFFF" stroke-width="1.5"/></svg>"""

@PclTitleBarButton(
    id = "com.example:titlebar-button/maximize",
    titleBarId = "",
    position = TitleBarButtonPosition.END,
    order = -10,
    tooltip = "最大化 / 还原",
    plugin = "com.example:demo"
)
class MaximizeTitleBarButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = MAXIMIZE_SVG
    override val iconSize: Dp = 12.dp
    override val tintColor: Color = Color(0xFFDDE7FF)

    override fun onClick(scope: TitleBarButtonScope) {
        scope.window.toggleMaximize()
    }
}
```

### 示例：按钮里打开子页面

```kotlin
private const val INFO_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="#FFFFFF" stroke-width="1.4"/><path fill="#FFFFFF" d="M7.2 7h1.6v4.2H7.2zM7.2 4.8h1.6v1.4H7.2z"/></svg>"""

@PclTitleBarButton(
    id = "com.example:titlebar-button/info",
    titleBarId = "",
    position = TitleBarButtonPosition.START,
    order = 90,
    tooltip = "打开详情",
    plugin = "com.example:demo"
)
class InfoTitleBarButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = INFO_SVG

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.push(
            pageId = "com.example:page/detail",
            args = mapOf("from" to scope.selectedPageId)
        )
    }
}
```

### 示例：手动注册时使用图标设置器

```kotlin
context.registries.titleBarButtons.register(
    TitleBarButtonDescriptor(
        id = "com.example:titlebar-button/manual",
        order = 40,
        position = TitleBarButtonPosition.END,
        titleBarId = "com.example:titlebar/minimal",
        tooltip = "手动按钮",
        iconSvg = INFO_SVG
    ) { scope ->
        // 方式 1：直接绘制自己的按钮
        TextButton(onClick = { scope.window.close() }) { Text("×", color = Color.White) }
    }
)
```

> [!NOTE]
> `IconTitleBarButtonContribution` 的 `Content` 会优先使用 `scope.descriptor.iconSvg`（来自 `TitleBarButtonContribution` 实例的 `iconSvg` 属性，加载器会把它写入描述符）。因此如果你在子类里覆盖了 `iconSvg`，注解加载时描述符里已经有值，两处一致即可；想动态换图标，只能通过自定义 `TitleBarButtonContribution`（直接读 `scope` 或其他状态），因为基类本身不做动态切换。

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 按钮看不见 | `iconSvg` 为空或非 SVG；描述符里是空白，基类回退后仍为空 | 提供一个有效 SVG 字符串，或直接使用 `TitleBarButtonContribution` 设文字 |
| 图标颜色不随主题 | `tintColor` 默认白色，且 `ColorFilter.tint` 会覆盖 SVG 自带颜色 | 覆盖 `tintColor` 或自定义 `Content` |
| 点击没反应 | `onClick` 里用的 `scope.navigator` 为 `null`（例如脱离 `PclApp` 单独测试时） | 在完整 `PclApp` 环境里验证；或空安全处理 |
| 桌面测试不弹窗 | `WindowController` 是测试桩 | 用 `FakeWindowController` 记录调用 |
| 图标只显示一角 / 被放大或裁剪（例如窗口最小化、关闭按钮） | `SvgPainter` 用 `setContainerSize` 强制改尺寸会破坏已有 `viewBox` 的 SVG | 保持 SVG 的 `viewBox` 不变，只改根 `<svg>` 的 `width` / `height`（`svgStringToPainter` 已按此处理，无需在插件里额外缩放） |

## 相关

- 默认标题栏与按钮组：[DefaultTitleBar](DefaultTitleBar.md)
- 详情标题栏：[DetailTitleBar](DetailTitleBar.md)
- 按钮作用域：[Contributions](Contributions.md#titlebarbuttonscope)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
