# PclDropdown（PCL 风格下拉选择框）

源码：[PclDropdown.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDropdown.kt)

泛型下拉选择框。触发器复用 [PclPickerField](PclPickerField.md)（带右侧箭头），展开的选项面板通过 Compose `Popup` 绘制在当前窗口内（不创建新的系统窗口），最大高度 `240.dp` 并支持垂直滚动。选项支持选中高亮、悬停高亮与选中勾选标记。

## 签名

```kotlin
@Composable
fun <T> PclDropdown(
    selected: T?,
    options: List<T>,
    onSelectedChange: (T) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "请选择",
    enabled: Boolean = true,
    optionLabel: (T) -> String = { it.toString() },
)
```

（文件内另有私有 `@Composable PclDropdownItem`，见“行为说明”。）

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `selected` | 必填 | 当前选中项；为 `null` 时触发器显示 `placeholder` 并按占位样式着色 |
| `options` | 必填 | 可选项列表；列表为空时面板内显示“暂无可选项” |
| `onSelectedChange` | 必填 | 选中项变化回调；点击某个选项时以该选项调用，随后自动收起面板 |
| `modifier` | `Modifier` | 作用于外层 `Box`（包住触发器）；该 `Box` 同时用于测量展开面板的宽度与触发器高度 |
| `placeholder` | `"请选择"` | `selected == null` 时显示的文字 |
| `enabled` | `true` | 是否启用；禁用时不可点击展开，触发器按禁用样式显示 |
| `optionLabel` | `{ it.toString() }` | 选项显示文本转换函数，同时用于触发器显示选中项和面板内每个选项 |

## 行为说明

### 状态与受控方式

- 展开状态 `expanded` 是组件内部 `remember { mutableStateOf(false) }` 的局部状态，未提供外部受控参数或回调；`selected` 本身由调用方持有，属于受控属性。
- 内部还记录锚点尺寸：外层 `Box` 通过 `onSizeChanged` 写入 `anchorWidth`（`Dp`，由像素按 `LocalDensity` 换算）与 `anchorHeight`（像素 `Int`）。
- 触发器 `PclPickerField` 的 `onClick`：`enabled` 为 `true` 时执行 `expanded = !expanded`；否则仅记录日志、不切换（`PclPickerField` 自身在禁用时也已禁用点击）。
- 触发器参数：`text = selected?.let(optionLabel) ?: placeholder`，`isPlaceholder = selected == null`，`expanded = expanded`，`trailing = { PclChevronIcon(expanded = expanded) }`，并固定 `modifier = Modifier.fillMaxWidth()`。
- 选中项比较使用 `option == selected`（`equals`）。当前选中项的回调不会被额外拦截：再次点击已选中项同样会调用 `onSelectedChange` 并关闭面板。

### 弹出面板（Popup）

- 仅当 `expanded = true` 时组合 `Popup`，位置参数为 `alignment = Alignment.TopStart`、`offset = IntOffset(0, anchorHeight + 4.dp 转成的像素)`，即紧贴触发器下方 `4.dp` 处。
- `onDismissRequest` 中把 `expanded` 置为 `false`；`PopupProperties(focusable = true, dismissOnClickOutside = true, dismissOnBackPress = true)`，即点击外部或系统返回键会收起面板。
- 面板 `Column` 的修饰符链：`width(anchorWidth)` → `heightIn(max = 240.dp)` → `clip(RoundedCornerShape(10.dp))` → `background(PclControlPalette.surfaceRaised)` → `border(1.dp, PclControlPalette.border, RoundedCornerShape(10.dp))` → `padding(4.dp)` → `verticalScroll(rememberScrollState())`。
- 面板使用普通 `verticalScroll`，没有自定义滚动条（如果外层需要可见滚动条，可参考 [ScrollBox](ScrollBox.md)，但此组件内置面板不带）。
- 选项通过 `options.forEach` 全部组合（不是 `LazyColumn`），选项很多时会一次性组合所有项。
- 滚动状态在面板内部 `rememberScrollState()` 创建；面板收起后 Popup 内容离开组合，再次展开时滚动位置会重置。
- 当 `options.isEmpty()` 时，面板内显示单个文本：`"暂无可选项"`，颜色 `PclControlPalette.textMuted`、`13.sp`、`padding(horizontal = 10.dp, vertical = 8.dp)`。
- 没有内置的键盘方向键/输入检索导航，也没有把焦点移到选项上的逻辑；`dismissOnBackPress` 依赖宿主提供返回事件（桌面端通常不触发）。
- 如果面板已展开时把 `enabled` 改为 `false`，`expanded` 不会被自动重置（组件没有对应的 `LaunchedEffect`）。

