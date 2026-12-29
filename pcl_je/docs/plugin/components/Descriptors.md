# 描述符（Descriptors）

注册表中保存的不可变数据类。加载器把「注解参数 + 接口实例」组合成描述符，描述符的 `content` 是绑定了实例的 Composable lambda。一般插件作者不需要手动构造描述符；只有在 `Plugin.onLoad` 中手动注册贡献点（或编写测试 fixture）时才用到。

- 源码：[Descriptors.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Descriptors.kt)
- 作用域类型：[Navigation](Navigation.md)（`PageScope`）、[Contributions](Contributions.md)（`TitleBarScope`、`TitleBarButtonScope`）

## 目录

1. [`ContributionDescriptor`](#contributiondescriptor)
2. [`PageDescriptor`](#pagedescriptor)
3. [`SidebarDescriptor`](#sidebardescriptor)
4. [`TitleBarDescriptor`](#titlebardescriptor)
5. [`TitleBarButtonDescriptor`](#titlebarbuttondescriptor)

---

## `ContributionDescriptor`

四类描述符共同实现的接口，注册表只依赖 `id` 与 `order`。

```kotlin
interface ContributionDescriptor {
    val id: String
    val order: Int
}
```

### 示例：写一个通用的描述符工具函数

```kotlin
fun <T : ContributionDescriptor> ContributionRegistry<T>.registerIfAbsent(d: T): Boolean {
    if (contains(d.id)) return false
    register(d)
    return true
}

// 用法
registries.pages.registerIfAbsent(myPageDescriptor)
```

---

## `PageDescriptor`

页面描述符。`content` 接收 `PageScope`，宿主用 `key(route.instanceId)` 渲染它。

```kotlin
data class PageDescriptor(
    override val id: String,
    val title: String,
    override val order: Int = 0,
    val sidebarWidthDp: Int = 0,
    val isDefault: Boolean = false,
    val iconSvg: String? = null,
    val titleBarId: String = "",
    val topLevel: Boolean = true,
    val content: @Composable (PageScope) -> Unit
) : ContributionDescriptor
```

| 字段 | 说明 |
| --- | --- |
| `id` / `title` / `order` | 唯一 ID、默认标题、排序 |
| `sidebarWidthDp` | 侧边栏宽度（dp），0 不显示 |
| `isDefault` | 启动默认页面；多个为 true 时取 `order` 最小（同 order 按 id） |
| `iconSvg` | 导航按钮 SVG；`null` 为纯文字 |
| `titleBarId` | 页面使用的标题栏 ID；空串 = 默认标题栏，见 [PclRegistries.titleBarFor](PclRegistries.md#titlebarfor) |
| `topLevel` | 是否作为顶级页面（Tab / `selectRoot` 可选）；`false` 只能通过 `push` 打开 |
| `content` | 页面正文，参数是 `PageScope` |

> [!NOTE]
> `@PclPage.order` 默认是 `100`，而 `PageDescriptor.order` 默认是 `0`：通过注解注册时以注解为准；手动构造描述符时按构造参数或默认值。

### 示例：在 `onLoad` 中手动注册页面

```kotlin
override fun onLoad(context: PluginContext) {
    context.registries.pages.register(
        PageDescriptor(
            id = "com.example:page/manual",
            title = "Manual",
            order = 50,
            sidebarWidthDp = 0,
            titleBarId = "",          // 使用默认标题栏
            topLevel = true,
            content = { scope ->
                // 参数是 PageScope，可以直接使用
                Column(modifier = Modifier.padding(24.dp)) {
                    Text("手动注册的页面：${scope.route.pageId}", color = Color.White)
                    androidx.compose.material3.Button(onClick = {
                        scope.push("com.example:page/detail", mapOf("instance" to "manual"))
                    }) { Text("打开详情") }
                }
            }
        )
    )
}
```

### 示例：手动注册子页面（详情页）

```kotlin
override fun onLoad(context: PluginContext) {
    context.registries.pages.register(
        PageDescriptor(
            id = "com.example:page/detail",
            title = "详情",
            order = 60,
            titleBarId = "pcl:titlebar/detail",
            topLevel = false,
            content = { scope ->
                val instance = scope.arg("instance")
                LaunchedEffect(instance) { scope.setTitle("详情 - $instance") }
                Text("instance = $instance", color = Color.White)
            }
        )
    )
}
```

> [!IMPORTANT]
> 手动注册的贡献点不经过「`plugin` 归属检查」：它只在 `onLoad` 被调用时注册。如果所属插件被禁用（配置 `disabledPlugins` 或注解 `enabled = false`），`onLoad` 不会执行，自然不会注册；失效插件（`FAILED`）也不会继续往下走。

---

## `SidebarDescriptor`

侧边栏描述符。`content` 同样接收 `PageScope`，与所属页面的 `PageScope` 是同一个实例。

```kotlin
data class SidebarDescriptor(
    override val id: String,
    val pageId: String,
    override val order: Int = 0,
    val content: @Composable (PageScope) -> Unit
) : ContributionDescriptor
```

| 字段 | 说明 |
| --- | --- |
| `id` | 唯一 ID；重复抛 `RegisterConflictError` |
| `pageId` | 挂载到哪个页面（`PageDescriptor.id`） |
| `order` | 同一页面多个侧边栏的排列顺序 |
| `content` | 侧边栏正文 |

### 示例：手动给内置启动页挂一个侧边栏

```kotlin
override fun onLoad(context: PluginContext) {
    context.registries.sidebars.register(
        SidebarDescriptor(
            id = "com.example:sidebar/launch-info",
            pageId = "pcl:page/launch",
            order = 100
        ) { scope ->
            Column(modifier = Modifier.padding(16.dp)) {
                Text("附加侧边栏", color = Color.White)
                Text("当前页面：${scope.route.pageId}", color = Color(0xFFC9D6F2))
            }
        }
    )
}
```

---

## `TitleBarDescriptor`

标题栏描述符。

```kotlin
data class TitleBarDescriptor(
    override val id: String,
    override val order: Int = 0,
    val isDefault: Boolean = false,
    val content: @Composable (TitleBarScope) -> Unit
) : ContributionDescriptor
```

### 示例：手动注册一个标题栏并绑定到页面

```kotlin
override fun onLoad(context: PluginContext) {
    context.registries.titleBars.register(
        TitleBarDescriptor(
            id = "com.example:titlebar/minimal",
            order = 30,
            isDefault = false
        ) { scope ->
            Row(
                modifier = Modifier.fillMaxSize(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = scope.pageTitle.ifBlank { scope.appTitle },
                    color = Color.White,
                    modifier = Modifier.padding(start = 16.dp)
                )
                Spacer(Modifier.weight(1f))
                TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
            }
        }
    )

    context.registries.pages.register(
        PageDescriptor(
            id = "com.example:page/minimal",
            title = "极简",
            titleBarId = "com.example:titlebar/minimal",
            content = { scope -> Text("这个页面使用极简标题栏", color = Color.White) }
        )
    )
}
```

> [!TIP]
> `isDefault = true` 会影响所有没有填写 `titleBarId` 的页面；只想给某个页面换标题栏时保持 `isDefault = false`，在该页面的 `titleBarId` 中指定 ID。

---

## `TitleBarButtonDescriptor`

标题栏按钮描述符。加载器会把按钮接口实例的 `iconSvg` 读进 `iconSvg` 字段。

```kotlin
data class TitleBarButtonDescriptor(
    override val id: String,
    override val order: Int = 0,
    val position: TitleBarButtonPosition = TitleBarButtonPosition.END,
    val titleBarId: String = "",
    val tooltip: String = "",
    val iconSvg: String? = null,
    val content: @Composable (TitleBarButtonScope) -> Unit
) : ContributionDescriptor
```

### 示例：手动注册一个通配图标按钮

```kotlin
private const val STAR_SVG =
    """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path fill="#FFFFFF" d="M8 1l2 4.5 5 .5-3.7 3.3L12.4 15 8 12.4 3.6 15l1.1-5.7L1 6l5-.5z"/></svg>"""

override fun onLoad(context: PluginContext) {
    context.registries.titleBarButtons.register(
        TitleBarButtonDescriptor(
            id = "com.example:titlebar-button/star",
            order = 5,
            position = TitleBarButtonPosition.START,
            titleBarId = "",                 // 通配所有标题栏
            tooltip = "示例按钮",
            iconSvg = STAR_SVG
        ) { scope ->
            IconTitleBarButtonContributionImpl(scope.descriptor.id)  // 也可以直接绘制
        }
    )
}
```

上例中的 `IconTitleBarButtonContributionImpl` 只是示意自定义绘制；更常见的做法是复用 `IconTitleBarButtonContribution`（见 [IconTitleBarButtonContribution](IconTitleBarButtonContribution.md)），或者写一个直接调用 `scope.window` 的最小按钮：

```kotlin
context.registries.titleBarButtons.register(
    TitleBarButtonDescriptor(
        id = "com.example:titlebar-button/close-extra",
        order = 100,
        position = TitleBarButtonPosition.END,
        titleBarId = "com.example:titlebar/minimal",
        tooltip = "关闭窗口",
        iconSvg = null
    ) { scope ->
        TextButton(onClick = { scope.window.close() }) {
            Text("关闭", color = Color.White)
        }
    }
)
```

## 相关

- 注册表：[PclRegistries](PclRegistries.md)
- 作用域：[Contributions](Contributions.md)、[Navigation](Navigation.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
