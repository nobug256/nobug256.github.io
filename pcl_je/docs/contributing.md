# 贡献指南

> [!NOTE]
> 感谢你愿意改进 PCL Java Edition。本文说明开发环境、架构约束、分支与提交规范以及 PR 检查清单；开始写代码前，请先读 [命名规则](naming-conventions.md) 以及 [插件文档引导](plugin/README.md) 下的 [注解目录](plugin/annotation/README.md) 与 [组件目录](plugin/components/README.md)。

> [!IMPORTANT]
> 本仓库不允许完全由 AI 生成的代码进入仓库  
> AI 仅允许辅助人类编码、生成doc，所有代码和doc都需要人类阅读

## 1. 开始之前

- 较大的改动（新增扩展点、调整加载流程、重构 UI 宿主）请先开 issue 描述使用场景与方案，避免方向不一致。
- 修复小问题或补充文档可以直接提交 PR，但请在 PR 中说明原因与验证方式。
- 一次提交/一个 PR 只做一件事；不要把格式化改动、重命名和功能改动混在一起。
- 请先搜索已有 issue 与 PR，避免重复工作。

## 2. 开发环境

- JDK：当前开发环境使用 JDK 25（仓库自带 Gradle Wrapper 9.9.3，无需单独安装 Gradle）。
- 依赖版本统一在 [`gradle/libs.versions.toml`](../gradle/libs.versions.toml) 管理：Kotlin 2.5.0、Compose Multiplatform 1.13.0。
- 常用命令（Windows 把 `./gradlew` 换成 `.\gradlew.bat`）：

```bash
# 运行桌面端
./gradlew :desktopApp:run

# 热重载（需要 auto-reload 支持）
./gradlew :desktopApp:hotRun --auto

# 只编译共享模块
./gradlew :shared:compileKotlinJvm

# 运行全部 JVM 测试
./gradlew :shared:jvmTest

# 运行单个测试类
./gradlew :shared:jvmTest --tests "org.pcl_je.plugin.loader.PluginLoaderTest"
```

> [!WARNING]
> 当前构建配置启用了 Skiko 依赖兼容性检查，构建日志中可能出现 `Skiko dependencies' versions are incompatible` 警告（来自 `sketch4` 的传递依赖），这是已知警告，不影响测试通过；除非你确实在升级依赖，否则不要把版本调整混进功能 PR。

## 3. 架构约束（必须遵守）

项目的核心目标是**插件与界面解耦**：宿主不认识任何具体页面，页面/侧边栏/标题栏/按钮都通过注解声明，经注册表交给宿主渲染。

```text
shared/src/commonMain/kotlin/org/pcl_je/
├─ plugin/                 插件核心：注解、贡献接口、描述符、注册表、生命周期（不做 UI 组合）
├─ ui/plugin/host/         宿主：PclApp 只读 PclRegistries；默认标题栏渲染；图标按钮基类
├─ ui/plugin/builtin/      内置插件：用注解把内置页面、侧边栏、标题栏、窗口按钮接入
├─ ui/pages/               具体页面的 Composable（只被 builtin 引用）
├─ ui/components/ theme/   通用组件、颜色与主题
└─ launcherMc/             启动器：版本扫描、版本设置、启动入口、微软登录、Java 选择（直接用 JVM API）

shared/src/jvmMain/kotlin/org/pcl_je/plugin/loader/    JVM 加载器：扫描、实例化、注册、配置读取
```

必须遵守的规则：

1. **依赖方向**：`org.pcl_je.plugin` 不依赖 `org.pcl_je.ui`；`ui.plugin.host` 只依赖 `plugin` 与通用 UI，**不得 import `ui.pages` 或 `ui.plugin.builtin`**；`ui.plugin.builtin` 才可以引用具体页面实现。页面栈、路由与作用域属于 `org.pcl_je.plugin` 的 `Navigation.kt`，宿主只负责调用 `PageNavigator`。
2. **宿主不写特判**：不要在 `PclApp`、`DefaultTitleBar` 中按页面 ID / 插件 ID 写 `if/when` 分支；需要新能力就扩展注册表、描述符或作用域。
3. **用注解声明贡献点**：新增或修改内置内容时，优先在实现类上加 `@PclPage` / `@PclSidebar` / `@PclTitleBar` / `@PclTitleBarButton`，让加载器统一注册；不要把贡献点硬编码进宿主。
4. **加载后只读**：`PluginLoader` 在 `loadAll()` 之后会冻结注册表，运行期不能再注册贡献点；动态行为（计数、刷新、下载状态等）应放在插件自己的 Compose state 或状态对象中。
5. **加载逻辑可配置**：新的加载行为优先做成 `PluginLoadConfig` 字段，并在 `PluginConfigLoader` 中支持同名 JSON 字段；不要在加载器里写死路径或开关。
6. **外部插件只依赖 API**：插件代码应依赖 `org.pcl_je.plugin.*` 与 `org.pcl_je.ui.plugin.host.*`；`ui.components` / `ui.theme` 属于宿主内部实现，可能随 UI 调整，外部插件应自行实现界面样式。
7. **API 变更保持同步**：修改注解参数、接口、描述符或配置字段时，同步更新 README、`doc/plugin/annotation/` 与 `doc/plugin/components/` 下的对应文档、相关教程与测试。删除或重命名公开 API 前请先确认仓库内所有引用。

