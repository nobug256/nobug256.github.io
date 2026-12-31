# PclDatePicker（日期选择器）

源码：[PclDatePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDatePicker.kt)

PCL 风格的日期选择器：触发器复用 `PclPickerField`，点击后在当前窗口内以 `Popup` 展开日历面板，支持上一月/下一月、上一年/下一年切换与按天选择，选择某天后通过 `onValueChange` 回调新日期并自动收起面板。

## 签名

```kotlin
data class PclDate(
    val year: Int,
    val month: Int,
    val day: Int,
) {
    init { /* 校验 month、day */ }

    fun formatted(): String
}

@Composable
fun PclDatePicker(
    value: PclDate,
    onValueChange: (PclDate) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    minYear: Int = 1900,
    maxYear: Int = 2100,
)
```

## 参数

### PclDate

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `year` | 必填 | 年份，不校验范围 |
| `month` | 必填 | 月份，取值 `1..12`；不满足时 `init` 抛出 `IllegalArgumentException("month must be in 1..12")` |
| `day` | 必填 | 日，取值 `1..daysInMonth(year, month)`；不满足时抛出 `IllegalArgumentException("day is out of range for <year>-<month>")` |

`formatted()` 没有参数，返回 `"yyyy-MM-dd"` 形式的字符串：年份 `padStart(4, '0')`，月份和日 `padStart(2, '0')`，以 `-` 连接。

### PclDatePicker

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `value` | 必填 | 当前日期（受控）；同时作为触发器文本与日历中的选中日 |
| `onValueChange` | 必填 | 用户点击某个日期后回调新选中的 `PclDate` |
| `modifier` | `Modifier` | 作用于最外层 `Box`（触发器与面板锚点） |
| `enabled` | `true` | 是否可交互；`false` 时触发器禁用且无法展开 |
| `minYear` | `1900` | 日历导航允许的最小年份（仅限制面板内导航，不校验 `value`） |
| `maxYear` | `2100` | 日历导航允许的最大年份（仅限制面板内导航，不校验 `value`） |

## 行为说明

### 状态管理

- 内部状态：`expanded`（面板是否展开）、`displayYear` / `displayMonth`（面板当前显示的年月）、`anchorHeight`（触发器高度）。三者均为 `remember { mutableStateOf(...) }`，不随 `value` 自动重置。
- 只有从折叠状态点击触发器展开时，才会把 `displayYear` / `displayMonth` 同步为 `value.year` / `value.month`；面板展开期间外部修改 `value` 不会切换面板年月，只影响日期格子的选中高亮（选中的判断条件是 `value.year == displayYear && value.month == displayMonth && value.day == day`）。
- 面板内翻月/翻年仅修改 `displayYear` / `displayMonth`，不会调用 `onValueChange`；只有点击具体日期才回调 `onValueChange(PclDate(displayYear, displayMonth, day))`，随后把 `expanded` 置为 `false`。
- 组件不受控于 `value` 的年月，需要外部同步时必须自行更新 `value`。

### 展开与收起

- 点击触发器（`enabled = true`）：`expanded` 取反；`enabled = false` 时触发器 `clickable` 被禁用，回调内也有 `enabled` 判断，不会展开。
- 展开时 `Popup` 以 `Alignment.TopStart` 对齐外层 `Box`，纵向偏移为 `anchorHeight + 4.dp`；`PopupProperties(focusable = true, dismissOnClickOutside = true, dismissOnBackPress = true)`，点击面板外或触发返回时由 `onDismissRequest` 将 `expanded` 置为 `false`。
- `enabled` 变为 `false` 不会自动关闭已展开的面板（`expanded` 与 `enabled` 无关），需要调用方自行处理。
- 触发器由 `PclPickerField` 绘制：高度 `40.dp`、`fillMaxWidth()`、圆角 `PclControlShape`（`8.dp`）；边框颜色 `expanded -> accent`、`hovered && enabled -> borderHover`、否则 `border`（`tween(140)`）；背景 `expanded -> surfaceRaised`、否则 `field`（`tween(140)`）；文本 `14.sp`、单行省略，`enabled = false` 时为 `textMuted`，否则白色。尾部是 `18.dp` 容器里的 `PclCalendarIcon`（`16.dp`、`textSecondary`）。

### 日历面板

