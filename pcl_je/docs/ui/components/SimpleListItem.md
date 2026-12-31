# SimpleListItem（带左侧选中指示条的简洁列表项）

源码：[SimpleListItem.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/SimpleListItem.kt)

紧凑的单行列表项：左侧一条强调色竖条作为选中指示，右侧为 [Button](Button.md) 绘制的文本按钮。`selected` 变化时，指示条在水平方向做 220ms 的 `EaseInOutExpo` 位移动画；选中时按钮文字变为强调色。`selected` 为受控参数，组件自身不保存选中状态。

## 签名

```kotlin
@Composable
fun SimpleListItem(onClick: () -> Unit, text: String, selected: Boolean = false, modifier: Modifier = Modifier.width(130.dp).height(30.dp), selectorHeight:Dp = 20.dp, shape: Shape = RoundedCornerShape(bottomEnd = 5.dp, topEnd = 5.dp))
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `onClick` | 必填 | 点击回调；点击时先写 debug 日志再调用 |
| `text` | 必填 | 按钮文本，原样传给内部的 [Button](Button.md) |
| `selected` | `false` | 是否选中：影响左侧指示条的偏移目标（选中 `0.dp`，未选中 `-10.dp`）以及按钮文字颜色（选中 `PclControlPalette.accent`，否则 `textColor`） |
| `modifier` | `Modifier.width(130.dp).height(30.dp)` | 作用于最外层 `Box`，默认给出 130dp × 30dp 的尺寸；调用方可覆盖为其他尺寸，例如 `Modifier.fillMaxWidth().height(100.dp)` |
| `selectorHeight` | `20.dp` | 左侧选中指示条的高度；宽度固定为 5.dp |
| `shape` | `RoundedCornerShape(bottomEnd = 5.dp, topEnd = 5.dp)` | 内部 [Button](Button.md) 的形状（左上角与左下角为 0，右上角与右下角为 5.dp） |

## 行为说明

- **尺寸测量**：外层 `Box` 通过 `onSizeChanged { sizePx = it }` 记录自身像素尺寸（初值 `IntSize.Zero`）；内部 [Button](Button.md) 的 `width` / `height` 使用 `LocalDensity.current` 把 `sizePx` 换算为 `Dp` 后传入，因此首次测量前为 0，测量完成后随重组更新。外部 `modifier` 的尺寸会通过该测量结果影响内部按钮尺寸。
- **选中指示条**：指示条是一个 `Box`，`padding(horizontal = 5.dp)`、`width(5.dp)`、`height(selectorHeight)`、`align(Alignment.CenterStart)`，形状为 `RoundedCornerShape(0.dp, 4.dp, 4.dp, 0.dp)`（左侧两角为 0，右侧两角 4.dp），背景为 `PclControlPalette.accent`。其水平偏移为 `offset(x = (-6).dp + widthAnim.value)`。
- **偏移动画**：内部使用 `Animatable(0.dp, Dp.VectorConverter)`（变量名为 `widthAnim`，实际控制的是指示条 x 偏移），目标值为 `if (selected) 0.dp else (-10).dp`。`LaunchedEffect(targetOffset)` 在目标变化时调用 `animateTo(targetOffset, tween(220, easing = EaseInOutExpo))`；首次组合时从 0.dp 动画到目标值，之后在选中与未选中之间平滑移动。
- **按钮外观**：内部 [Button](Button.md) 设置 `backgroundColor = Color.Transparent`、`borderColor = Color(0)`、`hoverColor = longMaoBlue.copy(alpha = 0.3f)`、`hoverExpandMillis = 80`、`shape = shape`、`textColor = if (selected) PclControlPalette.accent else textColor`；其余 [Button](Button.md) 参数取默认值（例如 `hoverColor` 被覆盖、`borderHoverColor` 默认等于 `borderColor` 即黑色透明，`pressColor` 为默认白色 0.24 透明度）。按钮的 `modifier` 为 `Modifier.padding(vertical = 5.dp).fillMaxWidth()`。
- **点击与禁用**：没有 `enabled` 或只读参数；点击由内部 [Button](Button.md) 经 [RippleBox](RippleBox.md) 处理，点击回调中先记录 `logger.debug("SimpleListItem clicked text={} selected={}", text, selected)` 再调用 `onClick()`。没有自定义键盘或焦点处理。
- **状态管理**：`selected` 完全由调用方控制，组件内没有选中状态；`sizePx` 与动画值 `widthAnim` 为内部记忆状态。
- **主题 token**：指示条与选中文字使用 `PclControlPalette.accent`（即 `longMaoBlue`），未选中文字使用 `org.pcl_je.ui.theme.textColor`，悬停色直接使用 `longMaoBlue`。
- **日志**：组合时记录 trace 日志（text、selected），动画开始与点击时记录 debug 日志，Logger 名为 `"Core"`。
- **布局注意**：默认尺寸 130dp × 30dp；当通过 `modifier` 改成其他尺寸时（如 `Selection.kt` 中的 `fillMaxWidth().height(100.dp)`），内部 [Button](Button.md) 仍会把测得的 `sizePx` 换算为 `width` / `height` 传入，并额外叠加 `padding(vertical = 5.dp)` 与 `fillMaxWidth()`，因此按钮的最终尺寸受外部测量结果和内边距共同影响。

## 示例

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import org.pcl_je.ui.components.SimpleListItem

@Composable
fun VersionTypeSelectorExample() {
    var selected by remember { mutableStateOf("正式版") }
    val options = listOf("正式版", "快照版", "远古版")

    Column {
        options.forEach { option ->
            SimpleListItem(
                onClick = { selected = option },
                text = option,
                selected = selected == option
            )
        }
    }
}
```

占满列表宽度并自定义高度（与 `Selection` 页用法一致）：

```kotlin
SimpleListItem(
    onClick = { /* 选择该版本 */ },
    text = "1.20.4",
    selected = true,
    modifier = Modifier.fillMaxWidth().height(100.dp),
    selectorHeight = 40.dp
)
```

## 相关入口

- [Button.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/Button.kt) · [Button 文档](Button.md)
- [RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt) · [RippleBox 文档](RippleBox.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [Theme.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/theme/Theme.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