## 4. 分支与提交

| 项 | 规则 | 示例 |
| --- | --- | --- |
| 分支 | `<类型>/<简短英文描述>`，小写 kebab-case | `feat/plugin-config-dir`、`fix/sidebar-width`、`docs/naming-guide` |
| 提交信息 | Conventional Commits：`<type>(<scope>): <说明>` | `feat(plugin): 支持插件数据目录配置` |
| 类型 | `feat` / `fix` / `docs` / `refactor` / `test` / `perf` / `style` / `chore` | `docs: 新增插件教程与文档目录` |
| scope | 可选，建议用模块或领域：`plugin`、`loader`、`ui`、`doc`、`build` | `fix(loader): 关闭外部 jar 类加载器释放文件句柄` |

> [!TIP]
> 提交说明用「做了什么」，不要只写「fix bug」。破坏性变更在提交信息正文里以 `BREAKING CHANGE:` 开头说明影响范围。

## 5. 提交前检查清单

- [ ] `./gradlew :shared:jvmTest` 全部通过（Windows 用 `.\gradlew.bat`）。
- [ ] 涉及界面显示或交互的改动，已运行 `:desktopApp:run` 人工确认（建议附截图或录屏到 PR）。
- [ ] 新增/修改的贡献点 ID 符合 [命名规则](naming-conventions.md)，第三方贡献点填写了 `plugin = "..."`。
- [ ] 没有在宿主（`ui/plugin/host/`）中引入对页面或内置插件的依赖，也没有按 ID 写死分支。
- [ ] 新增/修改注解、接口、配置字段时，已同步更新 `README.md`、`doc/plugin/annotation/`（新注解需新增同名 `.md` 并登记到该目录 `README.md`）与 `doc/plugin/components/` 下的对应文档。
- [ ] 没有留下调试输出、临时文件、注释掉的代码；格式化只改动了本次相关代码。
- [ ] 新行为有测试覆盖（加载器/配置相关改动至少补一个断言）。

## 6. 新增一个扩展点的流程

如果现有扩展点（页面、侧边栏、标题栏、标题栏按钮）无法满足需求，按以下顺序新增，并保持「注解 + 接口 + 描述符 + 注册表 + 宿主 + 内置示例」的闭环：

1. **接口与描述符**（`plugin/Contributions.kt`、`plugin/Descriptors.kt`）：
   - 定义 `XxxContribution` 接口，需要宿主上下文时定义 `XxxScope`，不要把 UI 类型泄漏进核心模型；
   - 定义 `XxxDescriptor : ContributionDescriptor`，`id` 与 `order` 来自接口约定，内容以可调用的 lambda 或接口实例保存。
2. **注册表**（`plugin/PclRegistries.kt`）：新增一个 `ContributionRegistry<XxxDescriptor>` 字段，如需按页面/标题栏关联则加查询方法（参考 `sidebarsForPage`、`titleBarButtonsFor`）。
3. **注解**（`plugin/PclAnnotations.kt`）：新增 `@PclXxx`，参数风格与现有注解一致（`id`、`order`、`enabled`、`plugin`，可选的默认 ID 生成规则写进 KDoc）。
4. **加载器**（`jvmMain/.../PluginLoader.kt`）：在 `registerContributions` 中识别注解，执行统一的启用/归属检查 `pluginAllowed`，实例化后注册到对应注册表；注意空 ID 的默认规则（参考 sidebar / titlebar 的 `ifBlank`）。
5. **宿主渲染**：由 `PclApp` 或新建的宿主文件从注册表读取并渲染，不 import 任何具体实现；需要窗口能力时扩展 `WindowController` 或作用域。
6. **内置示例**：在 `ui/plugin/builtin/` 新增一个带注解的示例类，ID 放进对应的 `Builtin*Ids` 常量对象，保持「内置 = 核心贡献（`plugin` 留空）」的约定。
7. **测试与文档**：在 `shared/src/jvmTest` 的 fixture 包中添加带注解的测试类，在 `PluginLoaderTest` 中断言注册成功、冲突与禁用行为；同步更新 README、[注解目录](plugin/annotation/README.md) / [组件目录](plugin/components/README.md) 下的对应文档，以及 [命名规则](naming-conventions.md) 中的种类表与 ID 规则。

