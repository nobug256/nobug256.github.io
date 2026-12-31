# PclTimePicker（时间选择器）

源码：[PclTimePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTimePicker.kt)

PCL 风格的时间选择器：触发器复用 `PclPickerField`，点击后在当前窗口内以 `Popup` 展开"时 / 分"两列滚动列表（`LazyColumn`），点击某一项立即通过 `onValueChange` 回调新的 `PclTime`；选择后不会自动关闭面板，方便连续选择时和分。

## 签名

```kotlin
data class PclTime(
    val hour: Int,
    val minute: Int,
) {
    init { /* 校验 hour、minute */ }

    fun formatted(use24Hour: Boolean = true): String
}

@Composable
fun PclTimePicker(
    value: PclTime,
    onValueChange: (PclTime) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    use24Hour: Boolean = true,
    minuteStep: Int = 1,
)
```

## 参数

### PclTime

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `hour` | 必填 | 小时，取值 `0..23`；不满足时 `init` 抛出 `IllegalArgumentException("hour must be in 0..23")` |
| `minute` | 必填 | 分钟，取值 `0..59`；不满足时 `init` 抛出 `IllegalArgumentException("minute must be in 0..59")` |

`formatted(use24Hour: Boolean = true)`：

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `use24Hour` | `true` | `true` 返回 `"HH:mm"`（两位补零）；`false` 返回 `"上午 HH:mm"` 或 `"下午 HH:mm"`，其中 `hour < 12` 为上午，`hour % 12 == 0` 显示 `12`，否则显示 `hour % 12`（即 00 点显示"上午 12:00"，12 点显示"下午 12:00"） |

### PclTimePicker

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `value` | 必填 | 当前时间（受控）；触发器文本与两列中的选中项都以它为准 |
| `onValueChange` | 必填 | 点击小时或分钟后回调新时间；未修改的另一项沿用当前 `value` 的值 |
| `modifier` | `Modifier` | 作用于最外层 `Box`（触发器与面板锚点） |
| `enabled` | `true` | 是否可交互；`false` 时触发器禁用且无法展开 |
| `use24Hour` | `true` | 仅影响触发器显示格式与日志，不影响面板的小时列表（面板始终列出 `0..23`） |
| `minuteStep` | `1` | 分钟列表步长，例如 `5` 表示 `00、05、10……`；使用时先 `coerceIn(1, 59)`，非正数或大于 59 的值会被夹紧 |

## 行为说明

### 状态管理

- 内部状态：`expanded`（面板是否展开）与 `anchorHeight`（触发器高度），均为 `remember { mutableStateOf(...) }`；组件不持有选中时间，完全由 `value` 决定。
- `safeStep = minuteStep.coerceIn(1, 59)`；`minutes = remember(safeStep) { (0..59 step safeStep).toList() }`；`hours = remember { (0..23).toList() }`。
- 点击小时：`onValueChange(PclTime(hour = hour, minute = value.minute))`；点击分钟：`onValueChange(PclTime(hour = value.hour, minute = minute))`。调用方需把新值写回 `value`，选中高亮才会移动。
- `value.minute` 不在生成的 `minutes` 列表中时（例如步长为 5 而当前分钟为 3），分钟列没有选中项，列表初始滚动位置按索引 0 处理。

### 展开与收起

- 点击触发器（`enabled = true`）切换 `expanded`；`enabled = false` 时触发器禁用，回调内也会忽略点击。
- 展开时 `Popup` 以 `Alignment.TopStart` 对齐外层 `Box`，纵向偏移为 `anchorHeight + 4.dp`；`PopupProperties(focusable = true, dismissOnClickOutside = true, dismissOnBackPress = true)`，点击面板外或触发返回时由 `onDismissRequest` 将 `expanded` 置为 `false`。
- 点击小时/分钟项后 `expanded` 保持为 `true`，面板不关闭；需要关闭请点击面板外或再次点击触发器。
- `enabled` 变为 `false` 不会自动关闭已展开的面板。

### 面板结构

- 面板为 `Row`：`RoundedCornerShape(12.dp)` 裁剪，背景 `PclControlPalette.surfaceRaised`，边框 `1.dp` 的 `PclControlPalette.border`，内边距 `6.dp`；两列之间为 `4.dp` 的 `Spacer`。
- 每列 `TimeColumn` 宽 `72.dp`：标题（`"时"` / `"分"`）为 `11.sp`、`FontWeight.Medium`、`textMuted`、居中，上下内边距 `5.dp`；下面是高 `176.dp` 的 `LazyColumn`。
- 列表初始滚动位置：`initialIndex = ((values.indexOf(selected) >= 0 ? 该索引 : 0) - 2).coerceAtLeast(0)`，即把选中项尽量放在可视区第三行。该值只用于首次创建 `rememberLazyListState`，之后再变化不会自动滚动。
- 列表项：`fillMaxWidth()`、高 `32.dp`、`RoundedCornerShape(6.dp)` 裁剪；背景色 `animateColorAsState(tween(100))`：选中 `accent.copy(alpha = 0.24f)`、悬停 `Color.White.copy(alpha = 0.06f)`、否则透明（选中优先于悬停）；文字为两位补零的 `item.toString().padStart(2, '0')`、`13.sp`，选中时白色 + `FontWeight.SemiBold`，否则 `textSecondary` + `FontWeight.Normal`；交互为 `hoverable` + `clickable(indication = null)`。

### 触发器

- 触发器由 `PclPickerField` 绘制：高 `40.dp`、`fillMaxWidth()`、圆角 `PclControlShape`（`8.dp`）；边框 `expanded -> accent`、`hovered && enabled -> borderHover`、否则 `border`（`tween(140)`）；背景 `expanded -> surfaceRaised`、否则 `field`（`tween(140)`）；文本 `value.formatted(use24Hour)`、`14.sp`、单行省略，禁用或占位时为 `textMuted`；尾部是 `18.dp` 容器中的 `PclClockIcon`（`16.dp`、`textSecondary`）。

### 注意事项

- 面板只有"时 / 分"两列，不包含秒；小时的 `0..23` 列表不随 `use24Hour` 改变。
- 无法在面板内输入文本或键盘快速定位。
- 组件不限制 `minuteStep` 与已有 `value` 的一致性；步长变化后原来不在列表中的分钟值仍可显示在触发器上，直到用户重新选择分钟。
- 与 `PclDatePicker` 一样，`Popup` 以触发器所在 `Box` 为锚点向下弹出，若下方空间不足由系统决定显示位置。

## 示例

```kotlin
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclTime
import org.pcl_je.ui.components.PclTimePicker

@Composable
fun TimePickerDemo() {
    var time by remember { mutableStateOf(PclTime(9, 30)) }
    PclTimePicker(
        value = time,
        onValueChange = { time = it },
        modifier = Modifier.width(200.dp),
        use24Hour = false,
        minuteStep = 5
    )
}
```

## 相关入口

- [PclTimePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTimePicker.kt)
- [PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)（触发器、时钟图标；均为 `internal`）
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [PclDatePicker 文档](PclDatePicker.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
