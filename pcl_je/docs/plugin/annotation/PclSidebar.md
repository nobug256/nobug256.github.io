# `@PclSidebar`

声明一个侧边栏贡献点。被标注的类必须实现 `SidebarContribution` 并提供无参构造。侧边栏挂在指定页面的左侧，宽度由页面的 `sidebarWidthDp` 决定，可以给同一个页面挂多个。

- 源码：[PclAnnotations.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclAnnotations.kt)
- 接口：[SidebarContribution](../components/Contributions.md#sidebarcontribution)
- 页面注解：[PclPage](PclPage.md)

## 注解定义

```kotlin
@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class PclSidebar(
    val id: String = "",
    val pageId: String,
    val order: Int = 0,
    val enabled: Boolean = true,
    val plugin: String = ""
)
```

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | `""` | 侧边栏唯一 ID；**留空时加载器用类的全限定名**（如 `com.example.demo.DashboardSidebar`） |
| `pageId` | `String` | 必填 | 挂载到哪个页面（`@PclPage.id` 或内置 `pcl:page/…`）；指向不存在的页面不会报错，只是不显示 |
| `order` | `Int` | `0` | 同一页面多个侧边栏的排列顺序（越小越靠上） |
| `enabled` | `Boolean` | `true` | `false` 时不注册 |
| `plugin` | `String` | `""` | 所属插件 ID；空串为核心贡献，始终注册 |

## 需要实现的接口

```kotlin
interface SidebarContribution {
    @Composable
    fun Content(scope: PageScope)
}
```

`Content` 收到与所属页面正文**相同**的 `PageScope` 实例（同一 `route.instanceId`），可以读取 `scope.arg(...)`、`scope.session`、`scope.route`，也可以调用 `scope.setTitle` / `scope.push`。

> [!NOTE]
> 侧边栏的宽度和背景由宿主提供：宽度来自页面的 `sidebarWidthDp`（0 表示不显示），背景是主题的 `boxColor`。多个侧边栏在同一页面上按 `order` 纵向排列并**均分高度**；内容自己决定如何占满自己的区域。

## 示例

### 示例 1：最简侧边栏

```kotlin
package com.example.demo

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.pcl_je.plugin.PageScope
import org.pcl_je.plugin.PclSidebar
import org.pcl_je.plugin.SidebarContribution

@PclSidebar(
    id = "com.example:sidebar/home",
    pageId = "com.example:page/home",
    plugin = "com.example:demo"
)
class HomeSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Column(Modifier.padding(16.dp)) {
            Text("Demo 侧边栏", color = Color.White)
        }
    }
}
```

### 示例 2：与页面共享状态（`scope.session`）

```kotlin
// 页面
@Composable
override fun Content(scope: PageScope) {
    val count: Int = scope.session.get("count") ?: 0
    Button(onClick = { scope.session["count"] = count + 1 }) {
        Text("点击次数：$count")
    }
}

// 侧边栏
@PclSidebar(id = "com.example:sidebar/counter", pageId = "com.example:page/counter")
class CounterSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        val count: Int = scope.session.get("count") ?: 0
        Text("侧边栏看到的次数：$count", color = Color.White)
    }
}
```

> [!TIP]
> `scope.session` 是 Compose 可观察状态（`mutableStateMapOf`），页面与侧边栏读写同一个 key 时会自动重组，不需要额外事件总线。

### 示例 3：同一页面挂两个侧边栏

```kotlin
@PclSidebar(id = "com.example:sidebar/a", pageId = "com.example:page/home", order = 0)
class SidebarA : SidebarContribution {
    @Composable override fun Content(scope: PageScope) { Text("第一个侧边栏", color = Color.White) }
}

@PclSidebar(id = "com.example:sidebar/b", pageId = "com.example:page/home", order = 10)
class SidebarB : SidebarContribution {
    @Composable override fun Content(scope: PageScope) { Text("第二个侧边栏", color = Color.White) }
}
```

效果：`SidebarA` 占上半部分、`SidebarB` 占下半部分（高度各 50%）。

### 示例 4：给内置「启动」页挂一个附加侧边栏

```kotlin
@PclSidebar(
    id = "com.example:sidebar/launch-extra",
    pageId = "pcl:page/launch",
    order = 100,
    plugin = "com.example:demo"
)
class LaunchExtraSidebar : SidebarContribution {
    @Composable
    override fun Content(scope: PageScope) {
        Column(Modifier.padding(16.dp)) {
            Text("附加信息", color = Color.White)
            Text("当前页面：${scope.route.pageId}", color = Color(0xFFC9D6F2))
        }
    }
}
```

> [!NOTE]
> 内置启动页的侧边栏宽度是 300dp。挂上后，你的侧边栏与内置侧边栏均分高度（各 150dp 左右）；如需完整区域，请给自定义页面设置更大的 `sidebarWidthDp` 或只挂自己的侧边栏。

### 示例 5：手动注册（`onLoad` 中）

```kotlin
override fun onLoad(context: PluginContext) {
    context.registries.sidebars.register(
        SidebarDescriptor(
            id = "com.example:sidebar/manual",
            pageId = "com.example:page/home",
            order = 5
        ) { scope ->
            Text("手动注册的侧边栏 ${scope.route.pageId}", color = Color.White)
        }
    )
}
```

（`SidebarDescriptor` 见 [Descriptors](../components/Descriptors.md#sidebardescriptor)。）

## 行为说明

| 主题 | 规则 |
| --- | --- |
| 宽度 | 由页面的 `sidebarWidthDp` 控制，侧边栏注解本身没有宽度参数；宽度为 0 时不渲染任何侧边栏（即使有已注册的） |
| 布局 | 同一页面的侧边栏按窗口宽度横向占满侧边栏区域；高度纵向均分 |
| 生命周期 | 随页面路由实例创建/销毁；`PageSession` 与 `PageScope` 共享 |
| 页面不存在 | 不报错，侧边栏不会显示 |
| 禁用 | `enabled = false` 或所属插件被禁用 → 该侧边栏不注册 |
| 排序 | `order` 升序，同 `order` 按 `id` 字典序 |

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 侧边栏没有显示 | 页面 `sidebarWidthDp` 为 0，或 `pageId` 写错 | 设置页面宽度；确认 `pageId` 与 `@PclPage.id` 完全一致 |
| 两个侧边栏挤在一起 | 同一页面多个侧边栏均分高度 | 给每个侧边栏的 `order` 排好序；需要独占则删掉其他侧边栏 |
| 侧边栏不刷新 | 没有使用 `scope.session` / Compose 状态，或在普通变量里保存数据 | 用 `remember`/`mutableStateOf`，或 `scope.session` 与页面共享 |
| ID 冲突 | `id` 与已有侧边栏重复 | 换一个 ID；或留空（会自动使用类全限定名） |

## 相关

- 页面注解（宽度与 `sidebarWidthDp`）：[PclPage](PclPage.md)
- 导航与 `PageScope`：[Navigation](../components/Navigation.md)
- 注册表：[PclRegistries](../components/PclRegistries.md)
- 返回 [注解目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
