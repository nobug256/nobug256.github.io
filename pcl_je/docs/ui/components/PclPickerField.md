# PclPickerField 及配套内部辅助（选择器触发器与图标）

源码：[PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)

下拉框 / 日期 / 时间选择器共用的触发器外观，以及同文件内供选择器类控件复用的几个小图标与标签。**本文件中的所有函数均为 `internal`，只在 shared 模块内可见**，不是公开 API；它们由 [PclDropdown](PclDropdown.md)、`PclDatePicker`、`PclTimePicker` 等组件使用。

## 签名

```kotlin
@Composable
internal fun PclPickerField(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    expanded: Boolean = false,
    isPlaceholder: Boolean = false,
    trailing: @Composable () -> Unit,
)

@Composable
internal fun PclSmallIconButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable () -> Unit,
)

@Composable
internal fun PclChevronIcon(
    expanded: Boolean,
    modifier: Modifier = Modifier,
    color: Color = PclControlPalette.textSecondary,
)

@Composable
internal fun PclCalendarIcon(
    modifier: Modifier = Modifier,
    color: Color = PclControlPalette.textSecondary,
)

@Composable
internal fun PclClockIcon(
    modifier: Modifier = Modifier,
    color: Color = PclControlPalette.textSecondary,
)

@Composable
internal fun ControlTypeLabel(text: String)
```

## 参数

### PclPickerField

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `text` | 必填 | 触发器内显示的文本（单行，超出显示省略号） |
| `onClick` | 必填 | 点击触发器且处于启用状态时的回调 |
| `modifier` | `Modifier` | 作用于外层 `Row`；内部依次附加高度、宽度、裁剪、背景、边框、交互与内边距 |
| `enabled` | `true` | 是否启用；`false` 时禁用点击与悬停，文本使用弱化颜色（`PclControlPalette.textMuted`） |
| `expanded` | `false` | 是否处于展开态；为 `true` 时边框使用 `PclControlPalette.accent`、背景使用 `PclControlPalette.surfaceRaised` |
| `isPlaceholder` | `false` | 文本是否为占位提示；为 `true` 时文本使用 `PclControlPalette.textMuted` |
| `trailing` | 必填（无默认值） | 尾部内容，放在右侧 `18.dp` 的 `Box` 中居中显示；通常是 `PclChevronIcon` / `PclCalendarIcon` / `PclClockIcon` |

### PclSmallIconButton

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `onClick` | 必填 | 启用状态下点击的回调 |
| `modifier` | `Modifier` | 作用于外层 `Box`；内部再附加 `size(28.dp)`、圆形裁剪等 |
| `enabled` | `true` | 是否启用；`false` 时禁用点击与悬停，不显示悬停背景 |
| `content` | 必填 | 居中的图标内容，通常是一枚 `Canvas` 图标或文本 |

### PclChevronIcon

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `expanded` | 必填 | 是否展开；为 `true` 时目标旋转角度为 `180f`，否则为 `0f` |
| `modifier` | `Modifier` | 作用于 `Canvas`；内部再附加 `size(16.dp)` 与旋转 |
| `color` | `PclControlPalette.textSecondary` | 图标颜色 |

### PclCalendarIcon

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `modifier` | `Modifier` | 作用于 `Canvas`，内部附加 `size(16.dp)` |
| `color` | `PclControlPalette.textSecondary` | 图标颜色 |

### PclClockIcon

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `modifier` | `Modifier` | 作用于 `Canvas`，内部附加 `size(16.dp)` |
| `color` | `PclControlPalette.textSecondary` | 图标颜色 |

### ControlTypeLabel

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `text` | 必填 | 标签文本 |

## 行为说明

### PclPickerField（触发器）

- 状态：内部 `remember { MutableInteractionSource() }` 与 `collectIsHoveredAsState` 采集悬停，不持有展开状态；`expanded`、`isPlaceholder` 均由调用方传入，属于受控外观。
- 边框色通过 `animateColorAsState(..., tween(140))` 过渡，优先级：`expanded` → `PclControlPalette.accent`；否则 `hovered && enabled` → `PclControlPalette.borderHover`；否则 `PclControlPalette.border`。注意展开态不检查 `enabled`，禁用但 `expanded = true` 时仍为强调色边框。
- 背景色通过 `animateColorAsState(..., tween(140))` 过渡：`expanded` → `PclControlPalette.surfaceRaised`，否则 `PclControlPalette.field`。同样不受 `enabled` 影响。
- 布局与尺寸：`Row` 高度固定 `40.dp` 且 `fillMaxWidth()`，形状为 `internal val PclControlShape`（`RoundedCornerShape(8.dp)`，定义在 [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)），`clip` 后铺背景、再画 `1.dp` 边框；水平内边距 `12.dp`，内容垂直居中。
- 交互：`hoverable(interactionSource, enabled = enabled)`，随后 `clickable(interactionSource = interactionSource, indication = null, enabled = enabled, onClick = ...)`。没有 Material 水波纹/按压态；禁用时 `clickable` 不接收点击、`hoverable` 不产生悬停。
- 文本：`Modifier.weight(1f)` 占据剩余宽度，颜色优先判断 `!enabled` 与 `isPlaceholder`（两者都为 `PclControlPalette.textMuted`），否则 `Color.White`；`fontSize = 14.sp`、`maxLines = 1`、`overflow = TextOverflow.Ellipsis`。
- 尾部：文本后固定 `Spacer(8.dp)`，再放一个 `18.dp` 的 `Box(contentAlignment = Alignment.Center)` 承载 `trailing()`。`trailing` 在布局中始终占位，即使内容为空。
- 注意：`modifier` 位于 `.height(40.dp)` 之前，若调用方 `modifier` 中没有高度相关约束，实际高度为 `40.dp`；宽度始终 `fillMaxWidth()`。

