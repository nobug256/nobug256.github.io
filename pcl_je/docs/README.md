# PCL Java Edition 文档

> [!WARNING]
>
> 项目处于快速迭代期，不保证代码结构不会出现大变动，接口不出现破坏性更改，文档不一定会一直保持正确，这些问题会尽可能的在 v1.0.0 发布后解决。
> 目前所有界面仅为占位符，未到正式版阶段。

> [!IMPORTANT]
> 本仓库 AI 参与制作，核心部分经过 AI 优化，主体由人类编写。

> [!TIP]
> 第一次写插件？从 [插件教程](plugin/tutorial.md) 开始；需要查某个注解时看 [注解目录](plugin/annotation/README.md)，查接口 / 组件 / 加载器时看 [组件目录](plugin/components/README.md)。
> 要改启动游戏相关逻辑（版本扫描、版本设置、微软登录、Java 选择）？从 [启动器文档引导](launcher/README.md) 开始。

## 文档索引

| 文档 | 内容 | 适合谁 |
| --- | --- | --- |
| [plugin/README.md](plugin/README.md) | 插件文档引导：目录结构、按任务快速检索、模块与包、设计约束 | 所有插件开发者 |
| [plugin/tutorial.md](plugin/tutorial.md) | 插件教程：从零创建一个可运行的外部 jar 插件（模块配置、四类贡献点、子页面与导航、自定义标题栏、打包与排查） | 插件开发者 |
| [plugin/annotation/README.md](plugin/annotation/README.md) | 注解速查与公共规则；每个注解一篇：`PclPlugin` / `PclPage` / `PclSidebar` / `PclTitleBar` / `PclTitleBarButton` | 插件开发者 |
| [plugin/components/README.md](plugin/components/README.md) | 组件速查；接口与作用域、描述符、导航（`PageScope` / `PageSession` / `PageNavigator`）、注册表、生命周期、配置、加载器、`PclApp`、`DefaultTitleBar`、`DetailTitleBar`、按钮基类、内置 ID、异常与 Log4j 日志 | 插件开发者 / 贡献者 |
| [plugin/components/Config.md](plugin/components/Config.md) | 通用 JSON 配置 API：`Config`、`ConfigNode`、`json()` / `toJson()`、类型转换、持久化与日志 | 插件开发者 |
| [ui/README.md](ui/README.md) | UI 组件文档引导：全部通用 Compose 组件列表与职责速查 | 界面开发者 / 贡献者 |
| [ui/components/PclControlTokens.md](ui/components/PclControlTokens.md) | 控件配色与形状 token：`PclControlPalette` 全部颜色、`PclControlShape` 与使用约定 | 界面开发者 / 贡献者 |
| [ui/components/Button.md](ui/components/Button.md) | 带 SVG 图标、文字悬停变色与边框动画的按钮：全部参数、尺寸计算与示例 | 界面开发者 / 贡献者 |
| [ui/components/RippleBox.md](ui/components/RippleBox.md) | 悬停扩散与点击水波纹基础容器：动画开关、边框、悬停进度回调与示例 | 界面开发者 / 贡献者 |
| [ui/components/RippleListItem.md](ui/components/RippleListItem.md) | 双行列表项（图标 + 标题 + 副标题）：选中态、颜色/字号参数与示例 | 界面开发者 / 贡献者 |
| [ui/components/SimpleListItem.md](ui/components/SimpleListItem.md) | 带左侧选中指示条滑入动画的简洁列表项：尺寸、圆角与示例 | 界面开发者 / 贡献者 |
| [ui/components/CollapsibleRippleBox.md](ui/components/CollapsibleRippleBox.md) | 可折叠 `RippleBox`：标题、左右箭头、箭头旋转动画、展开/收起动画与参数表 | 界面开发者 / 贡献者 |
| [ui/components/ScrollBox.md](ui/components/ScrollBox.md) | 自定义滚动条滚动容器：参数表、渐显/渐隐动画、颜色状态、鼠标交互与状态重置 | 界面开发者 / 贡献者 |
| [ui/components/PclTextField.md](ui/components/PclTextField.md) | 单行文本输入框：标签、占位符、前后图标、错误/只读/禁用态与焦点边框动画 | 界面开发者 / 贡献者 |
| [ui/components/PclCheckBox.md](ui/components/PclCheckBox.md) | 带可选文字的复选框：描边、勾选路径与颜色动画、受控状态说明 | 界面开发者 / 贡献者 |
| [ui/components/PclSwitch.md](ui/components/PclSwitch.md) | 带可选文字的开关：滑块/轨道动画、悬停光圈与受控状态说明 | 界面开发者 / 贡献者 |
| [ui/components/PclRadioButton.md](ui/components/PclRadioButton.md) | 单选框与泛型 `PclRadioGroup`：圆环/圆点动画、纵横布局与参数表 | 界面开发者 / 贡献者 |
| [ui/components/PclSlider.md](ui/components/PclSlider.md) | 受控滑块：步进吸附、悬停放大、值文本格式化与自定义范围 | 界面开发者 / 贡献者 |
| [ui/components/PclProgressBar.md](ui/components/PclProgressBar.md) | 进度条：确定/不确定模式、进度动画、百分比标签与高度 | 界面开发者 / 贡献者 |
| [ui/components/PclDropdown.md](ui/components/PclDropdown.md) | 泛型下拉选择框：`Popup` 面板、锚点宽度同步、滚动列表与空状态 | 界面开发者 / 贡献者 |
| [ui/components/PclPickerField.md](ui/components/PclPickerField.md) | `internal` 选择器触发器及配套图标/小按钮组件：非公开 API 与行为说明 | 界面开发者 / 贡献者 |
| [ui/components/PclDialog.md](ui/components/PclDialog.md) | 内嵌遮罩弹窗：可见性控制、遮罩/卡片/倾斜入场动画、按钮区与布局 | 界面开发者 / 贡献者 |
| [ui/components/PclDatePicker.md](ui/components/PclDatePicker.md) | 日历式日期选择器与 `PclDate`：值校验、年月翻页、日期网格与范围约束 | 界面开发者 / 贡献者 |
| [ui/components/PclTimePicker.md](ui/components/PclTimePicker.md) | 时/分双列时间选择器与 `PclTime`：12/24 小时制、分钟步进与值校验 | 界面开发者 / 贡献者 |
| [launcher/README.md](launcher/README.md) | 启动器文档引导：目录结构、按任务快速检索、启动流程、设计约束与已知限制 | 启动器 / 启动页开发者 |
| [launcher/Versions.md](launcher/Versions.md) | 版本扫描与设置：`getVersionList`、可启动判定、PCL 版本配置（`PCL/config.v1.yml` / `PclVersionConfig`）、版本隔离、`VersionSettings`（`settings.json`）、库与资源按版本区分 | 启动器 / 实例管理开发者 |
| [launcher/Launcher.md](launcher/Launcher.md) | 启动入口：`launchMcFromJson`、`launchMc`、Java 运行时选择、版本 JSON 继承合并、参数与变量替换、natives 处理、常见问题 | 启动器 / 启动页开发者 |
| [launcher/MicrosoftAuth.md](launcher/MicrosoftAuth.md) | 微软账号登录：设备码流程、`MicrosoftAccount`、刷新令牌、XSTS 错误码、离线账号 | 启动器 / 账号系统开发者 |
| [naming-conventions.md](naming-conventions.md) | 包、类、文件、注解参数、贡献点 ID、资源与配置的命名约定 | 所有贡献者 |
| [contributing.md](contributing.md) | 开发环境、分支与提交规范、PR 检查清单、架构约束、新增扩展点的流程 | 所有贡献者 |

