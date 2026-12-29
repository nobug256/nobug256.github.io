# `@PclTitleBar`

声明一条标题栏。被标注的类必须实现 `TitleBarContribution` 并提供无参构造。页面可以用 `titleBarId` 指定使用哪条标题栏；没有指定或指向不存在的标题栏时使用默认标题栏。

- 源码：[PclAnnotations.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclAnnotations.kt)
- 接口：[TitleBarContribution](../components/Contributions.md#titlebarcontribution)
- 标题栏解析：[PclRegistries.titleBarFor](../components/PclRegistries.md#titlebarfor)
- 复用组件：[DefaultTitleBar](../components/DefaultTitleBar.md)、[DetailTitleBar](../components/DetailTitleBar.md)

## 注解定义

```kotlin
@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class PclTitleBar(
    val id: String = "",
    val order: Int = 0,
    val isDefault: Boolean = false,
    val enabled: Boolean = true,
    val plugin: String = ""
)
```

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | `""` | 标题栏唯一 ID；**留空时加载器使用 `titlebar:<类全限定名>`**。页面 `@PclPage.titleBarId`、按钮 `@PclTitleBarButton.titleBarId` 用这个 ID 引用 |
| `order` | `Int` | `0` | 排序；`defaultTitleBar()` 在多个 `isDefault = true` 的标题栏中取 `(order, id)` 最小者 |
| `isDefault` | `Boolean` | `false` | 作为默认标题栏（页面 `titleBarId` 为空或引用不存在时的回退目标）；多个为 true 时取排序第一个 |
| `enabled` | `Boolean` | `true` | `false` 时不注册 |
| `plugin` | `String` | `""` | 所属插件 ID；空串为核心贡献，始终注册 |

## 需要实现的接口

```kotlin
interface TitleBarContribution {
    @Composable
    fun Content(scope: TitleBarScope)
}
```

`TitleBarScope` 的关键成员（详见 [Contributions](../components/Contributions.md#titlebarscope)）：

| 成员 | 说明 |
| --- | --- |
| `appTitle` / `pageTitle` | 应用标题、当前页面标题（可被 `PageScope.setTitle` 修改） |
| `selectedPageId` / `route` | 当前页面 ID 与路由（含参数、`instanceId`） |
| `pages()` | 所有顶级页面（`topLevel = true`），已排序 |
| `selectPage(pageId)` | 切换到顶级页面（宿主实现为 `navigator.selectRoot`） |
| `canGoBack` / `back()` / `pushPage(pageId, args)` | 页面栈操作 |
| `buttons(position)` | 当前标题栏该分区的按钮（含通配按钮） |
| `window` / `registries` / `navigator` | 窗口控制、注册表、导航器 |

> [!IMPORTANT]
> 宿主 `PclApp` 会**固定渲染每个标题栏的 END 分区按钮**（默认是通配的最小化 / 关闭），标题栏切换时只做淡入淡出；传给标题栏内容的 scope 中 `buttons(END)` 为空列表，所以在标题栏内容里调用 `TitleBarButtonGroup(scope, END)` 不会重复显示。`START` / `CENTER` 分区按钮仍需在标题栏内容里显式调用 `TitleBarButtonGroup(scope, position)` 才会显示。标题栏切换时主体动画为：新标题从右侧滑入、旧标题向左滑出。

> [!NOTE]
> 在 `PclApp` 中，标题栏每次变化都会创建作用域快照并交给 `AnimatedContent` 做动画：切换条件是标题栏 ID 是否变化，同一个标题栏 ID 被不同页面复用时不播放整条滑入动画，只更新 `pageTitle` / `selectedPageId` 等状态。

## 示例

### 示例 1：最小自定义标题栏（替换默认标题栏）

```kotlin
@PclPlugin(id = "com.example:demo", name = "Demo 插件")
class DemoPlugin : Plugin

@PclTitleBar(
    id = "com.example:titlebar/main",
    order = -10,            // 比内置默认标题栏（order = 0）更靠前
    isDefault = true,       // 成为新的默认标题栏
    plugin = "com.example:demo"
)
class MainTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(
            modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)

            scope.pages().forEach { page ->
                TextButton(onClick = { scope.selectPage(page.id) }) {
                    Text(page.title, color = Color.White)
                }
            }

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.START)
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

> [!NOTE]
> 多个 `isDefault = true` 的标题栏共存时，`order` 更小（同 `order` 按 ID 字典序）的胜出。内置默认标题栏的 `order` 是 0，因此想替换它通常设负数，例如 `-10`。

### 示例 2：只给某个页面换标题栏（`isDefault = false`）

```kotlin
@PclTitleBar(
    id = "com.example:titlebar/plain",
    order = 20,
    plugin = "com.example:demo"
)
class PlainTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)
            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}

@PclPage(
    id = "com.example:page/plain",
    title = "极简页",
    titleBarId = "com.example:titlebar/plain",
    plugin = "com.example:demo"
)
class PlainPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Text("这个页面使用自定义标题栏", color = Color.White)
    }
}
```

### 示例 3：复用默认标题栏 / 详情标题栏

```kotlin
@PclTitleBar(id = "com.example:titlebar/reuse-default", order = 30)
class ReuseDefaultBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) = DefaultTitleBar(scope)
}

