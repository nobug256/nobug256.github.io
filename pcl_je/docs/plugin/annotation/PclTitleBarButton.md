# `@PclTitleBarButton`

声明一个标题栏按钮。被标注的类必须实现 `TitleBarButtonContribution` 并有无参构造。按钮按 `titleBarId` 绑定到某条标题栏（留空则挂到所有标题栏），在标题栏内容通过 `TitleBarButtonGroup(scope, position)` 渲染时按 `position` 与 `order` 出现。

- 源码：[PclAnnotations.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclAnnotations.kt)
- 接口：[TitleBarButtonContribution](../components/Contributions.md#titlebarbuttoncontribution)
- 便捷基类：[IconTitleBarButtonContribution](../components/IconTitleBarButtonContribution.md)
- 按钮作用域：[TitleBarButtonScope](../components/Contributions.md#titlebarbuttonscope)

## 注解定义

```kotlin
@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class PclTitleBarButton(
    val id: String,
    val titleBarId: String = "",
    val position: TitleBarButtonPosition = TitleBarButtonPosition.END,
    val order: Int = 0,
    val tooltip: String = "",
    val enabled: Boolean = true,
    val plugin: String = ""
)
```

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | 必填 | 按钮唯一 ID；不能为空白；同一注册表内重复会抛 `RegisterConflictError` |
| `titleBarId` | `String` | `""` | 挂到哪条标题栏（`@PclTitleBar.id`）。**留空表示通配：所有标题栏都会显示** |
| `position` | `TitleBarButtonPosition` | `END` | 分区：`START` / `CENTER` / `END`。`END` 由宿主固定在标题栏右侧渲染（切换标题栏时淡入淡出），标题栏内容里的 `buttons(END)` 为空；`START` / `CENTER` 由标题栏中的 `TitleBarButtonGroup(scope, position)` 渲染 |
| `order` | `Int` | `0` | 同一分区内排序（越小越靠前）；同值按 ID |
| `tooltip` | `String` | `""` | 悬停提示 / 无障碍描述；使用 `IconTitleBarButtonContribution` 时作为图标的内容描述 |
| `enabled` | `Boolean` | `true` | `false` 时不注册 |
| `plugin` | `String` | `""` | 所属插件 ID；空串为核心贡献，始终注册 |

`TitleBarButtonPosition` 定义（同文件）：

```kotlin
enum class TitleBarButtonPosition { START, CENTER, END }
```

> [!NOTE]
> 在宿主 `PclApp` 中，`END` 分区按钮由宿主固定在标题栏右侧渲染并处理淡入淡出，**无需**在标题栏内容里调用 `TitleBarButtonGroup(scope, END)`（滑动主体的 scope 中该分区为空，不会重复渲染）。`START` / `CENTER` 分区按钮需要标题栏内容自己调用 `TitleBarButtonGroup(scope, position)`。独立预览 / 测试里直接构造默认 scope 时，三个分区都由 `TitleBarButtonGroup` 渲染。

## 需要实现的接口

```kotlin
interface TitleBarButtonContribution {
    val iconSvg: String? get() = null

    @Composable
    fun Content(scope: TitleBarButtonScope)
}
```

| 成员 | 说明 |
| --- | --- |
| `iconSvg` | 可选。加载器会把它存入 `TitleBarButtonDescriptor.iconSvg`；`IconTitleBarButtonContribution` 优先使用描述符中的值 |
| `Content(scope)` | 按钮内容。`scope` 提供 `window`、`descriptor`、`selectedPageId`、`titleBarId`、`route`、`navigator`、`registries` |

`TitleBarButtonScope` 要点（详见 [Contributions](../components/Contributions.md#titlebarbuttonscope)）：

| 成员 | 说明 |
| --- | --- |
| `window` | 窗口控制：`minimize()` / `toggleMaximize()` / `close()` / `isMaximized` |
| `descriptor` | 当前按钮自己的描述符（`id`、`position`、`titleBarId`、`tooltip`、`iconSvg`） |
| `selectedPageId` / `route` / `titleBarId` | 当前页面与标题栏上下文 |
| `navigator` | 当前页面导航器，可 `selectRoot(pageId)`、`push(pageId, args)`、`back()` |
| `registries` | 全部注册表 |

## 示例

### 示例 1：图标按钮（返回上一页）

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
class BackButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = BACK_SVG

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.back()
    }
}
```

### 示例 2：通配按钮（任意标题栏可见，最大化）

```kotlin
private const val MAXIMIZE_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="none" stroke="#FFFFFF" stroke-width="1.5"/></svg>"""

@PclTitleBarButton(
    id = "com.example:titlebar-button/maximize",
    titleBarId = "",                       // 通配：所有标题栏
    position = TitleBarButtonPosition.END,
    order = -10,
    tooltip = "最大化 / 还原",
    plugin = "com.example:demo"
)
class MaximizeButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = MAXIMIZE_SVG

    override fun onClick(scope: TitleBarButtonScope) {
        scope.window.toggleMaximize()
    }
}
```

### 示例 3：完全自定义外观（文字按钮 + 导航）

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/home",
    titleBarId = "",
    position = TitleBarButtonPosition.START,
    order = 100,
    tooltip = "回到首页",
    plugin = "com.example:demo"
)
class HomeButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        androidx.compose.material3.TextButton(
            onClick = { scope.navigator?.selectRoot("pcl:page/launch") },
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 8.dp, vertical = 0.dp)
        ) {
            Text("首页", color = Color.White)
        }
    }
}
```

### 示例 4：打开子页面并传递当前页面信息

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/detail",
    titleBarId = "pcl:titlebar/default",
    position = TitleBarButtonPosition.START,
    order = 30,
    tooltip = "打开当前页面的详情",
    plugin = "com.example:demo"
)
class DetailButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        TextButton(onClick = {
            scope.navigator?.push(
                pageId = "com.example:page/detail",
                args = mapOf("from" to scope.selectedPageId)
            )
        }) { Text("详情", color = Color.White) }
    }
}
```

### 示例 5：关闭窗口（自定义外观）

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/quit",
    titleBarId = "com.example:titlebar/main",
    position = TitleBarButtonPosition.END,
    order = 100,
    tooltip = "退出",
    plugin = "com.example:demo"
)
class QuitButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        TextButton(onClick = { scope.window.close() }) {
            Text("退出", color = Color.White)
        }
    }
}
```

### 示例 6：`IconTitleBarButtonContribution` 的其余可覆盖项

```kotlin
@PclTitleBarButton(id = "com.example:titlebar-button/settings", titleBarId = "", position = TitleBarButtonPosition.END)
class SettingsGearButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="3" fill="#FFFFFF"/></svg>"""
    override val iconSize: Dp = 12.dp
    override val tintColor: Color = Color(0xFFE8EEFF)

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.selectRoot("pcl:page/settings")
    }
}
```

（`iconSize`、`tintColor`、`Content` 渲染细节见 [IconTitleBarButtonContribution](../components/IconTitleBarButtonContribution.md)。）

## 行为说明

| 主题 | 规则 |
| --- | --- |
| 可见性过滤 | 标题栏 ID 等于按钮 `titleBarId`，或按钮 `titleBarId` 为空（通配） |
| 渲染 | 由 `TitleBarButtonGroup(scope, position)` 按 `position` 取按钮并排序渲染；宿主不会自动渲染按钮 |
| 排序 | 同一分区内 `order` 升序，同值按 `id` |
| `iconSvg` | 接口实例的 `iconSvg` 被加载器读入描述符；手动注册时在 `TitleBarButtonDescriptor.iconSvg` 指定 |
| 按钮作用域 | 每次渲染为每个按钮构造 `TitleBarButtonScope`，其中 `route`/`navigator` 来自当前标题栏；脱离 `PclApp` 时可能为 `null`，注意空安全 |
| 禁用 | `enabled = false` 或所属插件被禁用 → 不注册 |
| 内置窗口按钮 | `pcl:titlebar-button/minimize` 与 `pcl:titlebar-button/close` 是 `titleBarId = ""` 的通配按钮；想替换它们，用相同的 `position/order` 声明自己的按钮（排序上 id 字典序决定谁在前）或改标题栏内容 |

> [!IMPORTANT]
> 同一个按钮 ID 在整个按钮注册表里唯一，即使绑定到不同标题栏也不能重复。多个插件想加同名按钮请使用带插件前缀的 ID。

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 按钮不出现 | 标题栏没调用 `TitleBarButtonGroup`；`titleBarId` 不匹配；`position` 不一致 | 检查标题栏内容与注解 |
| 所有标题栏都出现 | `titleBarId` 留空（通配） | 指定具体标题栏 ID |
| 图标空白 | `iconSvg` 为空或 SVG 不合法 | 提供合法 SVG；或改用文字按钮 |
| 点了没反应 | `scope.navigator` 为 `null`（脱离 `PclApp` 的测试环境），或窗口控制器是空实现 | 在完整 `PclApp` 环境测试；检查 `WindowController` |
| ID 冲突 | 与已有按钮（含内置）重复 | 换唯一 ID |

## 相关

- 标题栏注解：[PclTitleBar](PclTitleBar.md)
- 按钮基类：[IconTitleBarButtonContribution](../components/IconTitleBarButtonContribution.md)
- 按钮渲染：[DefaultTitleBar](../components/DefaultTitleBar.md#titlebarbuttongroupscope-position)
- 返回 [注解目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
