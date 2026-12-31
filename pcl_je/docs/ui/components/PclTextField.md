# PclTextField（PCL 风格单行文本输入框）

源码：[PclTextField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTextField.kt)

基于 `BasicTextField` 的单行受控输入框：支持可选的上方标签、占位文字、错误态边框与左右图标，聚焦、悬停、错误状态通过颜色动画反馈。背景与边框使用 `PclControlShape`（8dp 圆角）。

## 签名

```kotlin
@Suppress("DEPRECATION")
@Composable
fun PclTextField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    placeholder: String = "",
    enabled: Boolean = true,
    readOnly: Boolean = false,
    isError: Boolean = false,
    leadingIcon: @Composable (() -> Unit)? = null,
    trailingIcon: @Composable (() -> Unit)? = null,
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `value` | 必填 | 输入框显示的文本；组件不持有内部文本状态，完全受控 |
| `onValueChange` | 必填 | 文本变化回调，参数为 `BasicTextField` 给出的新字符串 |
| `modifier` | `Modifier` | 作用于外层 `Column`；宽度由调用方决定，输入框自身使用 `fillMaxWidth()` |
| `label` | `null` | 可选标签，显示在输入框上方；为 `null` 时不渲染标签与 6dp 间距 |
| `placeholder` | `""` | 占位文字；仅当 `value` 为空且该字符串非空时显示 |
| `enabled` | `true` | 是否启用；禁用时不可输入/聚焦，不响应悬停高亮，标签与输入文字变为 `textMuted` |
| `readOnly` | `false` | 只读模式：可聚焦、选择与复制，但不能修改文本；不改变颜色 |
| `isError` | `false` | 错误态；边框颜色强制为 `PclControlPalette.danger`，优先级最高 |
| `leadingIcon` | `null` | 可选左侧图标 `@Composable` 内容；非空时绘制在文字区之前，并与文字区相距 8dp |
| `trailingIcon` | `null` | 可选右侧图标 `@Composable` 内容；非空时绘制在文字区之后，并与文字区相距 8dp |

## 行为说明

### 受控输入与交互状态

- 文本完全受控：`value` 与 `onValueChange` 由调用方持有状态，组件内部没有 `remember` 的文本；每次输入变化都把 `BasicTextField` 的新值原样传给 `onValueChange`，不做过滤或改写。
- 内部只 `remember { MutableInteractionSource() }` 一个交互源（不随参数变化重建，也不对外暴露）：
  - 聚焦状态通过 `interactionSource.collectIsFocusedAsState()` 读取，由 `BasicTextField` 上报；
  - 悬停状态通过 `interactionSource.collectIsHoveredAsState()` 读取，由 `Modifier.hoverable(interactionSource, enabled = enabled)` 上报。
- `BasicTextField` 固定 `singleLine = true`、`enabled = enabled`、`readOnly = readOnly`；禁用或只读时不产生文本修改回调（禁用时也无法获得焦点）。

### 颜色与状态优先级

- 边框颜色由 `animateColorAsState(..., tween(140), label = "textFieldBorder")` 过渡，目标值优先级：
  1. `isError` → `PclControlPalette.danger`（高于聚焦/悬停）；
  2. `focused` → `PclControlPalette.accent`；
  3. `hovered && enabled` → `PclControlPalette.borderHover`；
  4. 其它 → `PclControlPalette.border`。
- 背景色由 `animateColorAsState(..., tween(140), label = "textFieldBackground")` 过渡：`focused` 时 `PclControlPalette.fieldFocused`，否则 `PclControlPalette.field`。`enabled` 不改变背景色。
- 输入文字颜色：启用为 `Color.White`，禁用为 `PclControlPalette.textMuted`。
- 光标颜色固定为 `SolidColor(PclControlPalette.accent)`，不受 `enabled` / `isError` 影响。
- 错误态仅改变边框颜色，组件不渲染错误文案；错误提示需由调用方自行提供。

### 布局与装饰

- `Column(modifier)` 为最外层，`modifier` 作用在整个组件（标签 + 输入框）上。
- 标签：`label != null` 时渲染 `Text`，字号 12sp、`FontWeight.Medium`、行高 16sp，启用为 `textSecondary`、禁用为 `textMuted`，下方 `Spacer(Modifier.height(6.dp))`。
- 输入框：`Modifier.fillMaxWidth().height(40.dp).hoverable(interactionSource, enabled = enabled)`；`textStyle` 为 14sp / 行高 20sp。
- `decorationBox` 内是 `Row`：`fillMaxSize()`、`background(backgroundColor, PclControlShape)`、`border(1.dp, borderColor, PclControlShape)`、`padding(horizontal = 12.dp)`，`Alignment.CenterVertically`。
- 图标：`leadingIcon` 非空时先渲染图标再 `Spacer(Modifier.width(8.dp))`；`trailingIcon` 非空时先 `Spacer(Modifier.width(8.dp))` 再渲染图标。组件不限制图标尺寸，图标区域也不单独消费点击；图标是否响应点击由调用方自己处理。
- 文字区：`Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart)`，先放占位 `Text` 再调用 `innerTextField()`。
- 占位文字：仅当 `value.isEmpty() && placeholder.isNotEmpty()` 时渲染，颜色 `textMuted`、14sp / 行高 20sp、`maxLines = 1`、`overflow = TextOverflow.Ellipsis`。

### 其它

- 没有多行、键盘选项/IME 动作、形状、字号、颜色等自定义参数；形状固定使用模块内 `PclControlShape`（`RoundedCornerShape(8.dp)`）。
- 日志：组合时 `logger.trace("PclTextField composed label={} enabled={} readOnly={} isError={} valueLength={}", ...)`；值变化时 `logger.debug("PclTextField value changed label={} length={}", ...)`；logger 名为 `Core`。
- 函数上标注了 `@Suppress("DEPRECATION")`，对应源码使用的 `BasicTextField` 字符串重载。

## 示例：带校验提示的输入框

```kotlin
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import org.pcl_je.ui.components.PclControlPalette
import org.pcl_je.ui.components.PclTextField

@Composable
fun PlayerNameField() {
    var name by remember { mutableStateOf("") }
    var submitted by remember { mutableStateOf(false) }
    val isBlank = submitted && name.isBlank()

    Column(modifier = Modifier.fillMaxWidth()) {
        PclTextField(
            value = name,
            onValueChange = { name = it },
            modifier = Modifier.fillMaxWidth(),
            label = "玩家名称",
            placeholder = "请输入玩家名称",
            isError = isBlank
        )
        if (isBlank) {
            Text("名称不能为空", color = PclControlPalette.danger)
        }
    }
}
```

## 相关入口

- [PclControlTokens 文档](PclControlTokens.md)
- [PclCheckBox 文档](PclCheckBox.md)
- [PclSwitch 文档](PclSwitch.md)
- [PclTextField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTextField.kt)
- [PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)
- [SettingsPage.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/pages/SettingsPage.kt)（现有示例用法）
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