每个目录都有各自的引导文件：`plugin/README.md`、`plugin/annotation/README.md`、`plugin/components/README.md`、`ui/README.md`、`launcher/README.md`。

## doc 目录结构

```text
doc/
├─ README.md                  # 本文件：文档总引导
├─ contributing.md            # 贡献指南
├─ naming-conventions.md      # 命名规则
├─ launcher/                  # 启动器文档（版本扫描、版本设置、启动入口、微软登录）
│  ├─ README.md               # 启动器文档引导
│  ├─ Versions.md             # getVersionList / PCL 版本配置 / 版本隔离 / VersionSettings
│  ├─ Launcher.md             # launchMc / launchMcFromJson / Java 选择 / 常见问题
│  └─ MicrosoftAuth.md        # 微软设备码登录、刷新令牌、离线账号
├─ ui/                        # 通用 Compose UI 组件文档
│  ├─ README.md               # UI 组件文档引导
│  └─ components/
│     ├─ PclControlTokens.md      # 控件配色与形状 token
│     ├─ Button.md                # 带图标与悬停变色动画的按钮
│     ├─ RippleBox.md             # 悬停扩散与点击水波纹基础容器
│     ├─ RippleListItem.md        # 图标 + 标题 + 副标题的双行列表项
│     ├─ SimpleListItem.md        # 带左侧选中指示条动画的简洁列表项
│     ├─ CollapsibleRippleBox.md  # 可折叠 RippleBox 的参数、行为与示例
│     ├─ ScrollBox.md             # 自定义滚动条滚动容器的参数、动画、交互与示例
│     ├─ PclTextField.md          # 单行文本输入框与输入状态样式
│     ├─ PclCheckBox.md           # 受控复选框
│     ├─ PclSwitch.md             # 受控开关
│     ├─ PclRadioButton.md        # 单选框与 PclRadioGroup
│     ├─ PclSlider.md             # 受控滑块
│     ├─ PclProgressBar.md        # 确定/不确定进度条
│     ├─ PclDropdown.md           # 泛型下拉选择框
│     ├─ PclPickerField.md        # internal 选择器触发器与配套内部组件
│     ├─ PclDialog.md             # 内嵌遮罩弹窗
│     ├─ PclDatePicker.md         # 日期值类与日历式日期选择器
│     └─ PclTimePicker.md         # 时间值类与时/分双列时间选择器
└─ plugin/
   ├─ README.md               # 插件文档引导
   ├─ tutorial.md             # 插件教程
   ├─ annotation/             # 注解（每个注解一篇）
   │  ├─ README.md
   │  ├─ PclPlugin.md
   │  ├─ PclPage.md
   │  ├─ PclSidebar.md
   │  ├─ PclTitleBar.md
   │  └─ PclTitleBarButton.md
   └─ components/             # 组件、接口、注册表、加载器、宿主 UI
      ├─ README.md
      ├─ Config.md
      ├─ Contributions.md
      ├─ Descriptors.md
      ├─ Navigation.md
      ├─ PclRegistries.md
      ├─ PluginManager.md
      ├─ PluginConfigLoader.md
      ├─ PluginLoader.md
      ├─ PclApp.md
      ├─ DefaultTitleBar.md
      ├─ DetailTitleBar.md
      ├─ IconTitleBarButtonContribution.md
      ├─ BuiltinContributions.md
      └─ Log4jAndErrors.md
```

