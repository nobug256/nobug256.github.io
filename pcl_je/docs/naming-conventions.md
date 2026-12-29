# 命名规则

本文约定 PCL Java Edition 仓库中包、类、文件、注解参数、贡献点 ID、资源与配置的命名方式。目标有三个：

- **一眼看出归属**：看到 `com.example:page/main` 就知道它属于 `com.example:demo` 插件；
- **全局唯一、稳定**：ID 一经发布不随显示文字或实现细节变化；
- **宿主解耦**：通过 ID 常量与注解关联，而不是通过类名或包路径互相引用。

> [!NOTE]
> 这些是仓库约定，不是编译器强制规则。已有代码（如根包 `org.pcl_je`、包 `org.pcl_je.launcherMc`、已有资源文件名）保持现状，不做批量重命名；新代码请遵循本文规则。

## 1. 插件 ID

格式：`<命名空间>:<插件名>`

| 部分 | 规则 | 示例 |
| --- | --- | --- |
| 命名空间 | 小写；推荐反转包名或作者标识，只含 `a-z0-9._-` | `com.example`、`pcl`、`test` |
| 分隔符 | 固定一个英文冒号 `:` | — |
| 插件名 | 小写短横线（kebab-case），简短、与功能相关 | `demo`、`download-plus` |

```kotlin
@PclPlugin(id = "com.example:demo", name = "示例插件", version = "1.0.0")
class DemoPlugin : Plugin
```

- 内置插件：`pcl:builtin`；测试 fixture：`test:fixture`。
- 不要使用大写、中文、空格或斜杠；插件 ID 不要求与 Kotlin 包名一致，但建议命名空间使用你的包名前缀。
- 插件 ID 同时用于 `disabledPlugins` 配置与 `@Pcl*` 注解的 `plugin` 参数，发布后不要修改。
- `@PclPlugin.name`、`@PclPage.title`、按钮 `tooltip` 是给用户看的文字，可以用中文。

## 2. 贡献点 ID

格式：`<命名空间>:<种类>/<名称>`

| 种类（kind） | 注解 | 接口 | 描述符 | ID 常量对象 | 内置示例 |
| --- | --- | --- | --- | --- | --- |
| `page` | `@PclPage` | `PageContribution` | `PageDescriptor` | `BuiltinPageIds` | `pcl:page/launch` |
| `sidebar` | `@PclSidebar` | `SidebarContribution` | `SidebarDescriptor` | `BuiltinSidebarIds` | `pcl:sidebar/launch` |
| `titlebar` | `@PclTitleBar` | `TitleBarContribution` | `TitleBarDescriptor` | `BuiltinTitleBarIds` | `pcl:titlebar/default` |
| `titlebar-button` | `@PclTitleBarButton` | `TitleBarButtonContribution` | `TitleBarButtonDescriptor` | `BuiltinTitleBarButtonIds` | `pcl:titlebar-button/minimize` |

规则：

1. **命名空间与所属插件一致**：插件 ID 冒号前的部分就是命名空间。`com.example:demo` 的页面写 `com.example:page/main`，而不是 `com.example.demo.page` 或 `demo:page/main`。
2. **名称使用 kebab-case**：全小写字母、数字与短横线，1～2 个英文单词即可，例如 `main`、`settings`、`quick-download`。
3. **ID 全局唯一**：四类贡献点各自在全局范围内唯一，重复注册会抛 `RegisterConflictError` 并跳过后注册的项；ID 也不能与内置 ID 冲突。
4. **ID 与显示文字分离**：`id` 保持稳定；`title`、`tooltip`、`name` 可随后修改或本地化。
5. **`plugin` 参数必须填写所属插件 ID**（第三方插件不允许留空）；留空只用于内置/核心贡献，它们始终注册。
6. **关联字段必须引用已存在的 ID**：
   - `@PclSidebar.pageId` 引用 `@PclPage.id`，且该页面 `sidebarWidthDp > 0` 时侧边栏才可见；
   - `@PclTitleBarButton.titleBarId` 引用 `@PclTitleBar.id`，留空 `""` 表示挂载到所有标题栏（通配按钮）；
   - 不要在一处改写、另一处漏改。
