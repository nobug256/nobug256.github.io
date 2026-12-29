# 内置贡献点与 `BuiltinPlugin`

`org.pcl_je.ui.plugin.builtin` 包中的应用自身功能同样通过插件注解注册，因此插件可以用同一套机制挂接、替换或复用它们。内置贡献的 `plugin` 都留为空串（核心模块）：**不受 `disabledPlugins` 影响**。

- 页面与侧边栏：[BuiltinPages.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/builtin/BuiltinPages.kt)
- 标题栏与按钮：[BuiltinTitleBar.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/builtin/BuiltinTitleBar.kt)
- 内置图标（页面、窗口按钮与返回箭头统一集中在此）：[BuiltinIcons.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/graphics/BuiltinIcons.kt)

## 内置 ID 速查

### 页面（`BuiltinPageIds`）

| 常量 | ID | 标题 | 默认 `order` | `sidebarWidthDp` | `isDefault` |
| --- | --- | --- | --- | --- | --- |
| `LAUNCH` | `pcl:page/launch` | 启动 | 0 | 300 | `true` |
| `DOWNLOAD` | `pcl:page/download` | 下载 | 1 | 170 | `false` |
| `SETTINGS` | `pcl:page/settings` | 设置 | 2 | 135 | `false` |
| `TOOLS` | `pcl:page/tools` | 工具 | 3 | 120 | `false` |

### 侧边栏（`BuiltinSidebarIds`）

| 常量 | ID | 挂载页面 | `order` |
| --- | --- | --- | --- |
| `LAUNCH` | `pcl:sidebar/launch` | `pcl:page/launch` | 0 |
| `DOWNLOAD` | `pcl:sidebar/download` | `pcl:page/download` | 0 |
| `SETTINGS` | `pcl:sidebar/settings` | `pcl:page/settings` | 0 |
| `TOOLS` | `pcl:sidebar/tools` | `pcl:page/tools` | 0 |

实现类：`LaunchPageContribution` / `DownloadPageContribution` / `SettingsPageContribution` / `ToolsPageContribution`（均实现 `PageContribution`，`Content(scope)` 委托给原有的页面 Composable）以及对应的 `*SidebarContribution`（实现 `SidebarContribution`）。

### 标题栏（`BuiltinTitleBarIds`）

| 常量 | ID | 实现类 | `order` | `isDefault` |
| --- | --- | --- | --- | --- |
| `DEFAULT` | `pcl:titlebar/default` | `DefaultTitleBarContribution`（调用 `DefaultTitleBar(scope)`） | 0 | `true` |
| `DETAIL` | `pcl:titlebar/detail` | `DetailTitleBarContribution`（调用 `DetailTitleBar(scope)`） | 1 | `false` |

### 标题栏按钮（`BuiltinTitleBarButtonIds`）

| 常量 | ID | `position` | `order` | `tooltip` | 动作 | `titleBarId` |
| --- | --- | --- | --- | --- | --- | --- |
| `MINIMIZE` | `pcl:titlebar-button/minimize` | `END` | 0 | 最小化 | `scope.window.minimize()` | 空（通配） |
| `CLOSE` | `pcl:titlebar-button/close` | `END` | 10 | 关闭 | `scope.window.close()` | 空（通配） |

两者都继承 `IconTitleBarButtonContribution`，图标为 `PclIcons.MINIMIZE` / `PclIcons.CLOSE`（全部内置图标统一在 [`BuiltinIcons.kt`](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/graphics/BuiltinIcons.kt) 的 `PclIcons` 对象中）。

### 插件条目

- `BuiltinPlugin`：`@PclPlugin(id = "pcl:builtin", name = "PCL 内置插件", version = "1.0.0", description = "PCL Java Edition 内置界面")`，实现 `Plugin` 接口但生命周期方法为空实现。
- 由于内置页面、侧边栏、标题栏、按钮的 `plugin` 都为空，即使配置里写了 `"disabledPlugins": ["pcl:builtin"]`，**核心贡献仍然会被注册**，只是管理器中不会有 `pcl:builtin` 这个插件条目。要移除某个内置页面或标题栏，需要替换注册表内容（例如在 `onLoad` 中手动注册前的测试环境）或修改应用源码。

