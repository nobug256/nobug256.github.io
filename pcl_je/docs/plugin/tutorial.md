# 插件教程：从零写一个 Demo 插件

本教程带你从零写一个能被 PCL 加载的插件，覆盖页面、侧边栏、标题栏、标题栏按钮、子页面导航与配置。

- 想直接查某个注解/接口：[注解目录](annotation/README.md) · [组件目录](components/README.md)
- 想先理解整体结构：[插件文档引导](README.md)

> [!NOTE]
> 教程里的代码默认放在 `demoPlugin` 模块里，包名 `com.example.demo`，使用 `PCL_JE` 的 `shared` 模块提供的 API。按章节顺序把示例抄进自己的模块，就能跑起来。

## 0. 工作原理速览

1. 应用启动时 `PluginBootstrap.load()` 先读配置（`PluginConfigLoader`），再用 `PluginLoader` 扫描类路径与 `plugins/*.jar`。
2. 加载器找两类类：
   - 带 `@PclPlugin` 且实现 `Plugin` 的类 → 交给 `PluginManager` 注册、`onLoad(context)`、`onEnable()`；
   - 带 `@PclPage` / `@PclSidebar` / `@PclTitleBar` / `@PclTitleBarButton` 的类 → 实例化后注册到 `PclRegistries`（要求所属插件已启用，`plugin` 留空的核心贡献不受插件开关影响）。
3. 注册表冻结（`freeze()`）后，`PclApp` 根据 `PclRegistries` 渲染窗口：标题栏按页面解析、内容区渲染页面、侧边栏按页面宽度显示。
4. 一切 UI 都是贡献点，没有写死的页面/按钮；你可以新增，也可以替换默认标题栏或给现有页面追加侧边栏。

```text
@PclPlugin（入口） ──onLoad──▶ registries.registerPage/Sidebar/TitleBar/Button
@PclPage / @PclSidebar / @PclTitleBar / @PclTitleBarButton（注释声明）
PclRegistries ──▶ PclApp（标题栏/内容区/侧边栏） ──▶ PageScope / TitleBarScope
```

> [!TIP]
> 注解负责「声明」，`Plugin.onLoad` 负责「要做的事」。两者可以混用：注解适合静态 UI，`onLoad` 适合需要读写配置、创建状态或动态决定贡献的场景。

## 1. 创建插件模块

### 1.1 `settings.gradle.kts`

在仓库根目录的 `settings.gradle.kts` 中加一行：

```kotlin
include(":demoPlugin")
```

### 1.2 `demoPlugin/build.gradle.kts`

```kotlin
plugins {
    kotlin("jvm") version "2.5.0"
    id("org.jetbrains.kotlin.plugin.compose") version "2.5.0"
}

dependencies {
    // 只用来编译：运行时由宿主的 :shared 提供，不要打进插件 jar
    compileOnly(project(":shared"))

    // Compose 运行时同样由宿主提供，compileOnly 即可
    compileOnly("org.jetbrains.compose.runtime:runtime:1.13.0")
    compileOnly("org.jetbrains.compose.foundation:foundation:1.13.0")
    compileOnly("org.jetbrains.compose.material3:material3:1.13.0")
    compileOnly("org.jetbrains.compose.ui:ui:1.13.0")
}
```

> [!IMPORTANT]
> 插件 jar **不要**打包 `shared` 和 Compose 依赖。宿主启动时创建的 `URLClassLoader` 以应用类加载器为父加载器，运行时这些类都从宿主加载；把 `shared` 打进插件 jar 会出现「同一个类被加载两次」的诡异问题。

### 1.3 目录结构

```text
demoPlugin/
└─ src/main/kotlin/com/example/demo/
   ├─ DemoPlugin.kt          // @PclPlugin 入口
   ├─ MainPage.kt            // @PclPage 顶级页面
   ├─ DetailPage.kt          // @PclPage 子页面（可省略）
   ├─ MainSidebar.kt         // @PclSidebar 侧边栏
   ├─ DemoTitleBar.kt        // @PclTitleBar 自定义标题栏（可省略）
   └─ DemoButtons.kt         // @PclTitleBarButton 标题栏按钮（可省略）
```

