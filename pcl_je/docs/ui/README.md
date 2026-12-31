# UI 组件文档

本目录记录通用 Compose UI 组件（`shared/src/commonMain/kotlin/org/pcl_je/ui/components/`）的用法、参数与行为。插件 API 与宿主 UI 的文档见 [插件组件目录](../plugin/components/README.md)。

## 组件列表

| 组件 | 职责 | 文档 |
| --- | --- | --- |
| `PclControlPalette` / `PclControlTokens` | 控件配色与形状 token：`accent`、`surface`、`field`、`border`、`danger` 等调色板及模块内 `PclControlShape` | [PclControlTokens.md](components/PclControlTokens.md) |
| `Button` | 基于 `RippleBox` 的按钮：固定宽高、文字颜色悬停插值、边框动画与可选 SVG 图标 | [Button.md](components/Button.md) |
| `RippleBox` | 悬停扩散与点击水波纹基础容器：背景/边框动画、可关闭动画与悬停进度回调 | [RippleBox.md](components/RippleBox.md) |
| `RippleListItem` | 双行列表项：可选图标、标题、副标题，基于 `RippleBox` 的选中态与悬停/按压反馈 | [RippleListItem.md](components/RippleListItem.md) |
| `SimpleListItem` | 带左侧选中指示条的简洁列表项：指示条滑入动画与可定制尺寸/形状 | [SimpleListItem.md](components/SimpleListItem.md) |
| `CollapsibleRippleBox` | 基于 `RippleBox` 的可折叠容器：可自定义标题、左右箭头、箭头旋转与内容展开动画 | [CollapsibleRippleBox.md](components/CollapsibleRippleBox.md) |
| `ScrollBox` | 以 `Box` 为基底的垂直滚动容器：自定义滚动条、悬停/按压颜色反馈、自动渐显/渐隐与状态重置 | [ScrollBox.md](components/ScrollBox.md) |
| `PclTextField` | 单行文本输入框：标签、占位符、前后图标、错误/只读/禁用态与聚焦边框动画 | [PclTextField.md](components/PclTextField.md) |
| `PclCheckBox` | 带可选文字的复选框：圆角描边、勾选路径与颜色动画 | [PclCheckBox.md](components/PclCheckBox.md) |
| `PclSwitch` | 带可选文字的开关：滑块/轨道颜色与位置动画、悬停光圈 | [PclSwitch.md](components/PclSwitch.md) |
| `PclRadioButton` / `PclRadioGroup` | 单选按钮与泛型单选组：圆环/圆点动画、纵向或横向布局 | [PclRadioButton.md](components/PclRadioButton.md) |
| `PclSlider` | 受控滑块：步进吸附、悬停滑块放大、可选当前值文本 | [PclSlider.md](components/PclSlider.md) |
| `PclProgressBar` | 确定性/不确定进度条：平滑进度动画、百分比标签与自定义高度 | [PclProgressBar.md](components/PclProgressBar.md) |
| `PclDropdown` | 泛型下拉选择框：锚定 `Popup` 面板、滚动列表、选中对勾与悬停反馈 | [PclDropdown.md](components/PclDropdown.md) |
| `PclPickerField` 及内部辅助 | `internal` 选择器触发器与内部图标/小按钮组件，供日期、时间选择器复用（非公开 API） | [PclPickerField.md](components/PclPickerField.md) |
| `PclDialog` | 内嵌遮罩弹窗：标题、内容、按钮区，遮罩/卡片/倾斜入场动画 | [PclDialog.md](components/PclDialog.md) |
| `PclDatePicker` / `PclDate` | 日历式日期选择器与日期值类：年月翻页、日期网格、范围约束与 `formatted()` | [PclDatePicker.md](components/PclDatePicker.md) |
| `PclTimePicker` / `PclTime` | 时/分双列时间选择器与时间值类：12/24 小时制、分钟步进与 `formatted()` | [PclTimePicker.md](components/PclTimePicker.md) |

## 相关入口

- [文档索引](../README.md)
- [源码目录](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/)
