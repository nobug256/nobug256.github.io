# PclRadioButton（单选框与单选框组）

源码：[PclRadioButton.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclRadioButton.kt)

PCL 风格的单选控件：`PclRadioButton` 由 `Canvas` 绘制的圆环、选中圆点（弹簧缩放动画）和可选文本组成；`PclRadioGroup<T>` 是便捷的分组容器，按 `selected == option` 计算选中状态，支持纵向与横向两种排列。

## 签名

```kotlin
@Composable
fun PclRadioButton(
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    text: String? = null,
    enabled: Boolean = true,
)

@Composable
fun <T> PclRadioGroup(
    options: List<T>,
    selected: T,
    onSelectedChange: (T) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    horizontal: Boolean = false,
    label: (T) -> String = { it.toString() },
)
```

## 参数

### PclRadioButton

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `selected` | 必填 | 是否选中（受控）；组件自身不保存选中状态 |
| `onClick` | 必填 | 点击（含已选中状态下的再次点击）时回调 |
| `modifier` | `Modifier` | 作用于整行 `Row`（含圆环与文本） |
| `text` | `null` | 可选文本；为 `null` 时只显示圆环，不创建文本和间距 |
| `enabled` | `true` | 是否可交互；`false` 时禁用悬停、点击并使用弱化颜色 |

### PclRadioGroup

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `options` | 必填 | 可选项列表；按列表顺序渲染，允许重复值（每个条目各自比较 `option == selected`） |
| `selected` | 必填 | 当前选中项，使用 `==` 与每个 `option` 比较 |
| `onSelectedChange` | 必填 | 点击某个选项时以该选项值回调（即使它已经是当前选中项也会回调） |
| `modifier` | `Modifier` | 作用于分组容器（`Row` 或 `Column`），不传递给各个单选框 |
| `enabled` | `true` | 统一控制所有选项的可用状态 |
| `horizontal` | `false` | `true` 时横向排列（`Row`，间距 `20.dp`，垂直居中）；`false` 时纵向排列（`Column`，间距 `4.dp`） |
| `label` | `{ it.toString() }` | 选项到显示文本的映射；分组内始终传入非空字符串 |

## 行为说明

### PclRadioButton 的绘制与动画

- 圆环颜色由 `animateColorAsState(tween(150))` 过渡：`selected` 时启用为 `PclControlPalette.accent`、禁用为 `accent.copy(alpha = 0.4f)`；否则在 `hovered && enabled` 时为 `PclControlPalette.borderHover`，其他情况（含未选中的禁用态）为 `PclControlPalette.border`。
- 圆点缩放由 `animateFloatAsState` 驱动：`selected -> 1f`、否则 `0f`，弹簧参数为 `dampingRatio = Spring.DampingRatioMediumBouncy`、`stiffness = Spring.StiffnessMedium`；缩放值 `> 0.01f` 时才绘制圆点，圆点颜色为启用 `accent`、禁用 `accent.copy(alpha = 0.4f)`，半径 `size.minDimension * 0.25f * dotScale`。
- 画布尺寸 `18.dp`：圆环半径 `size.minDimension / 2f - strokeWidth / 2f`、线宽 `1.5.dp`；当 `hovered && enabled && !selected` 时额外绘制 `Color.White.copy(alpha = 0.06f)`、半径为最小边一半的圆形悬停底色。
- 悬停状态来自 `MutableInteractionSource` + `collectIsHoveredAsState()`，由 `hoverable(interactionSource, enabled = enabled)` 收集。

### PclRadioButton 的交互与布局

- 行修饰符顺序：`modifier.hoverable(interactionSource, enabled).selectable(selected, interactionSource, indication = null, enabled, role = Role.RadioButton, onClick = { onClick() }).padding(vertical = 3.dp)`；`Row` 垂直居中。
- 没有水波纹指示（`indication = null`）；点击与无障碍语义由 `selectable` 提供，角色为 `Role.RadioButton`。
- 点击处理不检查当前 `selected`：已选中的单选框再次点击同样会调用 `onClick`；需要"重复点击不回调"的逻辑时由调用方处理。
- 禁用时 `selectable` 与 `hoverable` 均以 `enabled = false` 禁用，不会触发 `onClick`，也不产生悬停态。
- 文本：仅当 `text != null` 时渲染 `8.dp` 间距和 `Text`；文本颜色启用为 `Color.White`、禁用为 `PclControlPalette.textMuted`，字号 `13.sp`、`lineHeight = 18.sp`；选中与否不改变文本颜色/字重。
- 组件不提供键盘方向键切换、不处理焦点绘制，交互依赖 `selectable` 的语义与指针点击。

### PclRadioGroup 的行为

- 分组本身不做状态管理：选中态由 `selected` 与 `onSelectedChange` 组成受控模式；调用方不更新 `selected` 时界面不会变化。
- 纵向（默认）：`Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp))`；横向：`Row(modifier = modifier, horizontalArrangement = Arrangement.spacedBy(20.dp), verticalAlignment = Alignment.CenterVertically)`。
- 为每个选项渲染 `PclRadioButton(selected = option == selected, onClick = { onSelectedChange(option) }, text = label(option), enabled = enabled)`，不传各自的 `modifier`，所以选项宽度为内容自适应、不占满整行。
- 未挂载 `selectableGroup` 语义，也没有按 `options` 自动定位/键盘导航；`options` 为空时只渲染空容器。
- `selected` 不在 `options` 中时所有选项都未选中，但仍然可以点击任一选项回调。

### 主题 token

- 使用 `PclControlPalette` 的 `accent`、`border`、`borderHover`、`textMuted`，以及硬编码的 `Color.White` 文本和悬停底色 `Color.White.copy(alpha = 0.06f)`。

## 示例

```kotlin
import androidx.compose.runtime.*
import org.pcl_je.ui.components.PclRadioButton
import org.pcl_je.ui.components.PclRadioGroup

@Composable
fun RadioDemo() {
    // 单个单选框
    var checked by remember { mutableStateOf(true) }
    PclRadioButton(
        selected = checked,
        onClick = { checked = !checked },
        text = "启用自动更新"
    )
}

@Composable
fun RadioGroupDemo() {
    var channel by remember { mutableStateOf("release") }
    PclRadioGroup(
        options = listOf("release", "snapshot", "legacy"),
        selected = channel,
        onSelectedChange = { channel = it },
        label = { it.replaceFirstChar { c -> c.uppercase() } },
        horizontal = true
    )
}
```

## 相关入口

- [PclRadioButton.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclRadioButton.kt)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [PclCheckBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclCheckBox.kt)（多选场景）
- [PclDialog 文档](PclDialog.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
