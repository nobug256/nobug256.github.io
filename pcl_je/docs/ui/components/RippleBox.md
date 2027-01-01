# RippleBox（悬停扩散与点击水波纹容器）

源码：[RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt)

以 `Box` 为基底的可点击容器：指针进入/离开时从指针位置向外扩散一个圆形的悬停颜色遮罩，边框颜色同步过渡，点击时可通过 Material3 ripple 绘制按压水波纹（默认关闭）。可分别禁用悬停动画与点击动画。

## 签名

```kotlin
@Composable
fun RippleBox(
    onClick: () -> Unit = {},
    modifier: Modifier = Modifier,

    backgroundColor: Color = Color.Transparent,
    hoverColor: Color = longMaoBlue.copy(alpha = 0.08f),
    pressColor: Color = Color.White.copy(alpha = 0.24f),

    borderColor: Color = Color.Transparent,
    borderHoverColor: Color = longMaoBlue.lighten(0.05f),
    borderWidth: Dp = 1.dp,

    shape: Shape = RoundedCornerShape(10.dp),
    hoverExpandMillis: Int = 180,

    disableHoverAnimation: Boolean = false,
    disableClickAnimation: Boolean = true,

    onHover: (Float) -> Unit = {},
    content: @Composable BoxScope.() -> Unit = {}
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `onClick` | `{}` | 点击回调，由 `Modifier.clickable` 触发；点击时先写一条 debug 日志再调用 |
| `modifier` | `Modifier` | 作用于外层 `Box`；尺寸由调用方决定。内部再依次追加 `clip`、`pointerInput`、`background`、`drawBehind`、`border`、`clickable` |
| `backgroundColor` | `Color.Transparent` | 静止态背景色，始终通过 `Modifier.background` 绘制 |
| `hoverColor` | `longMaoBlue.copy(alpha = 0.08f)` | 悬停扩散圆的颜色，默认使用主题强调色低透明度 |
| `pressColor` | `Color.White.copy(alpha = 0.24f)` | 点击水波纹颜色，通过 `ripple(color = pressColor)` 创建并 `remember(pressColor)` |
| `borderColor` | `Color.Transparent` | 边框静止态颜色 |
| `borderHoverColor` | `longMaoBlue.lighten(0.05f)` | 边框悬停态颜色，默认为主题强调色提亮 5% |
| `borderWidth` | `1.dp` | 边框宽度 |
| `shape` | `RoundedCornerShape(10.dp)` | 容器形状：用于 `clip(shape)` 裁剪悬停圆与背景，也用于 `border` |
| `hoverExpandMillis` | `180` | 悬停进度与边框颜色过渡的动画时长（毫秒），使用 `tween` |
| `disableHoverAnimation` | `false` | 为 `true` 时禁用悬停动画：不安装指针 Enter/Exit 监听、不绘制悬停扩散圆，也不绘制边框（见行为说明） |
| `disableClickAnimation` | `true` | 为 `true` 时 `clickable` 的 indication 传 `null`，不显示按压水波纹，点击回调仍然生效；需要 Material3 水波纹时传 `false` |
| `onHover` | `{}` | 悬停进度回调，参数为 `0f`–`1f` 的动画值；在每次组合时以当前 `hoverProgress` 调用 |
| `content` | `{}` | 容器内容，作用域为 `BoxScope` |

## 行为说明

### 状态与动画

- 内部 `remember` 一个 `MutableInteractionSource`，通过 `collectIsHoveredAsState()` 得到 `isHovered`；同时用 `remember` 保存 `enterPosition` / `exitPosition`（`Offset?`）。
- `hoverProgress` 使用 `animateFloatAsState(targetValue = if (isHovered) 1f else 0f, animationSpec = tween(hoverExpandMillis), label = "hoverExpand")`。
- 边框颜色 `animatedBorderColor` 使用 `animateColorAsState(targetValue = if (isHovered) borderHoverColor else borderColor, animationSpec = tween(hoverExpandMillis), label = "borderColor")`。
- 悬停扩散圆在 `drawBehind` 中绘制，条件为 `hoverProgress > 0f && !disableHoverAnimation`：圆心取进入位置（悬停中）或离开位置（未悬停），两者都为空时回退到容器中心 `Offset(size.width / 2f, size.height / 2f)`；半径取圆心到四个角的最大欧氏距离，再乘以 `hoverProgress`，颜色为 `hoverColor`。
- `onHover` 在组合体内直接执行 `onHover.invoke(hoverProgress)`，每次因动画或状态变化重组时都会收到当前进度，而不是只在进入/离开时触发一次。需要保存该值时可自行用状态接收，但注意不要在回调中无谓触发新的重组。

### 指针事件

- `pointerInput(Unit)` 仅在 `!disableHoverAnimation` 时安装，循环读取指针事件：`PointerEventType.Enter` 记录 `event.changes.firstOrNull()?.position` 到 `enterPosition`，`Exit` 记录到 `exitPosition`；其他事件类型不处理。
- 悬停状态本身（`isHovered`）来自 `clickable` 的 `interactionSource`，不依赖上述 `pointerInput`；即使 `disableHoverAnimation = true`，悬停状态与 `hoverProgress` 仍会更新，只是不再绘制悬停圆和边框。

### 边框与点击

- 边框只有满足 `animatedBorderColor.alpha > 0f && !disableHoverAnimation` 时才通过 `Modifier.border(borderWidth, animatedBorderColor, shape)` 添加；否则完全不添加边框。因此 `borderColor` 为默认透明色时静止态不显示边框，悬停颜色有 alpha 时随动画渐显；`disableHoverAnimation = true` 时无论边框颜色如何都不绘制边框。
- 点击使用 `Modifier.clickable(interactionSource = interactionSource, indication = if (!disableClickAnimation) indication else null, onClick = ...)`，在点击处理中先写 `logger.debug("RippleBox clicked")` 再调用 `onClick()`。没有 `enabled` / 禁用参数，也不提供只读模式；无自定义键盘处理，点击语义由 `clickable` 提供。默认 `disableClickAnimation = true`，即默认不绘制 Material3 按压水波纹，点击回调仍然生效。
- `shape` 通过 `clip` 同时作用于背景、悬停圆、边框与水波纹；默认 `RoundedCornerShape(10.dp)` 会按 10dp 圆角裁剪可点击区域。
- 组合时记录 trace 日志（`isHovered`、`hoverProgress`、两个 disable 开关），进入/离开时记录 trace 日志，Logger 名为 `"Core"`。
- 默认 `hoverColor` 与 `borderHoverColor` 读取主题强调色 `longMaoBlue`（悬停边框使用 `longMaoBlue.lighten(0.05f)`）；`pressColor` 仍为白色半透明字面量。

## 示例

```kotlin
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclControlPalette
import org.pcl_je.ui.components.RippleBox

@Composable
fun RippleBoxExample() {
    RippleBox(
        onClick = { /* 处理点击 */ },
        modifier = Modifier.size(160.dp, 44.dp),
        backgroundColor = PclControlPalette.surfaceRaised,
        hoverColor = Color.White.copy(alpha = 0.12f),
        pressColor = Color.White.copy(alpha = 0.24f),
        borderColor = Color.White.copy(alpha = 0.2f),
        borderHoverColor = PclControlPalette.accent,
        borderWidth = 1.dp,
        shape = RoundedCornerShape(8.dp),
        hoverExpandMillis = 180,
        onHover = { progress -> /* progress 为 0f..1f */ }
    ) {
        Text(
            text = "开始",
            color = Color.White,
            modifier = Modifier.align(Alignment.Center)
        )
    }
}
```

## 相关入口

- [Button.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/Button.kt) · [Button 文档](Button.md)
- [RippleListItem.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleListItem.kt) · [RippleListItem 文档](RippleListItem.md)
- [CollapsibleRippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/CollapsibleRippleBox.kt) · [CollapsibleRippleBox 文档](CollapsibleRippleBox.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
