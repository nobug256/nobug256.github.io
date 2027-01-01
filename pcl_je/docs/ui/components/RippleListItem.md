# RippleListItem（双行列表项：图标 + 标题 + 副标题）

源码：[RippleListItem.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleListItem.kt)

以 [RippleBox](RippleBox.md) 为内容基底的双行列表项：左侧可选图标，右侧为标题与副标题两行文本。点击自带悬停扩散与按压水波纹反馈，选中时背景使用强调色半透明填充、标题使用强调色。内容行宽度撑满，适合作为 [ScrollBox](ScrollBox.md) 中的列表项。

## 签名

```kotlin
@Composable
fun RippleListItem(
    title: String,
    subtitle: String? = null,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
    selected: Boolean = false,
    shape: Shape = RoundedCornerShape(6.dp),
    iconSize: Dp = 32.dp,
    titleColor: Color = textColor,
    subtitleColor: Color = PclControlPalette.textSecondary,
    titleFontSize: TextUnit = 15.sp,
    subtitleFontSize: TextUnit = 11.sp,
    contentPadding: PaddingValues = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `title` | 必填 | 主标题文本；固定 `FontWeight.Medium`、`maxLines = 1`、`TextOverflow.Ellipsis` |
| `subtitle` | `null` | 副标题；为 `null` 或空白字符串时不占位、不绘制副标题 |
| `onClick` | 必填 | 点击回调，原样传给 [RippleBox](RippleBox.md) |
| `modifier` | `Modifier` | 作用于外层 [RippleBox](RippleBox.md)，不作用于内部的 `Row` |
| `leading` | `null` | 左侧图标内容（可组合 lambda）；非空时放入一个 `iconSize × iconSize` 的居中 `Box`，并在其后追加 10.dp 间距 |
| `selected` | `false` | 是否选中：为 `true` 时 [RippleBox](RippleBox.md) 背景为 `PclControlPalette.accent.copy(alpha = 0.18f)`，标题颜色为 `PclControlPalette.accent` |
| `shape` | `RoundedCornerShape(6.dp)` | 背景形状，传给 [RippleBox](RippleBox.md) |
| `iconSize` | `32.dp` | 左侧图标容器 `Box` 的边长 |
| `titleColor` | `textColor`（`org.pcl_je.ui.theme.textColor`，即白色） | 未选中时的标题颜色；选中时被强调色覆盖 |
| `subtitleColor` | `PclControlPalette.textSecondary` | 副标题颜色 |
| `titleFontSize` | `15.sp` | 标题字号 |
| `subtitleFontSize` | `11.sp` | 副标题字号 |
| `contentPadding` | `PaddingValues(horizontal = 10.dp, vertical = 6.dp)` | 内容行 `Row` 的内边距 |

## 行为说明

- **状态管理**：组件完全无状态，`selected`、`title`、`subtitle` 均由调用方传入；组件内部不保存任何状态。
- **点击与反馈**：点击回调直接交给 [RippleBox](RippleBox.md)；[RippleBox](RippleBox.md) 使用组件默认的边框（静止透明、悬停 `longMaoBlue.lighten(0.05f)`）、`hoverExpandMillis = 180`、`disableHoverAnimation = false`、`disableClickAnimation = true`、`onHover = {}`。组件覆盖的颜色为：背景 `selected ? PclControlPalette.accent.copy(alpha = 0.18f) : Color.Transparent`，悬停扩散色 `Color.White.copy(alpha = 0.08f)`，按压水波纹色 `Color.White.copy(alpha = 0.16f)`（默认关闭点击水波纹）。
- **布局**：外层 [RippleBox](RippleBox.md) 内是一个 `Modifier.fillMaxWidth().padding(contentPadding)` 的 `Row`，`verticalAlignment = Alignment.CenterVertically`。`leading` 非空时先放 `Box(Modifier.size(iconSize), contentAlignment = Alignment.Center) { leading() }`，再放 `Spacer(Modifier.width(10.dp))`；文本列使用 `Modifier.weight(1f)` 占据剩余宽度。
- **文本**：标题始终绘制，颜色为 `if (selected) PclControlPalette.accent else titleColor`，字号 `titleFontSize`，字重 `FontWeight.Medium`，单行省略。副标题仅在 `!subtitle.isNullOrBlank()` 时绘制，颜色 `subtitleColor`，字号 `subtitleFontSize`，单行省略；副标题为空时列表项高度只包含标题。
- **禁用/只读**：没有 `enabled` 或只读参数，也没有单独的禁用态样式；需要禁用交互时由调用方控制 `onClick` 行为或不在调用处使用。
- **键盘**：没有自定义键盘或焦点处理，点击语义由 [RippleBox](RippleBox.md) 中的 `Modifier.clickable` 提供。
- **主题 token**：使用 `PclControlPalette.accent`、`PclControlPalette.textSecondary` 与 `org.pcl_je.ui.theme.textColor`；图标内容颜色由调用方通过 `leading` 自行决定。
- **日志**：组合时记录 trace 日志（title、subtitle、selected），Logger 名为 `"Core"`。
- **宽度注意**：外层 `Row` 为 `fillMaxWidth()`，列表项宽度由父级约束或 `modifier` 决定；单独放入无宽度约束的容器时可能按内容收缩，建议配合 `Modifier.fillMaxWidth()` 使用。

## 示例

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.RippleListItem
import org.pcl_je.ui.components.ScrollBox

data class VersionItem(val id: String, val releaseTime: String)

@Composable
fun VersionListExample(items: List<VersionItem>) {
    var selectedId by remember { mutableStateOf<String?>(null) }

    ScrollBox(modifier = Modifier.width(280.dp)) {
        Column(modifier = Modifier.fillMaxWidth()) {
            items.forEach { item ->
                RippleListItem(
                    title = item.id,
                    subtitle = item.releaseTime,
                    onClick = { selectedId = item.id },
                    selected = selectedId == item.id,
                    modifier = Modifier.fillMaxWidth(),
                    leading = {
                        // 在此放置 32dp 左右的版本图标，例如：
                        // Image(painter = itemIcon, contentDescription = null)
                        Text("图")
                    }
                )
            }
        }
    }
}
```

如需同时展示标题与无副标题的项，直接省略 `subtitle` 即可；选中态由调用方保存的 `selectedId` 决定。

## 相关入口

- [RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt) · [RippleBox 文档](RippleBox.md)
- [ScrollBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/ScrollBox.kt) · [ScrollBox 文档](ScrollBox.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [Theme.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/theme/Theme.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