### PclSmallIconButton（小圆形图标按钮）

- 尺寸：内部 `size(28.dp)`，`clip(CircleShape)`，内容居中。
- 背景色通过 `animateColorAsState(..., tween(120))` 过渡：`hovered && enabled` → `Color.White.copy(alpha = 0.08f)`，否则 `Color.Transparent`；禁用时不显示悬停背景，也没有额外的透明度弱化。
- 交互：`hoverable(interactionSource, enabled = enabled)` + `clickable(interactionSource, indication = null, enabled = enabled)`，无水波纹/按压反馈。
- 主要由日期/时间选择器的标题栏或翻页按钮复用。

### PclChevronIcon（V 形展开箭头）

- 旋转角度通过 `animateFloatAsState(..., tween(160), label = "chevronRotation")` 在 `0f`（折叠）与 `180f`（展开）之间过渡，`Canvas` 顺序为 `modifier.size(16.dp).rotate(rotation)`。
- 路径：`moveTo(0.22w, 0.38h) → lineTo(0.5w, 0.64h) → lineTo(0.78w, 0.38h)`，描边 `1.7.dp`、`StrokeCap.Round`、`StrokeJoin.Round`，颜色取 `color`。
- 没有 `expanded` 变化的副作用，仅用于展示。

### PclCalendarIcon（日历图标）

- 固定 `16.dp` 画布，纯静态绘制，颜色取 `color`，描边宽度 `1.6.dp`：
  - 圆角矩形框：左上 `(0.14w, 0.22h)`，右下 `(0.86w, 0.88h)`，圆角 `2.dp`；
  - 顶部横线：`y = 0.42h`，从 `0.14w` 到 `0.86w`；
  - 两个挂环：`x = 0.34w` 与 `x = 0.66w`，从 `0.10h` 到 `0.30h`，圆头；
  - 两个日期圆点：半径 `1.1.dp`，中心 `(0.38w, 0.64h)` 与 `(0.62w, 0.64h)`。

### PclClockIcon（时钟图标）

- 固定 `16.dp` 画布，纯静态绘制，颜色取 `color`，描边宽度 `1.6.dp`：
  - 外圆：半径 `size.minDimension * 0.38f`，圆心为画布中心，`Stroke` 样式；
  - 两根指针：从圆心到 `(center.x, 0.24h)`（分针向上）与到 `(0.72w, 0.56h)`（时针向右偏下），圆头；
  - 圆心实心点：半径 `1.4.dp`。

### ControlTypeLabel

- 简单的 `Text` 标签：`color = PclControlPalette.textMuted`、`fontSize = 11.sp`、`fontWeight = FontWeight.Medium`、`lineHeight = 14.sp`，无其他修饰。
- 主要用于控件展示页（如设置页）标识控件类型。

### 日志

- 所有函数在组合时调用 `logger.trace`（部分函数如 `PclPickerField`、`PclSmallIconButton` 在点击时 `logger.debug`），logger 名为 `Core`（Log4j）。

## 示例：复用的选择器触发器

以下代码位于 shared 模块内（或同一 `internal` 可见范围），可直接使用这些内部函数：

```kotlin
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import org.pcl_je.ui.components.PclChevronIcon
import org.pcl_je.ui.components.PclPickerField
import org.pcl_je.ui.components.PclSmallIconButton
import org.pcl_je.ui.components.PclCalendarIcon
import org.pcl_je.ui.components.ControlTypeLabel

@Composable
internal fun PickerFieldExample() {
    var expanded by remember { mutableStateOf(false) }
    var selected by remember { mutableStateOf<String?>(null) }

    PclPickerField(
        text = selected ?: "请选择日期",
        onClick = { expanded = !expanded },
        modifier = Modifier.fillMaxWidth(),
        expanded = expanded,
        isPlaceholder = selected == null,
        trailing = { PclChevronIcon(expanded = expanded) }
    )

    ControlTypeLabel("日期")

    Box {
        PclSmallIconButton(onClick = { selected = "今天" }) {
            PclCalendarIcon()
        }
    }
}
```

## 相关入口

- [PclDropdown.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDropdown.kt)
- [PclDropdown 文档](PclDropdown.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)（`PclControlPalette`、`PclControlShape`）
- [PclDatePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDatePicker.kt)（复用本文件的触发器与图标）
- [PclTimePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTimePicker.kt)（复用本文件的触发器与图标）
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