7. **常量集中管理**：同类 ID 放在一个 `object` 里用 `const val` 声明，名字用 `UPPER_SNAKE_CASE`，例如 `BuiltinPageIds.LAUNCH`、`BuiltinTitleBarIds.DEFAULT`。插件也可以自建 `DemoIds` 对象；少量局部 ID 可直接写在注解里。

```kotlin
// 推荐：命名空间与插件 ID 一致（示例省略 import；@Composable 方法与内容实现仅作占位）
@PclPlugin(id = "com.example:demo", name = "示例插件")
class DemoPlugin : Plugin

@PclPage(id = "com.example:page/main", title = "Demo", plugin = "com.example:demo")
class DemoPage : PageContribution {
    @Composable override fun Content(scope: PageScope) {
        Text("Demo 页面", color = Color.White)
    }
}

@PclSidebar(id = "com.example:sidebar/main", pageId = "com.example:page/main", plugin = "com.example:demo")
class DemoSidebar : SidebarContribution {
    @Composable override fun Content(scope: PageScope) {
        Text("Demo 侧边栏", color = Color.White)
    }
}

@PclTitleBar(id = "com.example:titlebar/main", isDefault = true, order = -1, plugin = "com.example:demo")
class DemoTitleBar : TitleBarContribution {
    @Composable override fun Content(scope: TitleBarScope) {
        Row(Modifier.fillMaxSize(), verticalAlignment = Alignment.CenterVertically) {
            Text(scope.pageTitle.ifBlank { scope.appTitle }, color = Color.White)
            Spacer(Modifier.weight(1f))
            TitleBarButtonGroup(scope, TitleBarButtonPosition.END)
        }
    }
}

@PclTitleBarButton(
    id = "com.example:titlebar-button/refresh",
    titleBarId = "com.example:titlebar/main",
    plugin = "com.example:demo",
)
class RefreshButton : IconTitleBarButtonContribution() {
    override val iconSvg: String = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"/>"""
    override fun onClick(scope: TitleBarButtonScope) = scope.window.toggleMaximize()
}
```

反例：

| 写法 | 问题 |
| --- | --- |
| `id = "1"` / `id = "我的页面"` | 不表达命名空间，可能冲突，不易检索 |
| 插件 ID `com.example:demo`，页面 ID `com.example.demo.page` | 不符合 `<命名空间>:<种类>/<名称>`，也与内置 ID 风格不一致 |
| `plugin = "demo"`（应与 `id` 完全一致） | 归属插件找不到，贡献点会被跳过并记录日志 |
| 注解中写了 `@PclSidebar(pageId = "com.example:page/root")`，但页面 ID 是 `com.example:page/main` | 侧边栏不会显示 |
| 给已发布的 ID 改名 | 依赖该 ID 的侧边栏、按钮、配置会失效；请先废弃旧 ID 再新增 |

## 3. 包与目录

- 根包固定为 `org.pcl_je`。
- 按职责分层，新代码放到对应包中：