## 2. 入口：`@PclPlugin`

```kotlin
package com.example.demo

import org.pcl_je.plugin.Plugin
import org.pcl_je.plugin.PclPlugin

@PclPlugin(
    id = "com.example:demo",
    name = "Demo 插件",
    version = "1.0.0",
    description = "演示页面、侧边栏、标题栏与按钮",
    order = 100
)
class DemoPlugin : Plugin
```

说明：

- `@PclPlugin.id` **必须**全局唯一，建议用 `组织:名字` 形式；注解上的 `plugin` 字段都引用这个 ID。
- 类必须实现 `Plugin` 且有公开无参构造，否则加载器会拒绝并记一条错误日志。
- `order` 越小越先加载/启用；关闭时按相反顺序调用 `onDisable()`。
- 宿主 `pcl:builtin` 插件的 ID 是 `pcl:builtin`，它提供内置的启动/下载/设置/工具四个页面与默认/详情标题栏、最小化/关闭按钮。

`Plugin` 接口（全部有默认空实现）：

```kotlin
interface Plugin {
    fun onLoad(context: PluginContext) {}
    fun onEnable() {}
    fun onDisable() {}
}
```

需要动态注册时，在 `onLoad` 里使用 `context.registries`：

```kotlin
class DemoPlugin : Plugin {
    override fun onLoad(context: PluginContext) {
        context.registries.pages.register(
            PageDescriptor(
                id = "com.example:page/counter",
                title = "计数器",
                order = 200,
                sidebarWidthDp = 240
            ) { scope ->
                var count by remember { mutableStateOf(0) }
                Column(Modifier.padding(24.dp)) {
                    Text("计数：$count", color = Color.White)
                    Button(onClick = { count++ }) { Text("加一") }
                }
            }
        )
    }
}
```

> [!NOTE]
> 这里 `context.pluginId` 是自己插件的 ID，`context.config` 是所有插件共享的加载配置，`context.dataDirectory` 是该插件专属的数据目录。打日志用 Apache Log4j：`LogManager.getLogger("SimplePlugin")`，`$name` 写插件显示名（宿主 / 核心模块统一用 `Core`），格式为 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message`，详见 [Log4j 日志规范](components/Log4jAndErrors.md#log4j-日志规范)；`context.logger`（`PluginLogger`）已弃用。

## 3. 自定义页面：`@PclPage`

页面必须实现 `PageContribution` 并提供无参构造：

```kotlin
package com.example.demo

import androidx.compose.foundation.layout.*
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.pcl_je.plugin.*