@PclTitleBar(id = "com.example:titlebar/reuse-detail", order = 31)
class ReuseDetailBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) = DetailTitleBar(scope)
}
```

（`DefaultTitleBar`、`DetailTitleBar` 的布局见 [DefaultTitleBar](../components/DefaultTitleBar.md) 与 [DetailTitleBar](../components/DetailTitleBar.md)。）

### 示例 4：带返回按钮与子页面入口的标题栏

```kotlin
@PclTitleBar(id = "com.example:titlebar/demo-nav", order = 40, plugin = "com.example:demo")
class DemoNavTitleBar : TitleBarContribution {
    @Composable
    override fun Content(scope: TitleBarScope) {
        Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            if (scope.canGoBack) {
                TextButton(onClick = { scope.back() }) { Text("返回", color = Color.White) }
            }
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)

            TextButton(onClick = {
                scope.pushPage("com.example:page/detail", mapOf("instance" to "BMTNII"))
            }) { Text("详情", color = Color.White) }

            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}
```

## 行为说明

| 主题 | 规则 |
| --- | --- |
| 标题栏选择顺序 | 有页面时：`page.titleBarId` 为空 → 默认标题栏；指定且存在 → 该标题栏；指定但不存在 → `@Core` 记录 `WARN` 日志 `page '…' references unknown titlebar '…', falling back to default` 并回退默认标题栏。没有页面时 → 默认标题栏 |
| 默认标题栏 | `isDefault = true` 中 `(order, id)` 最小者；否则所有已注册标题栏中 `(order, id)` 最小者；没有 → `null`（左上角显示 `appTitle` 文本） |
| ID 自动生成 | 注解 `id` 留空 → 注册 ID 为 `titlebar:<类全限定名>` |
| 标题栏是否可切换 | 标题栏不是页面；只能由页面 `titleBarId` 指定，或在默认选择时被选中。不存在「运行期给页面换标题栏」的 API（`PageScope.setTitle` 只改标题文本） |
| 按钮 | 标题栏决定渲染哪些按钮组；按钮按 `titleBarId` 过滤（`""` 通配） |
| 渲染出的标题栏 | 宿主用 `key(titleBar.id)` 渲染标题栏内容，切换标题栏会重建该区域 |
| 禁用 | `enabled = false` 或所属插件被禁用 → 该标题栏不注册 |

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 自定义标题栏没出现 | `isDefault` 为 `false` 且没有页面引用它；或 `order` 不够小；或 `plugin` 未加载 | 需要全局替换时设 `isDefault = true, order = -10`；局部替换在页面写 `titleBarId` |
| 标题栏没有窗口按钮 | 自定义内容没有调用 `TitleBarButtonGroup` | 加上按钮组 |
| 页面报 warning 并回退默认标题栏 | `titleBarId` 拼写错误或标题栏未注册 | 看 `@Core` 的 `WARN` 日志，核对 ID |
| 两个默认标题栏不知道谁生效 | 多个 `isDefault = true` | 用 `order`（越小越优先）明确优先级，或只保留一个 |
| 标题栏显示 `appTitle` 纯文本 | 没有可用的标题栏 | 确认内置 `pcl:builtin` 的默认标题栏已注册，或自己声明 `isDefault = true` |

## 相关

- 页面标题栏 ID：[PclPage](PclPage.md)
- 按钮：[PclTitleBarButton](PclTitleBarButton.md)
- 默认/详情标题栏与按钮组：[DefaultTitleBar](../components/DefaultTitleBar.md)、[DetailTitleBar](../components/DetailTitleBar.md)
- 注册表解析：[PclRegistries](../components/PclRegistries.md)
- 返回 [注解目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
