# `DefaultTitleBar` 与 `TitleBarButtonGroup`

`org.pcl_je.ui.plugin.host.DefaultTitleBar` 是内置的默认标题栏实现：左侧应用标题，中间页面 Tab（来自 `scope.pages()`，即顶级页面），三处分区渲染标题栏按钮（`START` / `CENTER` / `END`）。内置的 `pcl:titlebar/default` 与 `pcl:titlebar/detail` 都复用 `TitleBarButtonGroup`。

- 源码：[DefaultTitleBar.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/host/DefaultTitleBar.kt)
- 按钮作用域：[Contributions](Contributions.md#titlebarbuttonscope)
- 按钮布局说明：[Contributions](Contributions.md#titlebarscope)

## 目录

1. [`DefaultTitleBar(scope)`](#defaulttitlebarscope)
2. [`TitleBarButtonGroup(scope, position)`](#titlebarbuttongroupscope-position)
3. [复用与自定义示例](#复用与自定义示例)

---

## `DefaultTitleBar(scope)`

```kotlin
@Composable
fun DefaultTitleBar(scope: TitleBarScope)
```

| 参数 | 说明 |
| --- | --- |
| `scope` | 当前标题栏上下文；`DefaultTitleBar` 直接读取 `appTitle`、`pages()`、`selectPage()` 与 `buttons(position)` |

### 布局

| 区域 | 内容 | 样式 |
| --- | --- | --- |
| 左（`Alignment.CenterStart`，左边距 30dp，向上偏移 2dp） | `Text(scope.appTitle)`（20sp，白色） + `TitleBarButtonGroup(START)` | 与按钮组间隔 8dp |
| 中（`Alignment.Center`） | `scope.pages()` 的每个页面按钮 + `TitleBarButtonGroup(CENTER)` | 每个按钮最小宽 64dp、高 30dp，水平内边距 4dp；文字 13sp，选中时加粗；选中态背景白色 + 蓝色文字，未选中为标题栏底色 + 白色文字；形状胶囊（50%） |
| 右（`Alignment.CenterEnd`，右边距 12dp） | `TitleBarButtonGroup(END)` | 按钮间间隔 4dp |

页面按钮：

- 有 `iconSvg` 时渲染 18dp 图标并按选中态着色；没有则只显示文字。
- 点击调用 `scope.selectPage(page.id)`（宿主接的是导航器的 `selectRoot`，只接受顶级页面）。
- 仅显示 `topLevel = true` 的页面（`scope.pages()` 的定义）。

### 示例：在自定义标题栏里复用默认标题栏

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/with-banner",
    order = 20,
    plugin = "com.example:demo"
)
class BannerTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(modifier = Modifier.fillMaxSize()) {
            // 比如在左侧加一个自定义角标，然后复用默认标题栏
            Box(modifier = Modifier.width(24.dp).fillMaxHeight(), contentAlignment = Alignment.Center) {
                Text("★", color = Color(0xFFFFC83F))
            }
            Box(modifier = Modifier.weight(1f)) {
                DefaultTitleBar(scope)
            }
        }
    }
}
```

---

## `TitleBarButtonGroup(scope, position)`

```kotlin
@Composable
fun TitleBarButtonGroup(scope: TitleBarScope, position: TitleBarButtonPosition)
```

| 参数 | 说明 |
| --- | --- |
| `scope` | 标题栏上下文；用于取得当前标题栏 ID、窗口、路由与导航器 |
| `position` | 只渲染 `position` 相同的按钮；含 `titleBarId = ""` 的通配按钮 |

行为：

1. 调用 `scope.buttons(position)`，得到按 `(order, id)` 排序的 `TitleBarButtonDescriptor` 列表；
2. 对每个按钮 `key(descriptor.id)`，构造 `TitleBarButtonScope`（标题栏 ID、当前页面 ID、窗口、描述符、注册表、`route`、`navigator`）并调用 `descriptor.content`。

> [!NOTE]
> 在宿主 `PclApp` 中，**END 分区按钮（默认是最小化 / 关闭）由宿主固定在右侧渲染**，标题栏切换时淡入淡出；传给标题栏滑动内容的 `TitleBarScope` 其 `buttons(END)` 返回空列表，所以标题栏内容里的 `TitleBarButtonGroup(scope, END)` 在宿主中不会重复绘制（独立预览 / 测试里直接构造默认 scope 时仍会正常渲染）。`START` / `CENTER` 分区的按钮需要标题栏内容自己调用 `TitleBarButtonGroup(scope, position)` 才会显示。

### 示例：只渲染右侧按钮组的极简标题栏

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/minimal",
    order = 30,
    plugin = "com.example:demo"
)
class MinimalTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(
            modifier = Modifier.fillMaxSize().padding(start = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)
            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
            Spacer(Modifier.width(12.dp))
        }
    }
}
```

### 示例：自己写布局，只借用按钮组

```kotlin
Row(
    modifier = Modifier.fillMaxSize().padding(start = 30.dp, end = 12.dp),
    verticalAlignment = Alignment.CenterVertically
) {
    Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)
    Spacer(Modifier.weight(1f))
    // 最小化 / 关闭是通配按钮，这里会按当前标题栏解析并渲染
    TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
}
```

> [!TIP]
> 内置最小化 / 关闭按钮是**通配按钮**（`titleBarId = ""`）。在 `PclApp` 宿主中，它们作为 END 分区按钮由宿主固定在右侧渲染并淡入淡出，任何标题栏都会自动拥有，不需要重新声明，也不需要在标题栏内容里调用 `TitleBarButtonGroup(scope, END)`；独立预览里直接构造的 scope 仍可通过 `TitleBarButtonGroup(scope, END)` 渲染。

## 复用与自定义示例

### 示例：给默认标题栏换掉页面按钮（完全手写导航）

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/compact",
    order = 5,
    plugin = "com.example:demo"
)
class CompactTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(modifier = Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            Text(scope.appTitle, color = Color.White, modifier = Modifier.padding(start = 30.dp))

            scope.pages().forEach { page ->
                if (page.id == scope.selectedPageId) {
                    Text("·${page.title}", color = Color.White)
                } else {
                    TextButton(onClick = { scope.selectPage(page.id) }) { Text(page.title) }
                }
            }

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.CENTER)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 自定义标题栏没有 START / CENTER 按钮 | 标题栏内容没调用对应的 `TitleBarButtonGroup` | 在标题栏里显式渲染对应分区的按钮组（END 分区由宿主固定渲染，无需调用） |
| 页面按钮不出现 | 页面都是 `topLevel = false`，或没有页面 | 页面保持 `topLevel = true`（默认） |
| 页面按钮点击后不切换 | `scope.selectPage` 只接受顶级页面；或页面 ID 不存在 | 使用 `push` 打开子页面 |
| 按钮位置不对 | 使用了错误的分区 | 检查按钮注解的 `position` 与标题栏中 `TitleBarButtonGroup` 的调用位置 |

## 相关

- 详情标题栏：[DetailTitleBar](DetailTitleBar.md)
- 标题栏作用域与按钮作用域：[Contributions](Contributions.md)
- 按钮基类：[IconTitleBarButtonContribution](IconTitleBarButtonContribution.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
