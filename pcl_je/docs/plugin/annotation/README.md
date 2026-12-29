# 注解目录

PCL Java Edition 的插件体系以「**类 + 运行期注解**」声明插件与 UI 贡献点。本目录逐个说明注解，每个注解都配有完整示例；接口定义与宿主渲染细节见 [../components/README.md](../components/README.md)。

> [!NOTE]
> 为什么注解类而不是注解函数：Compose 编译器会给 `@Composable` 函数生成额外的合成参数，运行期反射无法稳定调用。因此采用「注解类 + 实现接口」：加载器反射创建某个类的无参实例，再由 UI 宿主调用接口方法。

## 注解速查

| 注解 | 标注的类必须实现 | 作用 | 注册到的表 | 默认 ID | 文档 |
| --- | --- | --- | --- | --- | --- |
| `@PclPlugin` | `Plugin` | 声明插件入口，参与生命周期与禁用控制 | 插件管理器 | 必须填 | [PclPlugin.md](PclPlugin.md) |
| `@PclPage` | `PageContribution` | 声明页面（正文） | `registries.pages` | 必须填 | [PclPage.md](PclPage.md) |
| `@PclSidebar` | `SidebarContribution` | 声明侧边栏 | `registries.sidebars` | 类全限定名 | [PclSidebar.md](PclSidebar.md) |
| `@PclTitleBar` | `TitleBarContribution` | 声明整条标题栏 | `registries.titleBars` | `titlebar:<类全限定名>` | [PclTitleBar.md](PclTitleBar.md) |
| `@PclTitleBarButton` | `TitleBarButtonContribution` | 声明标题栏按钮 | `registries.titleBarButtons` | 必须填 | [PclTitleBarButton.md](PclTitleBarButton.md) |

## 公共规则

1. **必须有无参构造**：Kotlin 默认可访问的无参构造即可（`class DemoPage : PageContribution`）。没有无参构造的类无法被实例化，`@Core` 日志会出现 `failed to instantiate …`（日志格式见 [Log4jAndErrors](../components/Log4jAndErrors.md#log4j-日志规范)）。
2. **ID 唯一且不能空白**：页面与按钮的 `id` 必填；同一张表内重复 ID 会抛 `RegisterConflictError`（继承 `Error`）。空白 ID 会抛 `IllegalArgumentException`。
3. **`plugin` 归属**：贡献类的 `plugin` 留空表示「核心贡献」（不受 `disabledPlugins` 影响）；非空时必须与某个已注册插件的 `@PclPlugin.id` 完全一致，否则该贡献类会被跳过，`@Core` 记录 `skipped …: owning plugin '…' is not loaded`。
4. **`enabled = false`**：该声明被整体跳过（对插件而言等效于加入 `disabledPlugins`）。
5. **加载阶段注册**：贡献在启动时由加载器一次性注册，加载完成后注册表冻结，运行期不可增删（详见 [PluginLoader](../components/PluginLoader.md) 与 [PclRegistries](../components/PclRegistries.md)）。
6. **注解参数是元数据**：`title`、`order`、`sidebarWidthDp` 等在注册时写入描述符，之后不会动态变化；需要运行时变化的值（如标题）请在 `Content` 中用 `PageScope.setTitle` 或 Compose 状态管理。
7. **接口的 `iconSvg`**：加载器会把页面 / 按钮实现类的 `iconSvg` 属性读入对应描述符（`PageDescriptor.iconSvg`、`TitleBarButtonDescriptor.iconSvg`）。

## 常用组合

| 目标 | 需要的内容 |
| --- | --- |
| 添加一个顶级页面 | `@PclPlugin`（宿主已有则无需重复）+ `@PclPage(topLevel = true)` + `PageContribution` |
| 添加一个带左侧栏的页面 | 上一个 + `@PclPage(sidebarWidthDp = 200)` + `@PclSidebar(pageId = …)` + `SidebarContribution` |
| 添加「实例设置」这类详情子页 | `@PclPage(topLevel = false, titleBarId = "pcl:titlebar/detail")` + `PageContribution`，在入口页 `scope.push(…)` |
| 给内置页面挂侧边栏 | `@PclSidebar(pageId = "pcl:page/launch")` 等 |
| 替换默认标题栏 | `@PclTitleBar(isDefault = true, order = -10)` + `TitleBarContribution`（用 `TitleBarButtonGroup` 渲染按钮） |
| 给某个标题栏加图标按钮 | `@PclTitleBarButton(titleBarId = "pcl:titlebar/detail", position = START)` + `IconTitleBarButtonContribution` |

> [!TIP]
> 只写贡献类时**不需要**每个类都加 `@PclPlugin`；一个插件只有一个入口类，页面/侧边栏/标题栏/按钮通过 `plugin = "<插件 id>"` 归属到它。

## 相关

- 编写步骤示例：[插件教程](../tutorial.md)
- 接口与作用域：[Contributions](../components/Contributions.md)
- 页面导航（`PageScope`、`push`、`setTitle`）：[Navigation](../components/Navigation.md)
- 页面标题栏解析：[PclRegistries.titleBarFor](../components/PclRegistries.md#titlebarfor)
- 返回 [插件文档引导](../README.md) · [文档索引](../../README.md)
