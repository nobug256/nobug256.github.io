# PclCheckBox（PCL 风格复选框）

源码：[PclCheckBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclCheckBox.kt)

左侧方框 + 可选右侧文字的整行可切换复选框。方框与勾选标记使用 `Canvas` 绘制，选中/悬停状态通过颜色与透明度动画过渡；没有水波纹，`indication = null`。

## 签名

```kotlin
@Composable
fun PclCheckBox(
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
| `checked` | 必填 | 当前是否选中；完全受控，组件不保存勾选状态 |
| `onCheckedChange` | 必填 | 切换回调，参数为 `toggleable` 计算出的新选中值 |
| `modifier` | `Modifier` | 作用于整行 `Row` |
| `text` | `null` | 可选右侧文字；为 `null` 时不渲染文字与 8dp 间距 |
| `enabled` | `true` | 是否启用；禁用时 `toggleable` 与 `hoverable` 均失效，文字变为 `textMuted`，选中态边框改为半透明 `accent` |

## 行为说明

### 状态与交互

- 受控组件：`checked` 由调用方持有，组件没有内部勾选 `remember`；`onCheckedChange` 只在 `toggleable` 触发时调用，组件不做取反。
- 内部 `remember { MutableInteractionSource() }` 用于收集悬停状态，经 `Modifier.hoverable(interactionSource, enabled = enabled)` 上报。
- 整行 `Row` 挂载 `Modifier.toggleable(value = checked, interactionSource = interactionSource, indication = null, enabled = enabled, role = Role.Checkbox, onValueChange = { ... })`：点击方框或文字都能切换；`indication = null` 不绘制水波纹，反馈仅来自颜色与勾选动画；`Role.Checkbox` 提供无障碍语义，`toggleable` 自身支持焦点与键盘激活，但组件不绘制焦点指示。
- 禁用时 `toggleable` 与 `hoverable` 都不生效：不触发 `onCheckedChange`，也不进入悬停态。

### 绘制与颜色

- 方框：`Canvas(Modifier.size(18.dp))` 内用 `drawRoundRect` 描边，线宽 `1.5.dp`、圆角 `CornerRadius(5.dp)`；矩形左上内缩 `strokeWidth / 2f`、宽高各减一个线宽（`size - strokeWidth`），保证描边完整落在 18dp 画布内。
- 边框颜色（`animateColorAsState`，`tween(150)`，label `"checkBoxBorder"`）按优先级：
  1. `checked` → 启用时 `PclControlPalette.accent`，禁用时 `PclControlPalette.accent.copy(alpha = 0.4f)`；
  2. `hovered && enabled` → `PclControlPalette.borderHover`；
  3. 其它 → `PclControlPalette.border`。
  选中状态不响应悬停变色；未选中且禁用时保持默认 `border`，不会额外变暗。
- 勾选标记：`animateFloatAsState` 在 `checked` 为 `true` 时目标 `1f`、否则 `0f`，`tween(140)`，label `"checkBoxMark"`；仅当 `checkAlpha > 0.01f` 才绘制。路径相对画布尺寸取点 `(0.24w, 0.51h) → (0.43w, 0.70h) → (0.76w, 0.32h)`，`Stroke(width = 2.dp, cap = StrokeCap.Round, join = StrokeJoin.Round)`，颜色 `PclControlPalette.accent.copy(alpha = checkAlpha)`。勾选标记颜色不随 `enabled` 变暗，只受勾选动画 alpha 控制。
- 文字：`text != null` 时在方框后加 `Spacer(Modifier.width(8.dp))`，再渲染 `Text`：字号 13sp、行高 18sp，启用 `Color.White`、禁用 `PclControlPalette.textMuted`。

### 布局

- `Row` 垂直居中（`Alignment.CenterVertically`），在 `toggleable` 之后带 `padding(vertical = 3.dp)`；没有水平内边距。
- 没有不确定/三态，没有自定义颜色或尺寸参数；禁用不影响方框尺寸与文字排版。

### 日志

- 组合时 `logger.trace("PclCheckBox composed checked={} enabled={} text={}", ...)`；切换时 `logger.debug("PclCheckBox toggled checked={} text={} enabled={}", ...)`；logger 名为 `Core`。

## 示例：自定义控件样式开关

```kotlin
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import org.pcl_je.ui.components.PclCheckBox

@Composable
fun CustomControlOption() {
    var enabled by remember { mutableStateOf(false) }
    PclCheckBox(
        checked = enabled,
        onCheckedChange = { enabled = it },
        text = "启用自定义控件样式"
    )
}
```

## 相关入口

- [PclSwitch 文档](PclSwitch.md)
- [PclTextField 文档](PclTextField.md)
- [PclControlTokens 文档](PclControlTokens.md)
- [PclCheckBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclCheckBox.kt)
- [PclRadioButton.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclRadioButton.kt)
- [SettingsPage.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/pages/SettingsPage.kt)（现有示例用法）
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
