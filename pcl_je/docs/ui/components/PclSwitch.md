# PclSwitch（PCL 风格开关）

源码：[PclSwitch.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclSwitch.kt)

左侧胶囊轨道 + 圆形滑块、右侧可选文字的整行可切换开关。轨道与滑块用 `Canvas` 绘制，滑块位置、轨道颜色随选中状态做 180ms 动画；悬停时在滑块下方显示一圈半透明光圈。没有水波纹，`indication = null`。

## 签名

```kotlin
@Composable
fun PclSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    text: String? = null,
    enabled: Boolean = true,
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `checked` | 必填 | 当前是否选中；完全受控，组件不保存开关状态 |
| `onCheckedChange` | 必填 | 切换回调，参数为 `toggleable` 计算出的新选中值 |
| `modifier` | `Modifier` | 作用于整行 `Row` |
| `text` | `null` | 可选右侧文字；为 `null` 时不渲染文字与 10dp 间距 |
| `enabled` | `true` | 是否启用；禁用时 `toggleable` 与 `hoverable` 均失效，滑块变为半透明白色，文字变为 `textMuted`，选中态轨道改为半透明 `accent` |

## 行为说明

### 状态与交互

- 受控组件：`checked` 由调用方持有，组件没有内部开关状态；`onCheckedChange` 只在 `toggleable` 触发时调用。
- 内部 `remember { MutableInteractionSource() }` 收集悬停状态，经 `Modifier.hoverable(interactionSource, enabled = enabled)` 上报。
- 整行 `Row` 挂载 `Modifier.toggleable(value = checked, interactionSource = interactionSource, indication = null, enabled = enabled, role = Role.Switch, onValueChange = { ... })`：点击轨道或文字都切换；`indication = null` 不绘制水波纹，反馈仅来自轨道/滑块动画与悬停光圈；`Role.Switch` 提供无障碍语义，`toggleable` 自身支持焦点与键盘激活，但组件不绘制焦点指示。
- 禁用时 `toggleable` 与 `hoverable` 都不生效：不触发 `onCheckedChange`，也不显示悬停光圈。

### 绘制与动画

- 绘制区域：`Canvas(Modifier.size(width = 42.dp, height = 24.dp))`，轨道与滑块画在同一画布中。
- 滑块进度：`animateFloatAsState` 在 `checked` 为 `true` 时目标 `1f`、否则 `0f`，`tween(180)`，label `"switchThumb"`。
- 轨道颜色（`animateColorAsState`，`tween(180)`，label `"switchTrack"`）按优先级：
  1. `checked` → 启用时 `PclControlPalette.accent`，禁用时 `PclControlPalette.accent.copy(alpha = 0.4f)`；
  2. `hovered && enabled` → `Color.White.copy(alpha = 0.22f)`；
  3. 其它 → `Color.White.copy(alpha = 0.14f)`。
  选中状态不响应悬停变色；未选中且禁用时轨道与未选中且启用时默认色相同（不会额外变暗）。
- 轨道：`drawRoundRect` 以整个 42×24dp 画布为边界，圆角半径 `size.height / 2f`（12dp，形成胶囊形）。
- 滑块几何：`thumbRadius = 8.dp`；`padding = (size.height - thumbRadius * 2f) / 2f`（24dp 画布下为 4dp）；圆心 `x = padding + thumbRadius + (size.width - padding * 2f - thumbRadius * 2f) * thumbProgress`，`y = size.height / 2f`，即 x 从 12dp 移动到 30dp（行程 18dp）。滑块颜色：启用 `Color.White`，禁用 `Color.White.copy(alpha = 0.6f)`。
- 悬停光圈：仅在 `hovered && enabled` 时绘制，在滑块之前画一个 `Color.White.copy(alpha = 0.12f)` 的圆，半径 `thumbRadius + 3.dp`（11dp），圆心与滑块一致；光圈没有独立的 alpha/尺寸动画，随悬停状态切换立即出现/消失。
- 文字：`text != null` 时在轨道后加 `Spacer(Modifier.width(10.dp))`，再渲染 `Text`：字号 13sp、行高 18sp，启用 `Color.White`、禁用 `PclControlPalette.textMuted`。

### 布局

- `Row` 垂直居中（`Alignment.CenterVertically`），在 `toggleable` 之后带 `padding(vertical = 3.dp)`；没有水平内边距。
- 没有按压态缩放/颜色，没有不确定态，没有自定义尺寸或颜色参数。

### 日志

- 组合时 `logger.trace("PclSwitch composed checked={} text={} enabled={}", ...)`；切换时 `logger.debug("PclSwitch toggled checked={} text={} enabled={}", ...)`；logger 名为 `Core`。

## 示例：自动检查更新开关

```kotlin
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import org.pcl_je.ui.components.PclSwitch

@Composable
fun AutoUpdateSwitch() {
    var autoUpdate by remember { mutableStateOf(true) }
    PclSwitch(
        checked = autoUpdate,
        onCheckedChange = { autoUpdate = it },
        text = "自动检查更新"
    )
}
```

## 相关入口

- [PclCheckBox 文档](PclCheckBox.md)
- [PclTextField 文档](PclTextField.md)
- [PclControlTokens 文档](PclControlTokens.md)
- [PclSwitch.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclSwitch.kt)
- [PclRadioButton.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclRadioButton.kt)
- [SettingsPage.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/pages/SettingsPage.kt)（现有示例用法）
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