@PclPage(
    id = "com.example:page/home",
    title = "Demo",
    order = 10,
    sidebarWidthDp = 280,
    isDefault = true,          // 没有 topLevel 页面时作为默认页
    plugin = "com.example:demo"
)
class MainPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        var count by remember { mutableStateOf(0) }
        Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text("你好，插件！", color = Color.White)
            Text("点击次数：$count", color = Color(0xFFC9D6F2))
            Button(onClick = { count++ }) { Text("点我") }
        }
    }
}
```

关键参数：

| 参数 | 说明 |
| --- | --- |
| `id` | 页面唯一 ID；写法与 `Plugin.id` 一样用 `组织:名字` |
| `title` | 显示在标题栏 Tab、详情标题栏里的标题；会被 `scope.setTitle(...)` 覆盖 |
| `order` | 标题栏 Tab 的排序（越小越靠左），同值按 ID |
| `sidebarWidthDp` | 侧边栏宽度；0 表示不显示侧边栏 |
| `isDefault` | 没有顶级页面时的默认页（多个 `isDefault` 取 `(order, id)` 最小者） |
| `titleBarId` | 这个页面用哪条标题栏；空表示默认标题栏，指向不存在会回退默认标题栏 |
| `topLevel` | 是否作为标题栏 Tab。默认 `true`；子页面设为 `false` |
| `iconSvg` | `PageContribution.iconSvg` 返回的 SVG 字符串会显示在默认标题栏的 Tab 里 |

> [!NOTE]
> `Content(scope: PageScope)` 里的 `scope` 是你的页面上下文：`scope.arg(...)` 读子页面参数，`scope.session` 是路由实例私有状态，`scope.setTitle(...)` 改标题，`scope.push(...)` 打开子页面，`scope.back()` 返回。详见 [Navigation](components/Navigation.md)。

> [!TIP]
> 页面内容区域已经被宿主放在标题栏下方，并自动带上侧边栏宽度。不要在页面里自己再套一层窗口或标题栏；直接填充 `Modifier.fillMaxSize()` 即可。

### 3.1 页面状态与 `scope.session`

`remember` 状态跟随页面组合；要跨「页面 ↔ 侧边栏」共享，用 `scope.session`：

```kotlin
@Composable
override fun Content(scope: PageScope) {
    val count: Int = scope.session.get("count") ?: 0
    Button(onClick = { scope.session["count"] = count + 1 }) {
        Text("计数：$count")
    }
}
```

`session` 的生命周期是**当前路由实例**：路由还在页面栈里就保留；`selectRoot` 切到别的顶级页面时栈被替换，旧实例释放，之后再进来是新的 `PageSession`。

## 4. 自定义侧边栏：`@PclSidebar`

```kotlin
@PclSidebar(
    id = "com.example:sidebar/main",
    pageId = "com.example:page/home",
    order = 0,
    plugin = "com.example:demo"
)
class MainSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val count: Int = scope.session.get("count") ?: 0
        Column(
            modifier = Modifier.fillMaxSize().padding(16.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("侧边栏", color = Color.White)
            Text("与页面共享的计数：$count", color = Color(0xFFC9D6F2))
        }
    }
}
```

要点：

| 主题 | 说明 |
| --- | --- |
| 挂载 | `pageId` 指向页面 ID；不匹配任何页面时不会显示，也不报错 |
| 宽度 | 来自页面的 `sidebarWidthDp`；为 0 时所有侧边栏都不渲染 |
| 多个侧边栏 | 同一页面多个侧边栏按 `order` 排，**高度均分** |
| 作用域 | 与页面正文收到同一个 `PageScope`（同一路由实例），可共享 `session` |
| ID | 留空自动用类全限定名 |

## 5. 标题栏按钮：`@PclTitleBarButton`

按钮要让标题栏渲染出来才可见。宿主 `PclApp` 会固定渲染 `END` 分区按钮组（切换标题栏时淡入淡出），传给标题栏内容的 scope 里 `buttons(END)` 为空；`START / CENTER` 分区按钮由标题栏内容调用 `TitleBarButtonGroup(scope, position)` 渲染。内置默认标题栏在左、中渲染 `START` / `CENTER`，标题栏切换时主体动画为「新标题从右侧滑入、旧标题向左滑出」。

### 5.1 继承 `IconTitleBarButtonContribution`（最常用）

```kotlin
package com.example.demo

import androidx.compose.material3.Text
import androidx.compose.ui.graphics.Color
import org.pcl_je.plugin.*
import org.pcl_je.ui.plugin.host.IconTitleBarButtonContribution

private const val STAR_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#FFFFFF" d="M8 1l2 4 5 .5-4 3.5 1 5L8 11.5 4 14l1-5L1 5.5 6 5z"/></svg>"""