> [!IMPORTANT]
> 不要把 `@Composable` 直接作为注解目标加在函数上：Compose 编译器会为 Composable 函数生成额外的合成参数，运行期反射无法稳定调用。本项目的统一做法是「注解类 + 实现接口 + 无参构造」。

## 7. 新增或修改内置页面

1. 在 `ui/pages/` 实现页面和（可选的）侧边栏 Composable，不涉及注册逻辑。
2. 在 `ui/plugin/builtin/BuiltinPages.kt` 添加 `@PclPage` 贡献类（需要侧边栏时再添加 `@PclSidebar` 贡献类），并把 ID 常量放进 `BuiltinPageIds` / `BuiltinSidebarIds`。
3. 需要的参数（`title`、`order`、`sidebarWidthDp`、`isDefault`）在注解里声明；页面切换动画、侧边栏宽度动画由宿主统一处理。
4. **不要**修改 `PclApp.kt` 来「注册」这个页面：只要注解被加载器扫描到，它就会自动出现在默认标题栏的导航中。如果页面是子页面性质，把 `topLevel` 设为 `false` 并给它指定 `titleBarId`（如 `pcl:titlebar/detail`），再从其他页面用 `scope.push(...)` 打开；导航模型与示例见 [Navigation](plugin/components/Navigation.md)。
5. 运行应用确认页面显示与侧边栏宽度动画正常，必要时在 `PluginLoaderTest` 中补充断言。

## 8. 测试

- 测试位于 `shared/src/jvmTest/kotlin/`，主要覆盖插件加载器（`org.pcl_je.plugin.loader`）与配置解析；测试类命名为 `<被测类型>Test`，测试方法描述行为。
- 跨插件的测试 fixture 放在 `pcltest.fixture` 包，**不要**让 fixture 被应用的 classpath 扫描误加载（测试中通过 `scanPackages = emptyList()` 或隔离类加载器控制）。
- 测试应离线、可重复运行；涉及文件系统的测试使用临时目录并在结束时清理，外部 jar 测试要验证 `LoadedPlugins.close()` 后文件句柄已释放。
- 运行全部测试：`./gradlew :shared:jvmTest`；定位单个测试类使用 `--tests`。

## 9. 文档贡献

| 改动内容 | 应更新的文档 |
| --- | --- |
| 新功能、用户可见行为 | `README.md` 的「当前功能」与相关章节 |
| 新增/修改插件 API、配置字段、加载流程 | `README.md`、[组件目录](plugin/components/README.md) 下的对应文档 |
| 新增/修改启动器 API、版本设置字段、启动流程、微软登录 | `README.md`、[启动器文档引导](launcher/README.md) 下的对应文档（`Versions.md` / `Launcher.md` / `MicrosoftAuth.md`） |
| 新注解 / 注解参数变更 | 在 `doc/plugin/annotation/` 下新增同名 `.md`（或更新已有文档）并登记到 [注解目录](plugin/annotation/README.md) |
| 新扩展点、新 ID 种类 | [命名规则](naming-conventions.md)、[组件目录](plugin/components/README.md) 与 [注解目录](plugin/annotation/README.md) |
| 新教程、完整示例 | [插件教程](plugin/tutorial.md) 或 `doc/` 下新文件，并登记到 [doc/README.md](README.md) 与 [插件文档引导](plugin/README.md) |
| 贡献流程变化 | 本文件 |

- 文档使用 GitHub Flavored Markdown；使用 `> [!NOTE]`、`> [!TIP]`、`> [!IMPORTANT]`、`> [!WARNING]` 放置提醒，不要用普通引用冒充提示。
- 文档之间使用相对链接；新增文档请在 [文档索引](README.md) 中登记。
- 代码块注明语言（`kotlin`、`json`、`bash`、`text` 等），命令在 Windows 与 macOS/Linux 下都给出可用写法。

## 10. 报告问题与提出建议

**Bug 报告**请尽量包含：

- 操作系统与 JDK 版本、启动命令；
- 期望行为与实际行为；
- 可复现步骤（例如放入了哪个插件 jar、`plugins.json` 的内容，**去掉私人路径与敏感信息**）；
- 启动日志中由 Log4j 输出的片段（格式 `@$name [$class.$functionName:$line $logLevel](yyyy-mm-dd HH:MM:SS'MS) $message`，宿主核心的 `$name` 为 `Core`，插件为插件显示名）。

**功能建议**请说明使用场景、现有扩展点为何不满足，以及期望的配置或 API 形态；愿意提交 PR 的话也请注明。

> [!CAUTION]
> 提交日志与配置前请自行检查是否包含本机用户名、绝对路径、密钥或无关的第三方插件信息。
