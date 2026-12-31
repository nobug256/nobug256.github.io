# PclControlTokens（控件配色与形状 token）

源码：[PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)

自定义控件库统一使用的配色与尺寸常量。`PclControlPalette` 集中定义控件自身的表面色、字段色、边框色、文本色与危险色；模块内顶层属性 `PclControlShape` 提供控件统一的圆角形状。基础主题色（如 `longMaoBlue`）仍以 [theme/Theme.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/theme/Theme.kt) 为准。

## 签名

```kotlin
object PclControlPalette {
    val accent: Color = longMaoBlue
    @Suppress("unused")
    val surface: Color = Color(0xFF_20_23_2B)
    val surfaceRaised: Color = Color(0xFF_2A_2D_37)
    val field: Color = Color(0xFF_1A_1D_25)
    val fieldFocused: Color = Color(0xFF_1F_23_2D)
    val dialogSurface: Color = Color(0xFF_2E2E2E)

    val border: Color = Color(0x24_FF_FF_FF)
    val borderHover: Color = Color(0x52_FF_FF_FF)
    val textSecondary: Color = Color(0xB0_FF_FF_FF)
    val textMuted: Color = Color(0x70_FF_FF_FF)
    val danger: Color = Color(0xFF_E2_5C_5C)
}

internal val PclControlShape = RoundedCornerShape(8.dp)
```

> 源码中的 `init { ... }` 与文件级 `private val logger` 不属于公开 API，见下方行为说明。

## 参数

`PclControlPalette` 是 Kotlin `object`，没有构造参数；`PclControlShape` 是顶层 `internal` 属性，也不接受参数。成员如下：

| 成员 | 类型 | 值 | 说明 |
| --- | --- | --- | --- |
| `accent` | `Color` | `longMaoBlue`（即 `Color(0xFF_2A_80_E3)`） | 强调色；选中态、聚焦边框与输入光标使用 |
| `surface` | `Color` | `Color(0xFF_20_23_2B)` | 基础表面色；源码标注 `@Suppress("unused")`，当前代码中未被引用 |
| `surfaceRaised` | `Color` | `Color(0xFF_2A_2D_37)` | 抬升表面色（如可折叠容器、下拉框、日期/时间选择器背景） |
| `field` | `Color` | `Color(0xFF_1A_1D_25)` | 输入控件默认背景 |
| `fieldFocused` | `Color` | `Color(0xFF_1F_23_2D)` | 输入控件聚焦背景 |
| `dialogSurface` | `Color` | `Color(0xFF_2E2E2E)` | 对话框背景 |
| `border` | `Color` | `Color(0x24_FF_FF_FF)`（白色，alpha 约 14%） | 默认边框色 |
| `borderHover` | `Color` | `Color(0x52_FF_FF_FF)`（白色，alpha 约 32%） | 悬停边框色 |
| `textSecondary` | `Color` | `Color(0xB0_FF_FF_FF)`（白色，alpha 约 69%） | 次级文本色（如输入框标签） |
| `textMuted` | `Color` | `Color(0x70_FF_FF_FF)`（白色，alpha 约 44%） | 弱化文本色（占位符、禁用态文本） |
| `danger` | `Color` | `Color(0xFF_E2_5C_5C)` | 错误/危险色（如输入框错误边框） |
| `PclControlShape`（`internal`） | `Shape` | `RoundedCornerShape(8.dp)` | 输入类控件统一形状，仅在 shared 模块内可见 |

## 行为说明

- 全部成员为不可变只读 `val`，无状态、不参与重组；使用方直接读取即可。
- `PclControlPalette` 首次被访问时执行 `init` 块，通过名为 `Core` 的私有 Log4j logger 输出一条 debug 日志：`PclControlPalette initialized, control tokens loaded`。该 logger 为文件私有，不对外暴露。
- 颜色值是直接写死的 `Color` 常量，不读取 `MaterialTheme` 或其它动态主题；切换外部主题不会改变这些 token，控件外观按深色表面设计。
- 边框与文本色使用白色叠加 alpha 的 `0xAARRGGBB` 写法：`border` → `borderHover` 通过提高不透明度表示悬停。
- `accent` 直接引用 [theme/Theme.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/theme/Theme.kt) 中的 `longMaoBlue`，两者始终一致。
- 使用位置（当前代码）：`dialogSurface` 被 `PclDialog` 用作对话框背景；`surfaceRaised` 被 `PclPickerField`、`PclDropdown`、`CollapsibleRippleBox`、`PclDatePicker`、`PclTimePicker` 使用；`field` / `fieldFocused` 被 `PclTextField`（`field` 另被 `PclPickerField`）使用；`border` / `borderHover` / `textMuted` 被 `PclTextField`、`PclCheckBox`、`PclSwitch`、`PclRadioButton`、`PclPickerField` 等使用；`danger` 当前仅被 `PclTextField` 用于错误边框；`textSecondary` 被 `PclTextField` 标签及多个选择器/列表项使用。
- `PclControlShape` 是 `internal`，只在 shared 模块内可见，当前被 `PclTextField` 与 `PclPickerField` 用作背景/边框形状；模块外需要相同圆角时请自行写 `RoundedCornerShape(8.dp)`。
- 文件位于 `commonMain`，无平台限制。

## 示例：使用 token 绘制错误提示条

```kotlin
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.PclControlPalette

@Composable
fun ErrorBanner(message: String) {
    val shape = RoundedCornerShape(8.dp)
    Text(
        text = message,
        color = PclControlPalette.danger,
        modifier = Modifier
            .fillMaxWidth()
            .background(PclControlPalette.surfaceRaised, shape)
            .border(1.dp, PclControlPalette.danger, shape)
            .padding(12.dp)
    )
}
```

## 相关入口

- [PclTextField 文档](PclTextField.md)
- [PclCheckBox 文档](PclCheckBox.md)
- [PclSwitch 文档](PclSwitch.md)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [PclTextField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclTextField.kt)
- [PclDialog.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDialog.kt)
- [PclPickerField.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclPickerField.kt)
- [theme/Theme.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/theme/Theme.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