| 新增内容 | 目标路径 / 包 |
| --- | --- |
| 插件核心模型（注解、接口、描述符、注册表、生命周期） | `shared/src/commonMain/kotlin/org/pcl_je/plugin/` |
| 与页面无关的 UI 宿主与标题栏渲染 | `.../org/pcl_je/ui/plugin/host/` |
| 内置贡献点（页面、侧边栏、标题栏、窗口按钮） | `.../org/pcl_je/ui/plugin/builtin/` |
| 通用 UI 组件 | `.../org/pcl_je/ui/components/` |
| 内置 SVG 图标（页面、标题栏按钮、返回箭头等，统一放在 `BuiltinIcons.kt` 的对象 `PclIcons` 中） | `.../org/pcl_je/ui/graphics/` |
| 页面与侧边栏的 Composable 实现 | `.../org/pcl_je/ui/pages/` |
| 主题、颜色与渐变 | `.../org/pcl_je/ui/theme/` |
| JVM 加载器、配置读取与引导入口 | `shared/src/jvmMain/kotlin/org/pcl_je/plugin/loader/` |
| 启动器（版本扫描、版本设置、启动入口、微软登录、Java 选择） | `shared/src/commonMain/kotlin/org/pcl_je/launcherMc/` |
| 加载器 / 配置测试 | `shared/src/jvmTest/kotlin/org/pcl_je/plugin/loader/` |
| 启动器测试 | `shared/src/jvmTest/kotlin/org/pcl_je/launcherMc/` |
| 测试用插件 fixture | `shared/src/jvmTest/kotlin/pcltest/fixture/` |

- 新包名统一全小写，不使用下划线或驼峰（现有 `org.pcl_je`、`org.pcl_je.launcherMc` 保持不动）；子包按领域命名，如 `plugin.loader`、`plugin.builtin`、`plugin.host`。
- 插件本身的代码包名由插件作者决定，建议使用反转域名，如 `com.example.demo`。
- 依赖方向必须与包结构一致：`plugin` 不依赖 `ui`；`ui.plugin.host` 只依赖 `plugin` 与通用 UI；`ui.plugin.builtin` 可以依赖 `ui.plugin.host` 与 `ui.pages`；`jvmMain` 的加载器依赖核心模型。

## 4. 类、接口、文件命名

Kotlin 官方风格（`kotlin.code.style=official`）：类型 `PascalCase`，函数与属性 `camelCase`，常量 `UPPER_SNAKE_CASE`，文件 `PascalCase`。

| 对象 | 约定 | 现有示例 |
| --- | --- | --- |
| 注解 | `Pcl` + 贡献点名称 | `PclPlugin`、`PclPage`、`PclSidebar`、`PclTitleBar`、`PclTitleBarButton` |
| 贡献点接口 | 名称 + `Contribution` | `PageContribution`、`SidebarContribution`、`TitleBarContribution`、`TitleBarButtonContribution` |
| 贡献点实现类 | 功能名 + 种类 + `Contribution`（或功能名 + 控件类型） | `LaunchPageContribution`、`LaunchSidebarContribution`、`DefaultTitleBarContribution`、`MinimizeTitleBarButtonContribution` |
| 标题栏按钮便捷基类 | 外观类型 + `TitleBarButtonContribution` | `IconTitleBarButtonContribution` |
| 描述符 | 名称 + `Descriptor` | `PageDescriptor`、`TitleBarButtonDescriptor` |
| 作用域 | 名称 + `Scope` | `PageScope`、`TitleBarScope`、`TitleBarButtonScope` |
| 导航 | 页面路由/会话/导航器 | `PageRoute`、`PageSession`、`PageNavigator`、`DefaultPageNavigator` |
| 枚举 | 名称本身（成员 `UPPER_SNAKE_CASE`） | `PluginState`、`TitleBarButtonPosition` |
| 注册表 | 单数 `XxxRegistry`，汇总为 `PclRegistries` | `ContributionRegistry`、`PclRegistries` |
| 管理器 / 加载器 / 配置 / 启动入口 | 名称 + 角色后缀 | `PluginManager`、`PluginLoader`、`PluginLoadConfig`、`PluginConfigLoader`、`PluginBootstrap` |
| ID / 图标常量 | 名称 + `Ids` | `BuiltinPageIds`、`BuiltinSidebarIds`、`BuiltinTitleBarIds`、`BuiltinTitleBarButtonIds`、`PclIcons` |
| 文件 | 与主类型同名；多个强相关的小类型可放同一文件 | `PclAnnotations.kt`（全部注解）、`BuiltinTitleBar.kt`（标题栏 + 窗口按钮 + 插件入口） |
| 测试 | `<被测类型>Test`，test 方法描述行为 | `PluginLoaderTest`、`PluginConfigLoaderTest`、`externalJarPluginIsDiscoveredLoadedAndClosed` |

