# PclProgressBar（PCL 风格进度条）

源码：[PclProgressBar.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclProgressBar.kt)

PCL 风格的线性进度条，支持确定进度（`0f..1f`，可带数值动画和右侧百分比标签）与不确定进度（循环滚动的滑块，可带“处理中…”标签）。轨道与填充由 `Canvas` 自绘，颜色来自 `PclControlPalette`。

## 签名

```kotlin
@Composable
fun PclProgressBar(
    progress: Float,
    modifier: Modifier = Modifier,
    height: Dp = 6.dp,
    indeterminate: Boolean = false,
    showLabel: Boolean = false,
)
```

（文件内还包含私有辅助 `ProgressTrack`，见“行为说明”。）

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `progress` | 必填 | 确定模式的进度，超出 `0f..1f` 的值会被夹取；`indeterminate = true` 时不参与任何计算，但仍为必填参数（通常传 `0f`） |
| `modifier` | `Modifier` | `showLabel = false` 时作用于进度条 `Canvas`；`showLabel = true` 时作用于包含进度条与标签的 `Row` |
| `height` | `6.dp` | 进度条（轨道）高度，以 `Modifier.height(height)` 赋给 `Canvas`；带标签时只影响轨道，不影响标签行高 |
| `indeterminate` | `false` | 是否为不确定进度（循环滑动的高亮段） |
| `showLabel` | `false` | 是否在右侧显示标签：确定模式为百分比文本，不确定模式为“处理中…” |

## 行为说明

### 确定进度（`indeterminate = false`）

- `clamped = progress.coerceIn(0f, 1f)`，再通过 `animateFloatAsState(..., tween(durationMillis = 260, easing = FastOutSlowInEasing))` 过渡到 `clamped`；进度变化不会瞬跳。
- `showLabel = true` 时布局为 `Row(verticalAlignment = Alignment.CenterVertically)`：`ProgressTrack(Modifier.weight(1f))` + `Spacer(10.dp)` + `Text`。
- 百分比文本为 `"${(animatedProgress * 100f).roundToInt()}%"`，颜色 `Color.White`、`12.sp`。它基于动画中的 `animatedProgress`，因此进度过渡期间数字会随之递增/递减。
- `showLabel = false` 时直接把调用方的 `modifier` 交给 `ProgressTrack`（不包 `Row`）。

### 不确定进度（`indeterminate = true`）

- 使用 `rememberInfiniteTransition(label = "progressIndeterminate")`，以 `LinearEasing`、`tween(1300)`、`RepeatMode.Restart` 在 `0f` 到 `1f` 之间无限循环，作为滑块从左到右往复的偏移量。
- `showLabel = true` 时布局同样为 `Row`，轨道 `weight(1f)`，右侧 `Spacer(10.dp)` 后显示文本 `处理中…`（颜色 `PclControlPalette.textSecondary`、`12.sp`）。
- 此分支不使用 `progress` 与百分比文本，也不渲染任何 label 的百分比。

### 轨道绘制（`ProgressTrack`）

- 私有 `@Composable ProgressTrack(modifier, height = 6.dp, fraction = 0f, indeterminateOffset: Float? = null)`：`Canvas(modifier.height(height))`，圆角半径为 `size.height / 2f`（完整胶囊形）。
- 始终先画底轨：`Color.White.copy(alpha = 0.10f)`，铺满 `size`。
- 不确定模式（`indeterminateOffset != null`）：高亮段宽度为 `(size.width * 0.35f).coerceAtLeast(size.height)`，左边界 `(size.width - segmentWidth) * indeterminateOffset`，颜色 `PclControlPalette.accent`。偏移从 0 到 1 意味着高亮段从最左扫到最右。
- 确定模式（`indeterminateOffset == null` 且 `fraction > 0f`）：填充宽度为 `(size.width * fraction).coerceAtLeast(size.height).coerceAtMost(size.width)`，颜色 `PclControlPalette.accent`。`fraction <= 0f` 时不绘制填充。
- 填充最小宽度等于 `Canvas` 高度（`size.height`，通常即 `height` 参数），所以进度很小时仍显示一个圆头短条；进度为 0 时则完全不画。
- 轨道圆角半径取 `size.height / 2f`，不依赖 `height` 参数本身。

### 其他

- 此组件没有内置的点击/悬停/键盘交互，也不含 `semantics` 进度语义。
- `indeterminate = true` 时无限动画随组合生命周期运行，组件离开组合即停止（`rememberInfiniteTransition` 的作用域行为）。
- 日志：组合时 `logger.trace`，`ProgressTrack` 组合时同样 `logger.trace`；logger 名为 `Core`（Log4j）。

## 示例：确定进度与不确定进度

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclProgressBar

@Composable
fun DownloadProgressExample() {
    var progress by remember { mutableStateOf(0.35f) }

    Column(modifier = Modifier.fillMaxWidth()) {
        // 确定进度：默认高度 6.dp
        PclProgressBar(
            progress = progress,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(12.dp))

        // 确定进度：8.dp 高，右侧显示百分比
        PclProgressBar(
            progress = progress,
            modifier = Modifier.fillMaxWidth(),
            height = 8.dp,
            showLabel = true
        )
        Spacer(Modifier.height(12.dp))

        // 不确定进度：循环滑块
        PclProgressBar(
            progress = 0f,
            modifier = Modifier.fillMaxWidth(),
            indeterminate = true
        )
        Spacer(Modifier.height(12.dp))

        // 不确定进度 + “处理中…”标签
        PclProgressBar(
            progress = 0f,
            modifier = Modifier.fillMaxWidth(),
            height = 6.dp,
            indeterminate = true,
            showLabel = true
        )
    }
}
```

## 相关入口

- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)（`PclControlPalette.accent` / `textSecondary`）
- [PclSlider 文档](PclSlider.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
