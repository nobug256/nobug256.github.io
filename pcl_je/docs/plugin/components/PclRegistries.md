# `PclRegistries` 与 `ContributionRegistry`

`org.pcl_je.plugin` 中的贡献点注册表。加载器在加载阶段向注册表写入贡献点，加载完成后冻结；宿主界面只读注册表。页面、侧边栏、标题栏与标题栏按钮分别存放在四张表里。

- 源码：[PclRegistries.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclRegistries.kt)
- 描述符定义：[Descriptors](Descriptors.md)

## `ContributionRegistry<T : ContributionDescriptor>`

```kotlin
class ContributionRegistry<T : ContributionDescriptor>(kind: String) {
    val isFrozen: Boolean
    fun register(contribution: T)
    fun registerAll(contributions: Iterable<T>)
    fun unregister(id: String): Boolean
    operator fun get(id: String): T?
    fun contains(id: String): Boolean
    fun all(): List<T>
    fun size(): Int
    fun clear()
}
```

| 成员 | 行为 | 失败情况 |
| --- | --- | --- |
| `register(contribution)` | 按 `id` 注册 | 空 / 空白 id → `IllegalArgumentException`；重复 id → `RegisterConflictError`；冻结后 → `IllegalStateException`（消息含 `registry is frozen: contributions can only be registered during plugin loading`） |
| `registerAll(iterable)` | 逐个 `register` | 同上，中途出错时已注册的保留 |
| `unregister(id)` | 移除并返回是否存在 | 冻结后 → `IllegalStateException` |
| `get(id)` / `contains(id)` | 读取 / 判断 | — |
| `all()` | 返回 List，按 `order` 升序、`id` 字典序 | — |
| `size()` | 当前条目数 | — |
| `clear()` | 清空（测试/重新加载用） | 冻结后 → `IllegalStateException` |
| `isFrozen` | 是否已冻结 | — |

### 示例：注册、查询、排序与重复检测

```kotlin
val pages = ContributionRegistry<PageDescriptor>("page")

pages.register(PageDescriptor(
    id = "com.example:page/b",
    title = "B",
    order = 2,
    content = { _ -> Text("B") }
))
pages.register(PageDescriptor(
    id = "com.example:page/a",
    title = "A",
    order = 1,
    content = { _ -> Text("A") }
))

pages.contains("com.example:page/a")      // true
pages.get("com.example:page/a")?.title    // "A"
pages.size()                               // 2
pages.all().map { it.id }                  // [com.example:page/a, com.example:page/b]

val removed: Boolean = pages.unregister("com.example:page/b")  // true
pages.clear()
```

### 示例：捕获重复注册

```kotlin
try {
    pages.register(sameIdDescriptor)
} catch (e: RegisterConflictError) {
    // 注意：RegisterConflictError 继承 Error，不是 Exception
    println("ID 冲突：${e.message}")
}
```

> [!NOTE]
> 冻结是 `internal` 的，只能通过 `PclRegistries.freeze()` 触发；加载完成后调用。

---

## `PclRegistries`

```kotlin
class PclRegistries {
    val pages: ContributionRegistry<PageDescriptor>
    val sidebars: ContributionRegistry<SidebarDescriptor>
    val titleBars: ContributionRegistry<TitleBarDescriptor>
    val titleBarButtons: ContributionRegistry<TitleBarButtonDescriptor>

    fun sidebarsForPage(pageId: String): List<SidebarDescriptor>
    fun titleBarButtonsFor(titleBarId: String): List<TitleBarButtonDescriptor>
    fun topLevelPages(): List<PageDescriptor>
    fun defaultPage(): PageDescriptor?
    fun defaultTitleBar(): TitleBarDescriptor?
    fun titleBarFor(page: PageDescriptor): TitleBarDescriptor?
    fun freeze()
    val isFrozen: Boolean
}
```

### 示例：四张表的查询

```kotlin
// 某个页面的侧边栏（按 order, id 排序）
val sidebars = registries.sidebarsForPage("pcl:page/launch")
sidebars.forEach { sidebar -> println(sidebar.id) }

// 挂到某个标题栏的按钮：显式绑定到该标题栏的，外加 titleBarId = "" 的通配按钮
val buttons = registries.titleBarButtonsFor("pcl:titlebar/detail")

// 显示在默认标题栏导航里的页面（topLevel = true）
val tabs = registries.topLevelPages()

// 默认页面 / 默认标题栏：先取 isDefault = true，再取排序后的第一个，没有则 null
val startPage = registries.defaultPage()
val baseBar = registries.defaultTitleBar()
```

### `titleBarFor`

`PclRegistries.titleBarFor(page)` 解析页面实际使用的标题栏，也是 `PclApp` 使用的逻辑：

1. 页面 `titleBarId` 为空 → 返回 `defaultTitleBar()`；
2. 指定的标题栏已注册 → 返回它；
3. 指定的标题栏不存在 → `@Core` 打出 `WARN` 日志
   `page '<pageId>' references unknown titlebar '<id>', falling back to default`，
   然后返回 `defaultTitleBar()`。

#### 示例：给页面指定标题栏并验证解析结果

```kotlin
registries.titleBars.register(TitleBarDescriptor(
    id = "com.example:titlebar/detail",
    order = 10,
    content = { scope -> DetailTitleBar(scope) }
))
registries.pages.register(PageDescriptor(
    id = "com.example:page/detail",
    title = "详情",
    titleBarId = "com.example:titlebar/detail",
    content = { scope -> Text("detail", color = Color.White) }
))

val page = registries.pages["com.example:page/detail"]!!
val resolved = registries.titleBarFor(page)
println(resolved?.id)     // "com.example:titlebar/detail"

// 指向不存在的 ID：@Core 打出 WARN 日志并回退到默认标题栏
val broken = PageDescriptor(
    id = "com.example:page/broken",
    title = "Broken",
    titleBarId = "com.example:titlebar/missing",
    content = { _ -> }
)
println(registries.titleBarFor(broken)?.id)   // 默认标题栏的 ID
```

> [!WARNING]
> 注册表在加载完成后冻结，运行期不可增删贡献点。运行期 `PluginManager.disable()` 也不会撤销已注册的界面贡献；界面贡献的去留由加载阶段的 `disabledPlugins` / `enabled = false` 决定。

### 示例：加载后冻结并演示只读

```kotlin
registries.freeze()
check(registries.isFrozen)

try {
    registries.pages.unregister("com.example:page/a")
} catch (e: IllegalStateException) {
    println(e.message)  // ... registry is frozen: contributions can only be registered during plugin loading
}
```

## 相关

- 描述符：[Descriptors](Descriptors.md)
- 导航器如何使用默认页面：[Navigation](Navigation.md)
- 生命周期：[PluginManager](PluginManager.md)
- 加载器：[PluginLoader](PluginLoader.md)
- 返回 [组件目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
