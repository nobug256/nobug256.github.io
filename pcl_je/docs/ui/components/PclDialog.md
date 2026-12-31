# PclDialog（内嵌遮罩弹窗）

源码：[PclDialog.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDialog.kt)

在当前 Compose 树内绘制"全屏遮罩 + 居中卡片"的 PCL 风格弹窗，不创建独立系统窗口。卡片包含标题、主题色分割线、正文（`ColumnScope`）与底部按钮区（`RowScope`）；显示/隐藏通过 `visible` 驱动遮罩淡入淡出、卡片上滑与轻微倾斜回正的组合动画。

## 签名

```kotlin
@Composable
fun PclDialog(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    title: String,
    modifier: Modifier = Modifier,
    width: Dp = 460.dp,
    dismissOnBackdropClick: Boolean = false,
    content: @Composable ColumnScope.() -> Unit,
    buttons: @Composable RowScope.() -> Unit,
    backgroundColor: Color = Color.Black.copy(alpha = 0.2f),
    tintColor: Color = PclControlPalette.accent
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `visible` | 必填 | 是否显示；为 `false` 时执行退出动画并最终不渲染任何内容 |
| `onDismissRequest` | 必填 | 请求关闭回调；仅在 `dismissOnBackdropClick = true` 且点击遮罩时由组件调用 |
| `title` | 必填 | 标题文本，不限制行数/溢出 |
| `modifier` | `Modifier` | 作用于最外层遮罩 `Box`（其内部再追加 `fillMaxSize()`） |
| `width` | `460.dp` | 卡片固定宽度；高度随内容自适应 |
| `dismissOnBackdropClick` | `false` | 点击遮罩是否调用 `onDismissRequest` |
| `content` | 必填（无默认值） | 弹窗正文，作用域为 `ColumnScope`；内部纵向间距为 `6.dp` |
| `buttons` | 必填（无默认值） | 底部按钮区，作用域为 `RowScope`；通常放一个或多个 [Button](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/Button.kt) |
| `backgroundColor` | `Color.Black.copy(alpha = 0.2f)` | 遮罩背景色 |
| `tintColor` | `PclControlPalette.accent` | 标题文字颜色与标题下分割线（`2.dp`）颜色 |

> `content` 与 `buttons` 没有默认值，即使不需要内容也需显式传入 `{}`；由于两者排在带默认值的参数之后，调用时请使用命名参数。

## 行为说明

### 显示状态与组合

- 组件不持有内部可见状态，`visible` 完全由调用方控制；`onDismissRequest` 只是回调，不会自行修改 `visible`。
- 通过 `updateTransition(targetState = visible)` 驱动动画。首次组合即为 `visible = false` 时，遮罩与卡片透明度均为 `0`，组件直接 `return` 不渲染；首次组合即为 `visible = true` 时直接以最终状态显示，没有入场动画。
- 当 `visible` 变为 `false` 时，组件继续保留组合播放退出动画，直到遮罩透明度与卡片透明度都 `<= 0.001f` 才提前返回、从界面上消失。
- 遮罩 `Box` 的 `clickable` 以 `enabled = visible` 启用，因此退出动画播放期间遮罩不再响应点击；卡片本身仍用 `pointerInput` 消费点击。

### 动画

| 属性 | 显示（true） | 隐藏（false） | 对应实现 |
| --- | --- | --- | --- |
| 遮罩透明度 | `0f -> 1f`，`tween(180)` | `1f -> 0f`，`tween(180)` | `scrimAlpha` 乘到遮罩背景上 |
| 卡片透明度 | `0f -> 1f`，`tween(160)` | `1f -> 0f`，`tween(160)` | `graphicsLayer { alpha = cardAlpha }` |
| 上滑进度 | `1f -> 0f`，`tween(360, FastOutSlowInEasing)` | `0f -> 1f`，`tween(220, FastOutSlowInEasing)` | `translationY = slideProgress * 260.dp.toPx()` |
| 倾斜角 | `-7f -> 0f`，`spring(dampingRatio = 0.72f, stiffness = StiffnessMediumLow)` | `0f -> -7f`，`tween(220)` | `rotationZ = tiltAngle`，`transformOrigin = TransformOrigin(0.5f, 0.85f)` |

### 点击与事件

- 遮罩点击：`clickable(enabled = visible, indication = null)`，只有 `dismissOnBackdropClick = true` 时才调用 `onDismissRequest`；默认 `false` 时点击遮罩不关闭弹窗。
- 卡片：`pointerInput(Unit) { detectTapGestures { } }` 吃掉卡片范围内的点击，避免穿透到遮罩触发关闭。
- 组件没有自己的返回键 / Esc 处理，也不使用 `Dialog`；需要键盘或系统返回关闭时，请由调用方触发 `onDismissRequest`。

### 布局与主题

- 外层 `Box` 为 `modifier.fillMaxSize()`，遮罩为 `fillMaxSize().background(backgroundColor)`；卡片用 `Alignment.Center` 居中，宽度固定为 `width`，高度由内容决定。
- 卡片形状为 `RoundedCornerShape(12.dp)`，背景使用 `PclControlPalette.dialogSurface`，边框为 `1.dp`、`Color.White.copy(alpha = 0.10f)`，并裁剪到同一形状。
- 卡片内 `Column` 填满宽度，内边距水平 `24.dp`、垂直 `22.dp`：标题（`tintColor`、`20.sp`、`FontWeight.SemiBold`、`lineHeight = 28.sp`）→ `12.dp` 间距 → `2.dp` 高 `tintColor` 分割线 → `14.dp` 间距 → 正文 `Column`（`Arrangement.spacedBy(6.dp)`）→ `22.dp` 间距 → 按钮 `Row`（`fillMaxWidth`，`Arrangement.spacedBy(12.dp, Alignment.End)`，`Alignment.CenterVertically`）。
- 按钮文案、尺寸与颜色由按钮自身决定，`tintColor` 不影响按钮。

### 注意事项

- 弹窗只是当前组合树中的普通布局节点，绘制层级由调用位置决定；应放在页面根 `Box` 的最后一个子节点，才能覆盖页面内容。
- 由于使用 `fillMaxSize`，它只能覆盖其父布局给定的区域，不会超出父容器边界。
- 卡片宽度固定且没有最大宽度/滚动容器；`width` 大于父容器宽度或正文过高时会溢出。
- 组件不管理"同时只显示一个弹窗"，多弹窗叠放时的顺序由调用方布局顺序决定。

## 示例：确认对话框

```kotlin
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import org.pcl_je.ui.components.Button
import org.pcl_je.ui.components.PclDialog

@Composable
fun ConfirmDialogDemo() {
    var visible by remember { mutableStateOf(false) }
    Box(modifier = Modifier.fillMaxSize()) {
        Button(
            onClick = { visible = true },
            width = 120.dp,
            height = 36.dp,
            text = "删除版本"
        )
        PclDialog(
            visible = visible,
            onDismissRequest = { visible = false },
            title = "确认删除",
            dismissOnBackdropClick = true,
            content = {
                Text(text = "删除后无法恢复，确定继续吗？", color = Color.White)
            },
            buttons = {
                Button(onClick = { visible = false }, width = 84.dp, height = 34.dp, text = "取消")
                Button(onClick = { visible = false }, width = 84.dp, height = 34.dp, text = "确定")
            }
        )
    }
}
```

## 相关入口

- [PclDialog.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclDialog.kt)
- [Button.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/Button.kt)
- [PclControlTokens.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/PclControlTokens.kt)
- [PclDatePicker 文档](PclDatePicker.md) / [PclTimePicker 文档](PclTimePicker.md) / [PclRadioButton 文档](PclRadioButton.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