- 面板宽 `280.dp`，`RoundedCornerShape(12.dp)`，背景 `PclControlPalette.surfaceRaised`，边框 `1.dp` 的 `PclControlPalette.border`，内边距 `10.dp`。
- 顶部一行依次为：`«`（减一年，`enabled = displayYear > minYear`，写入 `(displayYear - 1).coerceAtLeast(minYear)`）、`‹`（减一月，`enabled = displayYear > minYear || displayMonth > 1`，`shiftMonth(-1)`）、居中标题 `"${displayYear}年${displayMonth}月"`（`Color.White`、`14.sp`、`FontWeight.SemiBold`、`TextAlign.Center`、`weight(1f)`）、`›`（加一月，`enabled = displayYear < maxYear || displayMonth < 12`，`shiftMonth(1)`）、`»`（加一年，`enabled = displayYear < maxYear`，写入 `(displayYear + 1).coerceAtMost(maxYear)`）。
- `shiftMonth(delta)`：以 `displayYear * 12 + (displayMonth - 1) + delta` 换算目标年月，仅当目标年份落在 `minYear..maxYear` 内才更新显示年月，否则忽略。
- 导航按钮内部使用 `PclSmallIconButton`（`28.dp` 圆形，悬停时白色 `0.08f` 背景，`tween(120)`），图标为 `14.dp` 画布上的 `1.5.dp` 圆头折线；`double = true` 时画两个箭头，否则一个；禁用时线条颜色为 `Color.White.copy(alpha = 0.18f)`，否则为 `textSecondary`。
- 星期表头固定为周一起始的 `一 二 三 四 五 六 日`，每个 `weight(1f)`、`textMuted`、`11.sp`、居中。
- 日期区固定 6 行 × 7 列：`day = row * 7 + column - firstWeekdayOffset + 1`，落在 `1..daysInMonth` 内渲染日期格，否则用 `Spacer(weight(1f).height(34.dp))` 占位。因此每个月都占满 6 行高度。
- 日期格 `CalendarDayCell`：`weight(1f)`、高 `34.dp`、内边距 `2.dp`、`CircleShape` 裁剪；背景色用 `animateColorAsState(tween(100))` 在 `selected -> accent`、`hovered -> Color.White.copy(alpha = 0.08f)`、否则 `Color.Transparent` 间过渡（`selected` 优先于 `hovered`）；文本 `12.sp`，选中时白色 + `FontWeight.SemiBold`，否则 `textSecondary` + `FontWeight.Normal`；通过 `hoverable` + `clickable(indication = null)` 交互。
- 点击日期格：构造 `PclDate(displayYear, displayMonth, day)`（该日一定合法），调用 `onValueChange`，然后关闭面板。

### 内部辅助函数

以下函数为 `internal`，不属于公开 API，但在行为上决定日历网格：

- `isLeapYear(year: Int): Boolean`：能被 4 整除且不能被 100 整除，或能被 400 整除。
- `daysInMonth(year: Int, month: Int): Int`：`1,3,5,7,8,10,12 -> 31`；`4,6,9,11 -> 30`；`2 -> 闰年 29，否则 28`；其他值返回 `30`。
- `firstWeekdayOffset(year: Int, month: Int): Int`：返回当月 1 号在"周一为一周起点"下的偏移量（`0..6`），使用公历公式换算。

### 注意事项

- 组件仅约束面板导航的年份范围；`value` 本身（或通过 API 构造的 `PclDate`）可以超出 `minYear..maxYear`，此时面板显示其真实年月，但年份按钮的启用状态按范围判断。
- 没有键盘方向键选日、"今天"按钮或年份列表快速跳转；年份每次只能 ±1。
- 日期选择后立即收起面板；无法选择"不改变值"。
- 无只读显示模式，`enabled = false` 仍会显示 `value.formatted()` 文本，只是样式弱化且不可点击。

## 示例

```kotlin
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclDate
import org.pcl_je.ui.components.PclDatePicker

@Composable
fun DatePickerDemo() {
    var date by remember { mutableStateOf(PclDate(2026, 1, 5)) }
    PclDatePicker(
        value = date,
        onValueChange = { date = it },
        modifier = Modifier.width(220.dp),
        minYear = 2000,
        maxYear = 2030
    )
}
```

## 相关入口

- [PclDatePicker.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDatePicker.kt)
- [PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)（触发器、小图标按钮、日历图标；均为 `internal`）
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [PclTimePicker 文档](PclTimePicker.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