@PclTitleBarButton(
    id = "com.example:titlebar-button/star",
    titleBarId = "",                    // 空 = 通配：任何标题栏都会显示
    position = TitleBarButtonPosition.END,
    order = 20,                         // 内置最小化 0、关闭 10；20 会排在它们后面
    tooltip = "打开 Demo 页面",
    plugin = "com.example:demo"
)
class StarButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = STAR_SVG

    override fun onClick(scope: TitleBarButtonScope) {
        scope.navigator?.selectRoot("com.example:page/home")
    }
}
```

`IconTitleBarButtonContribution` 可覆盖：`iconSvg`（或靠注解/描述符注入）、`iconSize`（默认 13dp）、`tintColor`（默认白色）、`onClick(scope)`。

### 5.2 完全自定义外观

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/hello",
    titleBarId = "com.example:titlebar/main",
    position = TitleBarButtonPosition.CENTER,
    order = 0,
    tooltip = "说你好",
    plugin = "com.example:demo"
)
class HelloButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        androidx.compose.material3.TextButton(
            onClick = { scope.navigator?.back() },
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 8.dp, vertical = 0.dp)
        ) { Text("返回", color = Color.White) }
    }
}
```

> [!IMPORTANT]
> 内置的 `pcl:titlebar-button/minimize` 与 `pcl:titlebar-button/close` 是 `titleBarId = ""` 的 **END 分区通配按钮**。在宿主 `PclApp` 中，任何标题栏都自动拥有最小化 / 关闭——它们由宿主固定在右侧渲染，切换标题栏时只淡入淡出；不需要在标题栏内容里声明或调用 `TitleBarButtonGroup(scope, END)`。

## 6. 自定义标题栏：`@PclTitleBar`

