# Button（带图标与悬停变色的按钮）

源码：[Button.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/Button.kt)

基于 [RippleBox](RippleBox.md) 的按钮：固定宽高，支持标题文本、悬停/按压反馈、悬停文字颜色插值、边框颜色变化，以及可选的左侧 SVG 图标。组件本身不持有业务状态，悬停进度仅用于驱动文字颜色与交给 [RippleBox](RippleBox.md) 的水波纹/边框动画。

## 签名

```kotlin
@Composable
fun Button(
    onClick: () -> Unit,
    width: Dp,
    height: Dp,
    modifier: Modifier = Modifier,
    text: String,
    textColor: Color = Color(0xffffffff),
    textHoverColor: Color? = null,
    textFontSize: TextUnit = TextUnit.Unspecified,
    autoSize: TextAutoSize? = null,
    textFontStyle: FontStyle? = null,
    textFontWeight: FontWeight? = null,
    textFontFamily: FontFamily? = null,
    letterSpacing: TextUnit = TextUnit.Unspecified,
    textDecoration: TextDecoration? = null,
    textAlign: TextAlign? = null,
    lineHeight: TextUnit = TextUnit.Unspecified,
    overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE,
    minLines: Int = 1,
    onTextLayout: ((TextLayoutResult) -> Unit)? = null,
    style: TextStyle = LocalTextStyle.current,

    backgroundColor: Color = Color.Transparent,
    hoverColor: Color = Color.White.copy(alpha = 0.12f),
    pressColor: Color = Color.White.copy(alpha = 0.24f),

    borderColor: Color = Color.White.copy(alpha = 0.9f),
    borderHoverColor: Color = borderColor,
    borderWidth: Dp = 1.dp,

    shape: Shape = RoundedCornerShape(10.dp),
    hoverExpandMillis: Int = 100,

    svgStr: String? = null,
    svgWidth: Float? = null,
    svgHeight: Float? = null,
    svgTintColor: Color = Color(0xffffffff),
    svgPadding: Dp = 5.dp
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `onClick` | 必填 | 点击回调；在 [RippleBox](RippleBox.md) 的点击处理中先记录调试日志再调用 |
| `width` | 必填 | 按钮内容宽度（Dp）；存在 `svgWidth` 时实际外框宽度会额外加上 `svgWidth.dp + svgPadding` |
| `height` | 必填 | 按钮高度（Dp） |
| `modifier` | `Modifier` | 作用于按钮外框；源码注释说明 `width` / `height` 相关的 modifier 在此没有实际作用，定义宽高请使用 `width` 和 `height` |
| `text` | 必填 | 按钮标题文本，始终通过 `Text` 绘制 |
| `textColor` | `Color(0xffffffff)` | 文字基础颜色 |
| `textHoverColor` | `null` | 悬停时的目标文字颜色；为 `null` 时不插值，始终使用 `textColor` |
| `textFontSize` | `TextUnit.Unspecified` | 字号 |
| `autoSize` | `null` | 传给 `Text` 的自动缩放配置 |
| `textFontStyle` | `null` | 字体倾斜样式 |
| `textFontWeight` | `null` | 字重 |
| `textFontFamily` | `null` | 字体族 |
| `letterSpacing` | `TextUnit.Unspecified` | 字间距 |
| `textDecoration` | `null` | 文本装饰（下划线等） |
| `textAlign` | `null` | 文本对齐方式 |
| `lineHeight` | `TextUnit.Unspecified` | 行高 |
| `overflow` | `TextOverflow.Clip` | 文本溢出策略 |
| `softWrap` | `true` | 是否自动换行 |
| `maxLines` | `Int.MAX_VALUE` | 最大行数 |
| `minLines` | `1` | 最小行数 |
| `onTextLayout` | `null` | 文本布局完成回调 |
| `style` | `LocalTextStyle.current` | 传给 `Text` 的 `TextStyle` |
| `backgroundColor` | `Color.Transparent` | 按钮静止态背景色，传给 [RippleBox](RippleBox.md) |
| `hoverColor` | `Color.White.copy(alpha = 0.12f)` | 悬停扩散圆的颜色，传给 [RippleBox](RippleBox.md) |
| `pressColor` | `Color.White.copy(alpha = 0.24f)` | 按压水波纹颜色，传给 [RippleBox](RippleBox.md) |
| `borderColor` | `Color.White.copy(alpha = 0.9f)` | 边框静止态颜色 |
| `borderHoverColor` | `borderColor` | 边框悬停态颜色，默认与 `borderColor` 相同 |
| `borderWidth` | `1.dp` | 边框宽度 |
| `shape` | `RoundedCornerShape(10.dp)` | 按钮形状，同时用于裁剪背景与绘制边框 |
| `hoverExpandMillis` | `100` | 悬停扩散与边框颜色动画时长（毫秒），传给 [RippleBox](RippleBox.md) |
| `svgStr` | `null` | 可选 SVG 字符串；仅当 `svgStr`、`svgWidth`、`svgHeight` 同时非空时才绘制图标 |
| `svgWidth` | `null` | SVG 图标宽度（作为 Float 传入，内部转换为 `dp`）；非空时会改变外框宽度与文字对齐方式 |
| `svgHeight` | `null` | SVG 图标高度（作为 Float 传入，内部转换为 `dp`） |
| `svgTintColor` | `Color(0xffffffff)` | SVG 图标着色颜色（通过 `ColorFilter.tint`） |
| `svgPadding` | `5.dp` | 图标相关间距基数：外框宽度加 `svgPadding`，图标左内边距为 `svgPadding * 2`，文字右内边距为 `svgPadding * 3` |

## 行为说明

- **外框尺寸**：实际传给 [RippleBox](RippleBox.md) 的 modifier 为 `modifier.width(if (svgWidth != null) svgWidth.dp + svgPadding + width else width).height(height)`。因此只设置 `svgHeight` 而不设置 `svgWidth` 时不会为图标预留宽度。
- **点击**：`onClick` 原样转交给 [RippleBox](RippleBox.md)，点击时先写一条 `logger.debug("Button clicked text={}", text)` 日志再调用回调。组件没有 `enabled` / 禁用参数，也没有只读模式。
- **悬停与文字颜色**：`hoverProgress` 是组件内部的 `mutableFloatStateOf(0f)`，通过 [RippleBox](RippleBox.md) 的 `onHover` 回调更新（值为 0f–1f 的动画进度）。当 `textHoverColor != null` 时，文字颜色为 `lerp(textColor, textHoverColor, hoverProgress.coerceIn(0f, 1f))`；否则固定为 `textColor`。悬停扩散圆与边框颜色过渡由 [RippleBox](RippleBox.md) 完成。
- **文字布局**：`svgWidth == null` 时文字 `align(Alignment.Center)` 且无额外内边距；`svgWidth != null` 时文字 `align(Alignment.CenterEnd)` 并追加 `padding(end = svgPadding * 3)`。注意该判断只检查 `svgWidth`，即使 `svgStr` / `svgHeight` 为空，只要传入了 `svgWidth` 文字也会右对齐并留下右侧间距。
- **图标**：仅当 `svgWidth != null && svgHeight != null && svgStr != null` 时，使用 `svgStringToPainter(svg = svgStr, width = svgWidth, height = svgHeight)` 创建 Painter，以 `Image` 绘制在 `Alignment.CenterStart`，`colorFilter = ColorFilter.tint(svgTintColor)`，`contentDescription = ""`，modifier 为 `padding(start = svgPadding * 2).size(svgWidth.dp, svgHeight.dp)`。SVG 解析依赖 Skia（`org.pcl_je.ui.graphics.svgStringToPainter`），属于桌面端实现。
- **边框**：边框由 [RippleBox](RippleBox.md) 根据 `borderColor` / `borderHoverColor` 动画绘制；`borderColor` 的 alpha 为 0 或动画被禁用时不会绘制边框。
- **日志**：组合时记录 trace 日志（含 text、width、height、是否传入 `svgWidth`），悬停与点击各有 trace/debug 日志，Logger 名为 `"Core"`。
- **主题**：组件本身不直接读取主题 token，默认颜色为白色系字面量，需由调用方传入 `PclControlPalette` 等颜色以获得统一外观。
- **命名注意**：该函数与 Material3 的 `Button` 同名，使用时请显式导入 `org.pcl_je.ui.components.Button`；函数参数 `style` 为文本样式，不是 Material3 的 `Button` 重载。

## 示例

```kotlin
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.Button
import org.pcl_je.ui.components.PclControlPalette

@Composable
fun LaunchButtonExample() {
    Box(modifier = Modifier.fillMaxSize()) {
        Button(
            onClick = { /* 启动游戏 */ },
            width = 260.dp,
            height = 50.dp,
            text = "启动游戏",
            modifier = Modifier.align(Alignment.TopCenter),
            shape = RoundedCornerShape(5.dp),
            borderColor = PclControlPalette.accent,
            borderHoverColor = PclControlPalette.accent,
            textColor = PclControlPalette.accent,
            textHoverColor = PclControlPalette.accent.copy(alpha = 0.6f),
            hoverColor = PclControlPalette.accent.copy(alpha = 0.2f)
        )
    }
}
```

带左侧 SVG 图标（需三者为非空；示例 SVG 仅作占位）：

```kotlin
Button(
    onClick = { /* 设置 */ },
    width = 96.dp,
    height = 36.dp,
    text = "设置",
    svgStr = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#ffffff"/></svg>""",
    svgWidth = 16f,
    svgHeight = 16f
)
```

## 相关入口

- [RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt) · [RippleBox 文档](RippleBox.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [SvgPainter.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/graphics/SvgPainter.kt)
- [SimpleListItem.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/SimpleListItem.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