## 推荐阅读顺序

1. 先读仓库根目录的 [README](../README.md)，了解项目现状、运行方式与插件系统概览。
2. 想写插件：按 [插件教程](plugin/tutorial.md) 从零做一遍，再按需要查 [注解目录](plugin/annotation/README.md) 与 [组件目录](plugin/components/README.md)。
3. 想改宿主或内置界面：读 [贡献指南](contributing.md) 与 [命名规则](naming-conventions.md)，再对照下方源码入口。
4. 想改启动游戏逻辑（版本扫描、版本设置、微软登录、Java 选择）：从 [启动器文档引导](launcher/README.md) 开始，按 [Launcher.md](launcher/Launcher.md) → [Versions.md](launcher/Versions.md) → [MicrosoftAuth.md](launcher/MicrosoftAuth.md) 的顺序读。

## 源码入口

- 插件核心（纯 Kotlin，与 UI 解耦）：`shared/src/commonMain/kotlin/org/pcl_je/plugin/`
- UI 宿主（只读注册表）：`shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/host/`
- 内置贡献点（页面、侧边栏、标题栏、窗口按钮）：`shared/src/commonMain/kotlin/org/pcl_je/ui/plugin/builtin/`
- 启动器（版本扫描、版本设置、启动入口、微软登录、Java 选择）：`shared/src/commonMain/kotlin/org/pcl_je/launcherMc/Launcher.kt`
- JVM 加载器与配置读取：`shared/src/jvmMain/kotlin/org/pcl_je/plugin/loader/`
- 应用入口：`shared/src/jvmMain/kotlin/org/pcl_je/Main.kt`
- 测试与 fixture：`shared/src/jvmTest/kotlin/`

## 文档约定

- 面向使用者的说明写进根目录 `README.md` 与 `doc/plugin/tutorial.md`；面向开发者的精确签名按条目拆到 `doc/plugin/annotation/`、`doc/plugin/components/` 与 `doc/launcher/`。
- 新增注解时在 `doc/plugin/annotation/` 下新增同名 `.md` 并登记到该目录的 `README.md`；新增组件 / 接口文档时在 `doc/plugin/components/` 下新增文件并登记到该目录的 `README.md`；通用 UI 组件（`ui/components/`）改动时更新 `doc/ui/components/` 下对应文档并登记到 `doc/ui/README.md`；启动器 API 改动时更新 `doc/launcher/` 下对应文档并登记到该目录的 `README.md`。
- 文档使用 GitHub Flavored Markdown，并可使用 `[!NOTE]`、`[!TIP]`、`[!IMPORTANT]`、`[!WARNING]`、`[!CAUTION]` 提醒块。
- 代码示例与当前源码保持同步：修改注解、接口或配置字段时，请同步更新本目录下的文档。