```kotlin
package com.example.demo

import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.pcl_je.plugin.*
import org.pcl_je.ui.plugin.host.TitleBarButtonGroup

@PclTitleBar(
    id = "com.example:titlebar/main",
    order = -10,          // 比内置默认标题栏（order 0）更靠前
    isDefault = true,     // 成为新的默认标题栏
    plugin = "com.example:demo"
)
class DemoTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(
            modifier = Modifier.fillMaxSize().padding(start = 30.dp, end = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)

            Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.Center) {
                scope.pages().forEach { page ->
                    val selected = page.id == scope.selectedPageId
                    androidx.compose.material3.TextButton(
                        onClick = { scope.selectPage(page.id) }
                    ) {
                        Text(page.title, color = if (selected) Color(0xFF1A74E8) else Color.White)
                    }
                }
            }

            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.CENTER)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

标题栏工作方式：

| 主题 | 规则 |
| --- | --- |
| 何时用哪条 | 页面 `titleBarId` 为空 → 默认标题栏；指定且存在 → 指定标题栏；指定但不存在 → 警告并回退默认标题栏；没有页面 → 默认标题栏 |
| 默认标题栏 | `isDefault = true` 中 `(order, id)` 最小者；没有则所有标题栏中最小者；再没有则显示 `appTitle` 纯文本 |
| 始终要渲染按钮组 | 宿主不会自动放按钮；自定义标题栏要自己调用 `TitleBarButtonGroup` |
| 内置标题栏 | `pcl:titlebar/default`（顶级页面用）与 `pcl:titlebar/detail`（返回箭头 + 页面标题 + 按钮组），可以直接复用 `DefaultTitleBar(scope)` / `DetailTitleBar(scope)` |
| 替换内置默认 | 声明 `isDefault = true` 且 `order` 小于 0 的标题栏即可；或者禁用 `pcl:builtin`（不推荐，会同时失去内置页面） |

> [!WARNING]
> 如果自定义标题栏要作为全局默认，记得把它设在 `isDefault = true`。只声明 `@PclTitleBar` 而不设 `isDefault` 也不被页面引用时，它是不会被渲染的。

### 6.1 页面 × 标题栏的典型组合

| 场景 | 页面 `titleBarId` | 标题栏 |
| --- | --- | --- |
| 普通顶级页面 | 空（默认） | 你的默认标题栏或 `pcl:titlebar/default` |
| 特别的顶级页面 | `com.example:titlebar/main` | 自定义标题栏 |
| 子页面（详情页） | `pcl:titlebar/detail` | 内置详情标题栏（有返回箭头） |
| 子页面（自定义） | `com.example:titlebar/detail` | 自己的子页面标题栏 |

## 7. 子页面导航与详情标题栏

不再为了一个子页面把整个页面塞进 `when`，改用**页面栈**：

```kotlin
@PclPage(
    id = "com.example:page/detail",
    title = "实例设置",
    topLevel = false,                       // 不出现在 Tab 里
    titleBarId = "pcl:titlebar/detail",     // 内置详情标题栏（返回箭头 + 标题）
    sidebarWidthDp = 200,
    plugin = "com.example:demo"
)
class DetailPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val instance = scope.arg("instance", "默认实例")
        Column(Modifier.fillMaxSize().padding(24.dp)) {
            Text("正在编辑：$instance", color = Color.White)
            Text("实例参数：${scope.arg("instance")}", color = Color(0xFFC9D6F2))
        }
    }
}
```

从任意页面或按钮打开：

```kotlin
scope.push(
    pageId = "com.example:page/detail",
    args = mapOf("instance" to "BMTNII")
)
```

返回：

```kotlin
if (scope.canGoBack) scope.back()
```

也可以在页面里改标题：

```kotlin
LaunchedEffect(Unit) {
    scope.setTitle("正在编辑 BMTNII")
}
```

`PageScope` 一览：

| 成员 | 作用 |
| --- | --- |
| `route` | `PageRoute(pageId, args, instanceId)`，当前路由实例 |
| `arg(key, default)` | 读取 `push` 时传入的参数 |
| `session` | 当前路由实例的状态表（`get/set/remove/...`） |
| `title` / `currentTitle` | 标题状态与当前标题 |
| `setTitle(title)` | 运行时标题覆盖；传 `null` 恢复页面静态标题 |
| `push(pageId, args = emptyMap())` | 打开子页面（可以再 push，形成栈） |
| `back()` | 返回上一页；没有上一页时不做任何事 |
| `canGoBack` | 是否在子页面（栈长度 > 1） |
| `selectRoot(pageId)` | 切到顶级页面并清空页面栈 |
| `navigator` | `PageNavigator` 实例（手动构造页面上下文测试时可为空） |

> [!TIP]
> 详情页默认有返回箭头（内置 `pcl:titlebar/detail`）。`scope.back()` 与返回箭头做的是同一件事。页面栈可以嵌套很多层，每次 push 都会得到全新的 `instanceId` 与 `PageSession`，因此同一个页面打开两份实例，状态互不干扰。

> [!NOTE]
> 默认标题栏的 Tab 只列出 `topLevel = true` 的页面，点击 Tab 调用 `selectRoot`。因此子页面无法从 Tab 直达，请通过 `push` 进入。

## 8. 自定义窗口按钮（进阶）

想换掉内置的最小化/关闭，声明同分区的按钮即可（内置按钮仍是通配的，同一个标题栏里会同时渲染，注意顺序）：

```kotlin
@PclTitleBarButton(
    id = "com.example:titlebar-button/quit",
    titleBarId = "",
    position = TitleBarButtonPosition.END,
    order = 10,
    tooltip = "关闭窗口",
    plugin = "com.example:demo"
)
class QuitButton : TitleBarButtonContribution {
    @Composable
    override fun Content(scope: TitleBarButtonScope) {
        androidx.compose.material3.TextButton(onClick = { scope.window.close() }) {
            Text("×", color = Color.White)
        }
    }
}
```

`TitleBarButtonScope` 的关键成员：`window`（`minimize()` / `toggleMaximize()` / `close()` / `isMaximized`）、`navigator`（`selectRoot` / `push` / `back` / `current`）、`descriptor`（当前按钮描述符）、`selectedPageId`、`titleBarId`、`route`、`registries`。

## 9. 配置与运行

### 9.1 `plugins.json`

配置查找顺序（`PluginConfigLoader`）：

1. 显式传给 `PluginBootstrap.load(configPath = "...")` 的路径（找不到 → 回退默认配置，并记日志）；
2. 系统属性 `-Dpcl.plugins.config=...`（找不到同上）；
3. 工作目录下的 `plugins.json`（可选，没有就用默认配置）；
4. 类路径根目录的 `plugins.json`（没有就用默认配置）。

常用字段：

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `scanClasspath` | `true` | 是否扫描类路径上的插件类（关闭后只能靠 `explicitPlugins` 或 jar 目录） |
| `scanPackages` | `["org.pcl_je"]` | 类路径扫描的包前缀；Demo 模块的类不在这个前缀下，所以用 jar 或下面两项 |
| `pluginDirectories` | `["plugins"]` | 相对工作目录递归扫描 `.jar` 的目录 |
| `explicitPlugins` | `[]` | 强制加载的类全限定名（即使不在扫描包里） |
| `disabledPlugins` | `[]` | 禁用的插件 ID；不会注册它们的贡献点（`plugin = ""` 的核心贡献不受影响） |
| `discoverContributions` | `true` | 是否扫描 `@PclPage` 等贡献注解 |
| `pluginDataDirectory` | `"plugin-data"` | 插件数据根目录，`context.dataDirectory = 根/<pluginId>` |
| `failOnError` | `false` | 为 `true` 时加载/启用/禁用过程中的异常会直接抛出，便于开发和测试 |

示例：

```json
{
  "scanClasspath": false,
  "pluginDirectories": ["plugins"],
  "disabledPlugins": ["pcl:builtin"],
  "failOnError": true
}
```

> [!WARNING]
> 禁用 `pcl:builtin` 会移除内置四个页面（启动/下载/设置/工具）、默认/详情标题栏与最小化/关闭按钮；除非你提供替代品，不要禁用它。

### 9.2 插件自己的 JSON 配置（`Config`）

插件数据目录由 `context.dataDirectory` 给出（不会自动创建）。使用 `Config` 读写自己的 JSON 配置文件时，缺失的父目录和文件会自动创建，每次写入自动保存：

```kotlin
import java.io.File
import org.pcl_je.plugin.Config