- 插件作者不要在自己的插件中声明与 API 同名的类（如 `Plugin`、`PageDescriptor`、`PclRegistries`），避免阅读和导入混淆；若确需同名，靠包名区分。
- 实现类需要**无参构造**（Kotlin 默认无参构造即可）；如果使用 `object` 或带参构造，加载器无法实例化，会被跳过并记录日志。

## 5. 成员命名

| 对象 | 约定 | 示例 |
| --- | --- | --- |
| `@Composable` 函数 | `PascalCase` | `Content`、`PclApp`、`DefaultTitleBar`、`LaunchPage` |
| 普通函数 / 属性 | `camelCase` | `onClick`、`selectPage`、`iconSvg`、`sidebarWidthDp` |
| 事件回调 | `on` + 事件名 | `onLoad`、`onEnable`、`onDisable`、`onClick` |
| 布尔属性 / 参数 | `is` / `has` / `enabled` 前缀 | `isDefault`、`isMaximized`、`enabled` |
| 注解参数 | 与现有 API 保持一致，`camelCase` | `titleBarId`、`tooltip`、`pluginDataDirectory` |
| 常量与枚举成员 | `UPPER_SNAKE_CASE` | `DEFAULT`、`REGISTERED`、`START`、`END` |
| 日志名（Log4j `$name`） | 插件日志用插件显示名，宿主 / 核心模块统一为 `Core` | `SimplePlugin`、`Core` |

## 6. 资源与配置命名

- **Compose 资源**（`shared/src/commonMain/composeResources/drawable/`）：新增文件使用小写英文 kebab-case，建议加用途前缀，如 `icon-launch.svg`、`icon-close.svg`；不要用空格或中文文件名。已有的 `ETL-开始.svg`、`Minimize-2.svg` 等保持原名，避免破坏引用。
- **插件内置 SVG**：直接写在 `iconSvg` 里时使用合法的 `<svg>…</svg>` 字符串；较长时用 `"""...""".trimIndent()` 或抽为 `PclIcons` 风格的常量对象。
- **配置文件**：`plugins.json` 字段使用与 `PluginLoadConfig` 属性一致的 camelCase 名称；未知字段会被忽略并记录日志。字段完整含义见 [PluginConfigLoader](plugin/components/PluginConfigLoader.md)。
- **日志配置**：Log4j 的配置文件固定命名为 `log4j2.xml`；日志格式 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message` 由 PatternLayout 统一控制，说明见 [Log4jAndErrors](plugin/components/Log4jAndErrors.md#log4j-日志规范)。
- **插件目录**：默认 `plugins/`（相对进程工作目录）。单个插件多文件时使用 `plugins/<插件名>/` 子目录；jar 文件名用小写 kebab-case，如 `demo-plugin.jar`，避免空格。
- **插件数据目录**：不要手拼路径，使用 `PluginContext.dataDirectory`。它由 `pluginDataDirectory` + 清理后的插件 ID 生成：除字母、数字、`.`、`-`、`_` 外的字符都会替换为 `_`，例如插件 `com.example:demo` 对应 `plugin-data/com.example_demo`。
- **外部 jar**：文件名不带版本号后缀时更稳定（如 `demo-plugin.jar`），因为加载器会递归扫描目录内**所有** `.jar`，同时保留旧版本 jar 可能导致重复类或重复插件 ID。

## 7. 提交与分支命名

分支、提交信息与 PR 的命名见 [贡献指南](contributing.md) 中的「分支与提交」一节。
