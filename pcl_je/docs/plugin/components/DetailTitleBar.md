# `DetailTitleBar`

`org.pcl_je.ui.plugin.host` 中的详情页标题栏组合。与 `DefaultTitleBar` 的区别是：**没有顶级页面 Tab**，左侧是返回箭头 + 当前页面标题，适合「实例设置」这类从某个页面进入的子页面。

- 源码：[DetailTitleBar.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/host/DetailTitleBar.kt)

## 签名

```kotlin
@Composable
fun DetailTitleBar(scope: TitleBarScope)
```

## 布局

| 位置 | 内容 |
| --- | --- |
| 左（`CenterStart`，起始内边距 12dp，间距 6dp） | 当 `scope.canGoBack` 为 true 时显示**返回箭头**（30dp 点击区，点击调用 `scope.back()`）；当前标题 `scope.pageTitle`（为空时回退 `scope.appTitle`，16sp 加粗、单行省略、最大宽 360dp）；`TitleBarButtonGroup(scope, START)` |
| 中（`Center`） | `TitleBarButtonGroup(scope, CENTER)` |
| 右（`CenterEnd`，末尾内边距 12dp，间距 4dp） | `TitleBarButtonGroup(scope, END)`（独立使用时渲染内置最小化 / 关闭等 END 按钮；在 `PclApp` 宿主中 END 分区由宿主固定在右侧以淡入淡出方式渲染，传给本组合的 scope `buttons(END)` 为空，不会重复绘制） |

标题来自 `TitleBarScope.pageTitle`，由页面调用 `PageScope.setTitle(...)` 动态修改，变化时本组合自动重组。

> [!NOTE]
> 位于根页面（栈里只有一页）时 `canGoBack = false`，返回箭头不显示；页面标题仍然是 `pageTitle`。返回箭头的 SVG 常量统一放在 [`PclIcons.BACK`](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/graphics/BuiltinIcons.kt)（内置图标文件 `ui/graphics/BuiltinIcons.kt`），组件本身不再内联 SVG。

## 内置标题栏 `pcl:titlebar/detail`

宿主已把本组合注册为内置标题栏：

```kotlin
@PclTitleBar(id = BuiltinTitleBarIds.DETAIL, order = 1)
class DetailTitleBarContribution : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) = DetailTitleBar(scope)
}
```

常量在 `org.pcl_je.ui.plugin.builtin.BuiltinTitleBarIds`：

| 常量 | 值 |
| --- | --- |
| `BuiltinTitleBarIds.DEFAULT` | `pcl:titlebar/default`（默认标题栏，`isDefault = true`） |
| `BuiltinTitleBarIds.DETAIL` | `pcl:titlebar/detail` |

### 示例：让页面使用详情标题栏

```kotlin
@PclPage(
    id = "com.example:page/detail",
    title = "详情",
    titleBarId = "pcl:titlebar/detail",   // 使用内置详情标题栏
    topLevel = false,                     // 不出现在顶部 Tab 中，只能通过 push 打开
    plugin = "com.example:demo"
)
class DetailPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val instance = scope.arg("instance")
        LaunchedEffect(instance) {
            scope.setTitle("实例设置 - $instance")
        }
        Text("正在查看：$instance", color = Color.White)
    }
}
```

从启动页的侧边栏或页面打开它：

```kotlin
scope.push(
    pageId = "com.example:page/detail",
    args = mapOf("instance" to "BMTNII")
)
```

此时标题栏变为「← 实例设置 - BMTNII」，点击箭头回到来源页面，会话与来源页面的状态（在栈里的路由）保持不变。

## 复用与自定义

### 方式一：直接复用完整布局

在自己的标题栏里调用 `DetailTitleBar(scope)`，保留返回值与标题区域，只是换了注册 ID：

```kotlin
@PclTitleBar(id = "com.example:titlebar/detail-alt", order = 20, plugin = "com.example:demo")
class AltDetailTitleBarContribution : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        DetailTitleBar(scope)
    }
}
```

### 方式二：只借用按钮分区

不想要返回箭头或标题文字时，用 `TitleBarButtonGroup` 自己排布：

```kotlin
@PclTitleBar(id = "com.example:titlebar/custom", order = 30, plugin = "com.example:demo")
class CustomTitleBarContribution : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(
            modifier = Modifier.fillMaxSize().background(Color(0xFF102A63)),
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (scope.canGoBack) {
                TextButton(onClick = { scope.back() }) { Text("← 返回", color = Color.White) }
            }
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.CENTER)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

## 页面标题栏如何被选中

宿主 `PclApp` 按下面顺序解析当前标题栏（`PclRegistries.titleBarFor`）：

1. 页面 `titleBarId` 为空 → 默认标题栏（`isDefault = true` 且 `order` 最小者，否则排序第一项）；
2. 页面 `titleBarId` 指向已注册的标题栏 → 使用它（例如 `pcl:titlebar/detail`）；
3. 指向不存在的 ID → `@Core` 打出 `WARN` 日志 `page '...' references unknown titlebar '...', falling back to default`（Log4j 格式见 [Log4jAndErrors](Log4jAndErrors.md#log4j-日志规范)）并回退默认标题栏。

> [!TIP]
> 标题栏按钮按 `titleBarId` 匹配：绑定到 `pcl:titlebar/default` 的按钮不会出现在详情标题栏；`titleBarId = ""` 的通配按钮（内置最小化 / 关闭）会出现在所有标题栏。给详情标题栏加自定义按钮时，把 `titleBarId` 设为 `pcl:titlebar/detail`。

## 相关

- 默认标题栏：[DefaultTitleBar](DefaultTitleBar.md)
- 导航与路由参数：[Navigation](Navigation.md)
- 标题栏注解：[`@PclTitleBar`](../annotation/PclTitleBar.md)
- 按钮注解：[`@PclTitleBarButton`](../annotation/PclTitleBarButton.md)
- 宿主渲染：[PclApp](PclApp.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