class DemoPlugin : Plugin {
    override fun onLoad(context: PluginContext) {
        val config = Config(File(context.dataDirectory, "config.json"))

        config["feature"]["enabled"] = true
        config["window"]["width"] = 1280
        config["window"]["height"] = 720

        val enabled = config["feature"]["enabled"].toBoolean
        val width = config["window"]["width"].toInt
        val defaultHeight = config["window"]["missing"].toInt(720)
    }
}
```

要点：

- `config["a"]["b"] = ...` 嵌套赋值，缺失的中间对象 / 数组会自动创建；`node[index] = ...` 写入数组并自动补齐 `null`。
- 类型化读取：`toInt` / `toLong` / `toFloat` / `toDouble` / `toBoolean` / `toStr`；缺失或类型不符时用 `toIntOrNull()` / `toInt(default)` 这类方法。
- 写操作自动落盘（临时文件 + 原子替换）；`reload()` 重新读取，`save()` 手动保存。
- 所有操作使用 Apache Log4j 的 `Core` Logger 记录日志；异常、持久化与完整 API 见 [Config](components/Config.md)。

### 9.3 构建并运行

```powershell
# 1. 构建插件 jar
.\gradlew.bat :demoPlugin:jar

# 2. 复制到运行目录（desktopApp 的 run 任务工作目录是 desktopApp/）
New-Item -ItemType Directory -Force desktopApp\plugins | Out-Null
Copy-Item demoPlugin\build\libs\demoPlugin-*.jar desktopApp\plugins\demo-plugin.jar

# 3. 运行应用
.\gradlew.bat :desktopApp:run
```

预期日志（节选，统一为 Log4j 格式 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message`）：

```text
@Core [PluginLoader.load:142 INFO](2026-12-26 13:52:05'214) loaded 1 jar(s): ...demo-plugin.jar
@Core [PluginLoader.load:188 INFO](2026-12-26 13:52:05'230) loaded 1 plugin class(es) from jar
@Core [PluginLoader.load:410 INFO](2026-12-26 13:52:05'480) loaded 2 plugins, pages=5 sidebars=5 titlebars=2 titlebarButtons=2
@Core [PluginManager.load:59 INFO](2026-12-26 13:52:05'214) enabled com.example:demo (Demo 插件 1.0.0) <- com.example.demo.DemoPlugin
```