### 选项项（私有 `PclDropdownItem`）

私有签名：`@Composable private fun PclDropdownItem(label: String, selected: Boolean, onClick: () -> Unit)`。

- 尺寸与形状：`fillMaxWidth().height(34.dp)`、`clip(RoundedCornerShape(6.dp))`、水平内边距 `10.dp`，内容垂直居中。
- 背景色通过 `animateColorAsState(..., tween(100))` 过渡，优先级为：`selected` → `PclControlPalette.accent.copy(alpha = 0.20f)`；否则 `hovered` → `Color.White.copy(alpha = 0.08f)`；否则 `Color.Transparent`。即被选中项在悬停时仍显示选中背景。
- 悬停通过 `hoverable(interactionSource)` 与 `collectIsHoveredAsState` 采集；点击使用 `clickable(interactionSource = interactionSource, indication = null)`，无 Material 水波纹反馈。
- 文本：`maxLines = 1`、`overflow = TextOverflow.Ellipsis`、`fontSize = 13.sp`；选中时 `Color.White` + `FontWeight.Medium`，否则 `PclControlPalette.textSecondary` + `FontWeight.Normal`。
- 选中项在文本右侧额外绘制一个 `14.dp` 的 `Canvas` 对勾：折线路径 `(0.14w, 0.52h) → (0.40w, 0.76h) → (0.88w, 0.24h)`，`PclControlPalette.accent` 描边，`1.8.dp`、`StrokeCap.Round`、`StrokeJoin.Round`。
- 点击项后的流程：记录日志 → `onSelectedChange(option)` → `expanded = false`（收起面板）。

### 日志

- 使用 Log4j logger `Core`：组合时在 `logger.isTraceEnabled()` 条件下 `trace`；展开切换、禁用时点击、面板 dismiss、选中选项均有 `logger.debug`；`PclDropdownItem` 组合/点击为 `trace`。

## 示例：版本类型选择

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import org.pcl_je.ui.components.PclDropdown

@Composable
fun VersionTypeDropdownExample() {
    var selected by remember { mutableStateOf<String?>(null) }
    val options = listOf("原版", "快照版", "离线版")

    Column(modifier = Modifier.fillMaxWidth()) {
        PclDropdown(
            selected = selected,
            options = options,
            onSelectedChange = { selected = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = "请选择版本类型"
        )
        Text(text = "当前选择：${selected ?: "无"}")
    }
}
```

自定义数据类与 `optionLabel`：

```kotlin
data class ReleaseType(val id: String, val title: String)

@Composable
fun ReleaseTypeDropdown(
    selected: ReleaseType?,
    onSelectedChange: (ReleaseType) -> Unit
) {
    PclDropdown(
        selected = selected,
        options = listOf(ReleaseType("release", "正式版"), ReleaseType("snapshot", "快照版")),
        onSelectedChange = onSelectedChange,
        modifier = Modifier.fillMaxWidth(),
        optionLabel = { it.title }
    )
}
```

## 相关入口

- [PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)（触发器与 `PclChevronIcon`）
- [PclPickerField 文档](PclPickerField.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)（`PclControlPalette`）
- [ScrollBox 文档](ScrollBox.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
