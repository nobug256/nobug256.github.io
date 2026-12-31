# PclSlider（PCL 风格滑块）

源码：[PclSlider.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclSlider.kt)

受控的 PCL 风格滑块：左侧为自绘轨道与圆形滑块，右侧可选显示当前值。支持点击定位、按住拖动、按 `steps` 吸附到离散档位，以及悬停时滑块放大反馈；禁用时整体变淡且不响应指针输入。

## 签名

```kotlin
@Composable
fun PclSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..1f,
    steps: Int = 0,
    enabled: Boolean = true,
    showValue: Boolean = false,
    valueText: (Float) -> String = { v ->
        if (v == v.toInt().toFloat()) v.toInt().toString()
        else ((v * 10f).roundToInt() / 10f).toString()
    },
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `value` | 必填 | 当前值，由调用方持有（组件内部不保存数值状态）；轨道位置按 `valueRange` 归一化后夹取到 `0f..1f` |
| `onValueChange` | 必填 | 值变化回调。按下指针时即回调一次，拖动过程中每次位置变化再次回调 |
| `modifier` | `Modifier` | 作用于外层 `Row`（滑块区与数值文本的整体）；禁用时在此外再叠加 `alpha(0.45f)` |
| `valueRange` | `0f..1f` | 取值范围（`ClosedFloatingPointRange<Float>`）；同时作为槽位与数值换算的起止值 |
| `steps` | `0` | 离散档位数（不含两端）；`0` 表示连续滑动。`steps = 9` 时共 10 个区间、11 个可选档位 |
| `enabled` | `true` | 是否启用；`false` 时不挂载指针输入、不响应悬停，整体透明度降为 0.45 |
| `showValue` | `false` | 是否在右侧显示当前值文本 |
| `valueText` | `{ v -> ... }`（整数显示为整数，否则四舍五入到一位小数） | 右侧数值的格式化方式；入参是调用方传入的 `value` 原值 |

## 行为说明

### 受控状态

- 组件不持有数值状态：轨道位置与滑块外观只由 `value`、`valueRange`、`steps` 推导。调用方必须响应 `onValueChange` 更新 `value`，否则滑块不会移动。
- 当前值变化本身没有过渡动画，只有悬停缩放有动画（见下）。
- `onValueChange` 通过 `rememberUpdatedState` 读取，回调引用变化不会重启手势协程。
- 每次按下/拖动都会调用 `onValueChange`，即使计算出的值与当前 `value` 相同（组件不做去重）。

### 几何与换算

- 外层 `Row` 垂直居中：`Canvas` 使用 `Modifier.weight(1f).height(28.dp)`，右侧（当 `showValue`）依次是 `8.dp` 的 `Spacer` 与 `Text`。
- 轨道左右各留 `9.dp` 的内缩（`inset`），有效轨道宽度 `trackWidth = size.width - 2 * inset`；轨道高 `4.dp`、垂直居中、圆角为高度的一半。
- 归一化：`range = (valueRange.endInclusive - valueRange.start).takeIf { it != 0f } ?: 1f`；`fraction = ((value - start) / range).coerceIn(0f, 1f)`。即 `valueRange` 起止相等时用 `1f` 兜底，避免除零。
- 指针 x 坐标换算与轨道一致：`rawFraction = ((x - inset) / trackWidth).coerceIn(0f, 1f)`，轨道宽度最小按 `1f` 像素处理。
- 当 `steps > 0` 时：`segmentCount = steps + 1`，`index = (rawFraction * segmentCount).roundToInt()`，结果 `start + (end - start) * index / segmentCount`，最后 `coerceIn(start, end)`。因此档位落在 `start` 与 `end` 之间等分的 `segmentCount + 1` 个点上。
- 当 `steps <= 0` 时直接使用 `start + rawFraction * range`，结果同样夹在 `[start, end]`。
- 组件不校验 `valueRange` 的方向（`start > end`）或其他非法输入。

### 绘制与主题

- 轨道底色：`Color.White.copy(alpha = 0.10f)`。
- 已填充轨道（仅 `fraction > 0f` 时）：`PclControlPalette.accent`，禁用时为 `PclControlPalette.accent.copy(alpha = 0.4f)`；填充宽度为 `trackWidth * fraction` 且不小于 `trackHeight`（`4.dp`），以保持圆头。
- 刻度点（仅 `steps > 0` 时绘制，`index in 1..steps`）：`x = inset + trackWidth * index / segmentCount`；位于滑块左侧的刻度用 `Color.White.copy(alpha = 0.1f)`，右侧的用 `Color.White.copy(alpha = 0.28f)`，半径 `1.5.dp`。
- 滑块：中心 `(inset + trackWidth * fraction, centerY)`，半径 `3.dp * thumbScale`；先画一圈阴影（`Color.Black.copy(alpha = 0.22f)`，半径 `+1.dp`，整体下移 `1.dp`），再画 `PclControlPalette.accent` 实心圆，最后画 `2.dp` 的描边圆（启用为 `accent`，禁用为 `accent.copy(alpha = 0.4f)`）。
- 数值文本：`valueText(value)`，`Color.White`、`12.sp`、`lineHeight = 16.sp`。注意文本展示的是传入的 `value` 原值，而不是按 `valueRange` 夹取后的值。

### 交互与动画

- 悬停：`hoverable(interactionSource, enabled = enabled)` + `collectIsHoveredAsState`；`thumbScale` 通过 `animateFloatAsState(..., tween(130))` 在 `1f` 与 `1.12f` 之间过渡，目标值仅当 `hovered && enabled` 时为 `1.12f`。
- 指针（`pointerInput(enabled, valueRange, steps)`）：`enabled = false` 时协程直接返回，不安装任何手势处理。
  - `awaitEachGesture` 内 `awaitFirstDown(requireUnconsumed = false)` 取得按下事件后立刻按 x 更新值并 `consume()`。
  - 随后 `drag(down.id)` 跟踪该指针，每次移动继续更新值并 `consume()`，直到抬起或取消。
  - 按下与拖动事件均被消费，不会穿透给下层可点击元素。
- 不支持键盘方向键、滚轮或无障碍语义（`semantics`）调整；未提供内置的点击区域放大。
- 日志：组合时 `logger.trace`（`value`/`valueRange`/`steps`/`enabled`），值变化时 `logger.debug`（`PclSlider value changed to {}`）；logger 名为 `Core`（Log4j）。

## 示例：音量滑块

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclSlider

@Composable
fun VolumeSliderExample() {
    var volume by remember { mutableStateOf(0.5f) }
    var percent by remember { mutableStateOf(50f) }

    Column(modifier = Modifier.fillMaxWidth()) {
        // 连续滑块：0f..1f，右侧显示默认格式化的数值（0.5）
        PclSlider(
            value = volume,
            onValueChange = { volume = it },
            modifier = Modifier.fillMaxWidth(),
            showValue = true
        )

        // 离散滑块：0f..100f，steps = 9 时档位为 0、10、20 … 100
        PclSlider(
            value = percent,
            onValueChange = { percent = it },
            modifier = Modifier.fillMaxWidth(),
            valueRange = 0f..100f,
            steps = 9,
            showValue = true,
            valueText = { "${it.toInt()}%" }
        )

        // 禁用态
        PclSlider(
            value = 0.3f,
            onValueChange = {},
            modifier = Modifier.fillMaxWidth(),
            enabled = false
        )
    }
}
```

## 相关入口

- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)（`PclControlPalette.accent`）
- [PclProgressBar 文档](PclProgressBar.md)
- [PclDropdown 文档](PclDropdown.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