> [!NOTE]
> 加载器 / 管理器 / 配置读取属于宿主核心，`$name` 统一为 `Core`；插件自己打的日志用插件显示名作为 `$name`，例如 `@SimplePlugin [DemoPlugin.onLoad:12 INFO](2026-12-26 13:52:05'214) ...`。

> [!NOTE]
> 运行时 `PluginLoader` 用同一个 `URLClassLoader` 加载 `pluginDirectories` 下的 jar（父加载器是应用类加载器），所以 jar 里的类通过普通的 `Class.forName` 就能拿到；应用退出或测试结束时 `LoadedPlugins.close()` 会先禁用全部插件，再关闭类加载器。

> [!TIP]
> 如果不想用 jar，也可以把 `com.example.demo` 加到 `scanPackages` 让类路径扫描发现它（需要插件在类路径上，比如运行测试时）；或者列入 `explicitPlugins`。

## 10. 常见问题排查

| 现象 | 可能原因 | 排查/解决 |
| --- | --- | --- |
| 页面/侧边栏完全没出现 | 插件没加载、被 `disabledPlugins` 禁用、注解 `plugin` 写错 | 看启动日志有没有 `@Core` 的 `enabled ...` 行与 `WARN`；确认 `plugin` 字段与 `@PclPlugin.id` 一致 |
| 类找不到 | 插件 jar 没放到 `pluginDirectories` 对应目录；或没在 `scanPackages`/`explicitPlugins` 中 | 检查 `desktopApp/plugins/`；查看 `@Core` 日志里的 `loaded N jar(s)` |
| 运行时 `NoClassDefFoundError: org/pcl_je/plugin/...` | 插件把 `shared` 打包进了 jar，或运行环境缺少 `shared` | 改成 `compileOnly(project(":shared"))`；不要打包宿主类 |
| 自定义标题栏没有 START / CENTER 按钮 | 标题栏内容没调用对应分区的 `TitleBarButtonGroup` | 在标题栏内容里渲染需要的按钮组；END 分区由宿主固定渲染，无需调用 |
| 标题栏切换方向不对 | 宿主当前版本统一为“新标题右侧进入、旧标题左侧退出” | 确认使用的是最新 `PclApp`；同一标题栏 ID 跨页面复用不会播放大动画 |
| 标题栏 Tab 看不到子页面 | 子页面 `topLevel = false` | 正常：子页面用 `push` 打开；需要 Tab 就改回 `topLevel = true` |
| 进入子页面后不能返回 | 没有调用 `scope.back()` / 用了自定义标题栏但没放返回按钮 | 用 `pcl:titlebar/detail`，或自己在标题栏调用 `scope.canGoBack` / `scope.back()` |
| 两个侧边栏挤在一起 | 同一页面挂了多个侧边栏，高度均分 | 只保留需要的；或调整 `order` |
| 修改代码后没生效 | 没重新构建 jar 并复制到 `desktopApp/plugins/` | 重新执行 `:demoPlugin:jar` 并覆盖 jar |
| 插件加载直接抛异常 | `failOnError = true` | 先设 `false` 看日志定位，再开启它便于 catch 问题 |

## 下一步

- 每个注解的参数与示例：[注解目录](annotation/README.md)
- 每个接口/类的详细说明：[组件目录](components/README.md)（重点看 [Navigation](components/Navigation.md)、[Contributions](components/Contributions.md)、[PclRegistries](components/PclRegistries.md)）
- 项目结构、命名规则：[命名规则](../naming-conventions.md)
- 贡献代码：[贡献指南](../contributing.md)
- 插件配置与加载器：[PluginConfigLoader](components/PluginConfigLoader.md) · [PluginLoader](components/PluginLoader.md)
- 返回 [插件文档引导](README.md) · [文档索引](../README.md) · [项目主页](../../README.md)
