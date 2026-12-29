# 组件（components）

本目录按组件拆分插件 API 与宿主 UI 的文档：接口与作用域、导航栈、描述符、注册表、生命周期、加载器、宿主界面与内置贡献点。注解本身的文档在 [../annotation/README.md](../annotation/README.md)。

## 速查表

| 组件 | 职责 | 什么时候看 | 文档 |
| --- | --- | --- | --- |
| 贡献接口 / 作用域 / `WindowController` | `PageContribution`、`SidebarContribution`、`TitleBarContribution`、`TitleBarButtonContribution`、`TitleBarScope`、`TitleBarButtonScope`、`WindowController` | 写贡献类、在标题栏里操作窗口、切换页面或打开子页面 | [Contributions.md](Contributions.md) |
| 页面导航 | `PageRoute`、`PageSession`、`PageScope`、`PageNavigator`、`DefaultPageNavigator` | 打开子页面、传参、返回、改标题、共享页面状态 | [Navigation.md](Navigation.md) |
| 描述符 | `PageDescriptor`、`SidebarDescriptor`、`TitleBarDescriptor`、`TitleBarButtonDescriptor` | 在 `onLoad` 中手动注册贡献点 | [Descriptors.md](Descriptors.md) |
| 注册表 | `ContributionRegistry`、`PclRegistries`、冻结与查询、按页面解析标题栏 | 了解贡献点如何存放、排序与查询 | [PclRegistries.md](PclRegistries.md) |
| 插件生命周期 | `Plugin`、`PluginContext`、`PluginManager`（日志用 Apache Log4j） | 实现 `onLoad` / `onEnable` / `onDisable`、查询插件状态 | [PluginManager.md](PluginManager.md) |
| 配置 | `PluginConfigLoader`、`PluginLoadConfig`、`plugins.json` 查找顺序 | 配置插件目录、禁用插件、数据目录、`failOnError` | [PluginConfigLoader.md](PluginConfigLoader.md) |
| 通用 JSON 配置 | `Config`、`ConfigNode`、`json()` / `toJson()`、`ConfigException` / `TypeError` | 在插件里读写自己的 JSON 配置文件、嵌套赋值与类型化读取 | [Config.md](Config.md) |
| 加载器 | `PluginBootstrap`、`PluginLoader`、`LoadedPlugins.close()` | 了解扫描流程、类加载隔离、嵌入或测试加载逻辑 | [PluginLoader.md](PluginLoader.md) |
| 宿主主界面 | `PclApp`：标题栏（按页面解析）+ 侧边栏 + 页面 + overlay | 改宿主布局或了解渲染规则 | [PclApp.md](PclApp.md) |
| 默认标题栏 | `DefaultTitleBar`、`TitleBarButtonGroup` | 复用默认标题栏或自定义标题栏 | [DefaultTitleBar.md](DefaultTitleBar.md) |
| 详情标题栏 | `DetailTitleBar`（内置 `pcl:titlebar/detail`）：返回箭头 + 页面标题 + 按钮 | 给子页面做带返回按钮的标题栏 | [DetailTitleBar.md](DetailTitleBar.md) |
| 图标按钮基类 | `IconTitleBarButtonContribution` | 快速写一个标题栏图标按钮 | [IconTitleBarButtonContribution.md](IconTitleBarButtonContribution.md) |
| 内置贡献点 | 内置页面 / 侧边栏 / 标题栏 / 窗口按钮的 ID | 挂载侧边栏到内置页面、替换或指定标题栏 | [BuiltinContributions.md](BuiltinContributions.md) |
| 异常与 Log4j 日志 | `RegisterConflictError` 等异常、日志格式 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message` | 插件没生效、查日志、按规范打日志 | [Log4jAndErrors.md](Log4jAndErrors.md) |

## 按任务找

- 写一个页面 / 侧边栏 / 标题栏 / 按钮 → 先看 [注解目录](../annotation/README.md)，再看 [Contributions](Contributions.md)
- 打开子页面、传参数、返回、动态标题 → [`@PclPage`](../annotation/PclPage.md) + [Navigation](Navigation.md)
- 做「实例设置」这类带返回按钮的详情页 → [DetailTitleBar](DetailTitleBar.md) + [Navigation](Navigation.md)
- 想换掉整个标题栏 → [`@PclTitleBar`](../annotation/PclTitleBar.md) + [DefaultTitleBar](DefaultTitleBar.md) + [BuiltinContributions](BuiltinContributions.md)
- 想在标题栏加图标按钮 → [`@PclTitleBarButton`](../annotation/PclTitleBarButton.md) + [IconTitleBarButtonContribution](IconTitleBarButtonContribution.md)
- 插件没出现 / 贡献点没注册 → [Log4jAndErrors](Log4jAndErrors.md) + [PluginLoader](PluginLoader.md)
- 想改配置或禁用插件 → [PluginConfigLoader](PluginConfigLoader.md)
- 在插件里读写自己的 JSON 配置文件 → [Config](Config.md)
- 想了解宿主如何渲染 → [PclApp](PclApp.md) + [DefaultTitleBar](DefaultTitleBar.md)

## 推荐阅读顺序

1. [Contributions](Contributions.md) —— 接口与作用域。
2. [Navigation](Navigation.md) —— 页面栈、参数、会话与动态标题。
3. [Descriptors](Descriptors.md) → [PclRegistries](PclRegistries.md) —— 贡献点怎样被保存与查询。
4. [PluginManager](PluginManager.md) → [PluginConfigLoader](PluginConfigLoader.md) → [PluginLoader](PluginLoader.md) —— 插件怎样被加载。
5. [PclApp](PclApp.md) → [DefaultTitleBar](DefaultTitleBar.md) → [DetailTitleBar](DetailTitleBar.md) → [IconTitleBarButtonContribution](IconTitleBarButtonContribution.md) —— 界面怎样渲染。
6. [BuiltinContributions](BuiltinContributions.md) + [Log4jAndErrors](Log4jAndErrors.md) —— 内置 ID 与排查。

## 相关入口

- [插件文档引导](../README.md)
- [注解目录](../annotation/README.md)
- [插件教程](../tutorial.md)
- [文档索引](../../README.md)
