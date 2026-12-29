# `@PclPage`

声明一个页面贡献点。被标注的类必须实现 `PageContribution` 并提供无参构造。页面用于托管右侧主内容区，并可指定左侧栏宽度与使用的标题栏。

- 源码：[PclAnnotations.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclAnnotations.kt)
- 接口：[PageContribution](../components/Contributions.md#pagecontribution)
- 导航与参数：[Navigation](../components/Navigation.md)
- 标题栏解析：[PclRegistries.titleBarFor](../components/PclRegistries.md#titlebarfor)

## 注解定义

```kotlin
@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class PclPage(
    val id: String,
    val title: String,
    val order: Int = 100,
    val sidebarWidthDp: Int = 0,
    val isDefault: Boolean = false,
    val titleBarId: String = "",
    val topLevel: Boolean = true,
    val enabled: Boolean = true,
    val plugin: String = ""
)
```

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | 必填 | 页面唯一 ID；作为导航目标、侧边栏 `pageId`、`titleBarId` 解析的标识。不能为空白 |
| `title` | `String` | 必填 | 页面默认标题，显示在默认标题栏 Tab 中；运行时可通过 `PageScope.setTitle` 修改 |
| `order` | `Int` | `100` | 排序（越小越靠前）；用于默认标题栏 Tab 顺序与 `defaultPage()` 的选择 |
| `sidebarWidthDp` | `Int` | `0` | 左侧栏宽度（dp），0 表示不显示侧边栏 |
| `isDefault` | `Boolean` | `false` | 启动时默认页面；多个为 true 时取排序（`order`, `id`）后第一个；建议只给 `topLevel = true` 的页面设置 |
| `titleBarId` | `String` | `""` | 页面使用的标题栏 ID。空串表示用默认标题栏；指向不存在的 ID 时日志警告并回退默认标题栏 |
| `topLevel` | `Boolean` | `true` | 是否顶级页面：true 出现在默认标题栏导航中，可被 `selectRoot` / `selectPage` 选中；false 只能通过 `push` 打开（详情页、设置子页等） |
| `enabled` | `Boolean` | `true` | `false` 时该页面不注册 |
| `plugin` | `String` | `""` | 所属插件 ID；空串为核心贡献，始终注册 |

## 需要实现的接口

```kotlin
interface PageContribution {
    val iconSvg: String? get() = null

    @Composable
    fun Content(scope: PageScope)
}
```

| 成员 | 说明 |
| --- | --- |
| `iconSvg` | 可选。默认标题栏的导航按钮用它渲染 18dp 图标；`null`/空串为纯文字 |
| `Content(scope)` | 页面主体。`scope` 提供路由参数、共享会话、动态标题与导航方法 |

> [!NOTE]
> 页面 `Content` 收到的是 `PageScope`（不是无参）。同一页面的所有侧边栏也收到**同一个** `PageScope`，所以它们通过 `scope.session` 共享数据。

## 示例

### 示例 1：最小页面（顶级 Tab）

```kotlin
package com.example.demo

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import org.pcl_je.plugin.PageContribution
import org.pcl_je.plugin.PageScope
import org.pcl_je.plugin.PclPage

@PclPage(
    id = "com.example:page/home",
    title = "Demo 首页",
    order = 10,
    plugin = "com.example:demo"
)
class HomePage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Hello, PCL!", color = Color.White)
        }
    }
}
```

### 示例 2：带图标与左侧栏的页面

```kotlin
@PclPage(
    id = "com.example:page/dashboard",
    title = "仪表盘",
    order = 20,
    sidebarWidthDp = 220,
    isDefault = true,
    plugin = "com.example:demo"
)
class DashboardPage : PageContribution {
    override val iconSvg: String = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18"><rect x="2" y="2" width="6" height="6" fill="#FFFFFF"/><rect x="10" y="2" width="6" height="6" fill="#FFFFFF"/><rect x="2" y="10" width="6" height="6" fill="#FFFFFF"/><rect x="10" y="10" width="6" height="6" fill="#FFFFFF"/></svg>"""

    @Composable
    override fun Content(scope: PageScope) {
        Column(Modifier.fillMaxSize().padding(24.dp)) {
            Text("仪表盘", color = Color.White, fontSize = 20.sp)
            Text("这是页面正文；左侧栏宽 220dp", color = Color(0xFFC9D6F2))
        }
    }
}

@PclSidebar(
    id = "com.example:sidebar/dashboard",
    pageId = "com.example:page/dashboard",
    plugin = "com.example:demo"
)
class DashboardSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Column(Modifier.fillMaxSize().padding(16.dp)) {
            Text("仪表盘侧边栏", color = Color.White)
        }
    }
}
```

### 示例 3：子页面（详情页）+ 从首页打开 + 参数与动态标题

```kotlin
// 在首页里打开详情页
@Composable
override fun Content(scope: PageScope) {
    Column(Modifier.padding(24.dp)) {
        Button(onClick = {
            scope.push(
                pageId = "com.example:page/detail",
                args = mapOf("instance" to "BMTNII")
            )
        }) { Text("打开实例设置") }
    }
}

@PclPage(
    id = "com.example:page/detail",
    title = "实例设置",
    order = 200,
    topLevel = false,                          // 不出现在 Tab 中
    titleBarId = "pcl:titlebar/detail",        // 使用内置详情标题栏（返回按钮 + 动态标题）
    plugin = "com.example:demo"
)
class DetailPage : PageContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val instance = scope.arg("instance", "未知实例")

        // 参数变化时更新标题（只影响当前页面实例）
        LaunchedEffect(instance) {
            scope.setTitle("实例设置 - $instance")
        }

        Column(Modifier.padding(24.dp)) {
            Text("实例：$instance", color = Color.White)
            Button(onClick = { scope.back() }) { Text("返回") }
        }
    }
}
```

### 示例 4：可编辑的标题（`DetailTitleBar` 的返回 + 标题联动）

```kotlin
@Composable
override fun Content(scope: PageScope) {
    Column(Modifier.padding(24.dp)) {
        var name by remember { mutableStateOf("BMTNII") }
        Text("当前参数：${scope.arg("instance")}", color = Color.White)
        Button(onClick = { scope.setTitle("详情 - $name") }) {
            Text("把标题设为 详情 - $name")
        }
    }
}
```

### 示例 5：通过 `scope.session` 与侧边栏共享状态

```kotlin
@Composable
override fun Content(scope: PageScope) {
    val count: Int = scope.session.get("count") ?: 0
    Button(onClick = { scope.session["count"] = count + 1 }) {
        Text("计数：$count")
    }
}
```

> [!NOTE]
> `PageSession` 的生命周期跟随**路由实例**：同一个页面 push 两次是两个不同的 `instanceId` → 两份独立会话；返回根页面时其会话仍保留。

## 行为说明

| 主题 | 规则 |
| --- | --- |
| 默认页面 | `isDefault = true` 中最先排序者；无则取排序后的第一个页面；再没有则 `null`（界面显示「没有可用的页面，请检查插件配置。」） |
| `topLevel` | 仅影响默认导航与 `selectRoot`/`selectPage`；`push` 可以打开任意已注册页面 |
| 标题栏选择 | `titleBarId` 非空 → 查找该 ID 的标题栏，找不到则日志警告并回退默认标题栏；空 → 默认标题栏 |
| 标题 | 页面初始标题为 `title`；调用 `scope.setTitle(...)` 后标题栏收到新标题；返回该页面时仍保持修改后的标题 |
| 参数 | `scope.route.args` 是 push 时传入的 `Map<String, String>`；`scope.arg(key, default)` 取值 |
| 侧边栏 | `sidebarWidthDp > 0` 时显示；宽度切换有 220ms 动画；该页面所有侧边栏按 `order` 纵向均分高度 |
| 注册 | 页面与侧边栏是两个独立注册表；侧边栏 `pageId` 指向不存在的页面不会报错，只是不会显示 |

> [!TIP]
> 想在默认标题栏 Tab 中修改页面顺序，调整 `@PclPage.order`（越小越靠前）；同一个 `order` 按 `id` 字典序排序。

> [!IMPORTANT]
> `@PclPage` 的 `order` 默认值是 `100`，而 `PageDescriptor.order` 手动构造时的默认值是 `0`：通过注解注册时以注解为准。

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 页面不出现 | `enabled = false`、所属插件未注册/被禁用、`id` 重复或空白 | 查看 `@Core` 日志中的 `skipped page …` 与统计行 |
| Tab 中没有该页面 | `topLevel = false`，或 `order` 靠后 | 保持 `topLevel = true`，调整 `order` |
| 点击 Tab 不切换 | 已处于该页面；或页面为子页面 | 检查 `topLevel` |
| 侧边栏不显示 | `sidebarWidthDp = 0` 或没有该页面的侧边栏 | 设置宽度并注册 `@PclSidebar(pageId = …)` |
| 标题栏不是想要的 | `titleBarId` 写错被回退；或字符串大小写不一致 | 看 `@Core` 的 `WARN` 日志 `page '…' references unknown titlebar '…'` |
| 页面状态丢失 | push 了同一页面的新实例，或 `remember` 的 key 不对 | 状态放进 `scope.session` 或按 `route.instanceId` 记忆 |

## 相关

- 导航（`PageScope` / `PageNavigator` / `push` / `back`）：[Navigation](../components/Navigation.md)
- 侧边栏注解：[PclSidebar](PclSidebar.md)
- 详情标题栏组件：[DetailTitleBar](../components/DetailTitleBar.md)
- 返回 [注解目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