### 示例：给内置「启动」页面添加一个侧边栏

```kotlin
@PclSidebar(
    id = "com.example:sidebar/launch-tips",
    pageId = "pcl:page/launch",
    order = 100,
    plugin = "com.example:demo"
)
class LaunchTipsSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text("今日小提示", color = Color.White)
            Text("当前页面：${scope.route.pageId}", color = Color(0xFFC9D6F2))
            // 与启动页正文共享同一个 PageScope / PageSession
        }
    }
}
```

> [!NOTE]
> 内置页面只有一个侧边栏（`order = 0`），你添加的侧边栏 `order = 100` 会排在它下面，并与它**均分高度**（每个侧边栏占可用高度的 1/N）。

### 示例：自定义页面使用内置「详情标题栏」

```kotlin
@PclPlugin(
    id = "com.example:demo",
    name = "Demo 插件",
    version = "1.0.0"
)
class DemoPlugin : Plugin

@PclPage(
    id = "com.example:page/detail",
    title = "详情",
    order = 200,
    topLevel = false,
    titleBarId = "pcl:titlebar/detail",
    plugin = "com.example:demo"
)
class DetailPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val instance = scope.arg("instance", "未指定")
        LaunchedEffect(instance) { scope.setTitle("详情 - $instance") }
        Text("instance = $instance", color = Color.White, modifier = Modifier.padding(24.dp))
    }
}

// 在任意页面中打开它：
// scope.push("com.example:page/detail", mapOf("instance" to "BMTNII"))
```

`DetailTitleBar` 自带返回箭头（`scope.canGoBack` 为真时显示，点击 `scope.back()`）、当前页面标题（`pageTitle`，可用 `setTitle` 修改）以及三处按钮组；内置窗口按钮是通配按钮，所以详情页也能正常最小化/关闭。

### 示例：自定义标题栏（替换默认标题栏并复用默认实现）

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/custom",
    order = -10,              // 比内置默认（order = 0）更小
    isDefault = true,         // 成为新的默认标题栏
    plugin = "com.example:demo"
)
class CustomTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(modifier = Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            Text("Demo 启动器", color = Color.White, modifier = Modifier.padding(start = 20.dp))

            scope.pages().forEach { page ->
                TextButton(onClick = { scope.selectPage(page.id) }) {
                    Text(page.title, color = Color(scope.simpleTextColor()))
                }
            }

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.CENTER)
            // 内置最小化/关闭按钮在 END（通配）。在 PclApp 中 END 由宿主固定渲染，
            // 传给标题栏内容的 scope 的 buttons(END) 为空，这里的调用不会重复绘制；
            // 独立预览时仍会正常渲染。
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

> [!IMPORTANT]
> 想替换默认标题栏时，把 `isDefault = true` 并设置一个比 0 更小的 `order`（如 `-10`），它会排在 `pcl:titlebar/default` 前面。只想给特定页面换标题栏时保持 `isDefault = false`，在页面的 `titleBarId` 中指定 ID。

### 示例：在插件标题栏中直接复用 `DetailTitleBar`

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/with-back",
    order = 10,
    plugin = "com.example:demo"
)
class BackTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) = DetailTitleBar(scope)
}
```

### 示例：打开内置页面

```kotlin
// 直接在标题栏里切换顶级页面
scope.selectPage("pcl:page/download")

// 用 push 打开任意已注册页面（含内置页面）；内置顶级页面也能被 push，
// 只是默认标题栏的 Tab 不显示它
scope.navigator?.push("pcl:page/settings")
```

## 相关

- 注解目录：[annotation/README.md](../annotation/README.md)
- 默认标题栏：[DefaultTitleBar](DefaultTitleBar.md) · 详情标题栏：[DetailTitleBar](DetailTitleBar.md)
- 注册表与 `titleBarFor`：[PclRegistries](PclRegistries.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
