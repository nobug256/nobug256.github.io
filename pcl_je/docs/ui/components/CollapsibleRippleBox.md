# CollapsibleRippleBox（可折叠 RippleBox）

源码：[CollapsibleRippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/CollapsibleRippleBox.kt)

可折叠容器：整个面板（标题栏与展开内容）由一个 [RippleBox](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt) 包裹，点击面板切换展开/折叠。折叠时箭头朝下，展开时箭头旋转 180° 朝上；内容区域使用垂直展开/收起与淡入淡出动画，悬停扩散覆盖整块面板并随展开尺寸放大，点击水波纹默认关闭。

## 签名

```kotlin
enum class CollapsibleRippleBoxArrowPosition {
    LEFT,
    RIGHT
}

@Composable
fun CollapsibleRippleBox(
    title: String,
    modifier: Modifier = Modifier,
    initiallyExpanded: Boolean = false,
    onExpandedChange: (Boolean) -> Unit = {},

    arrowPosition: CollapsibleRippleBoxArrowPosition = CollapsibleRippleBoxArrowPosition.RIGHT,
    arrowColor: Color = PclControlPalette.accent,
    arrowSize: Dp = 16.dp,
    arrowRotationMillis: Int = 180,

    titleColor: Color = PclControlPalette.accent,
    titleFontSize: TextUnit = 13.sp,
    titleFontWeight: FontWeight = FontWeight.SemiBold,
    titleMaxLines: Int = 1,

    backgroundColor: Color = PclControlPalette.surfaceRaised,
    borderColor: Color = PclControlPalette.accent.copy(alpha = 0.4f),
    borderWidth: Dp = 1.dp,
    shape: Shape = RoundedCornerShape(10.dp),

    headerHeight: Dp = 38.dp,
    headerHorizontalPadding: Dp = 12.dp,
    titleArrowSpacing: Dp = 8.dp,
    headerHoverColor: Color = longMaoBlue.copy(alpha = 0.08f),
    headerPressColor: Color = Color.White.copy(alpha = 0.16f),

    contentPadding: PaddingValues = PaddingValues(start = 8.dp, end = 8.dp, top = 4.dp, bottom = 8.dp),
    expandAnimationMillis: Int = 200,

    content: @Composable ColumnScope.() -> Unit = {}
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `title` | 必填 | 标题文本；超出 `titleMaxLines` 时显示省略号 |
| `modifier` | `Modifier` | 作用于整个组件外框 |
| `initiallyExpanded` | `false` | 初始是否展开；仅在首次组合时读取 |
| `onExpandedChange` | `{}` | 切换展开状态后的回调，参数为切换后的状态 |
| `arrowPosition` | `CollapsibleRippleBoxArrowPosition.RIGHT` | 箭头位置：`LEFT` 或 `RIGHT` |
| `arrowColor` | `PclControlPalette.accent` | 箭头颜色 |
| `arrowSize` | `16.dp` | 箭头尺寸 |
| `arrowRotationMillis` | `180` | 箭头旋转动画时长（毫秒） |
| `titleColor` | `PclControlPalette.accent` | 标题颜色 |
| `titleFontSize` | `13.sp` | 标题字号 |
| `titleFontWeight` | `FontWeight.SemiBold` | 标题字重 |
| `titleMaxLines` | `1` | 标题最大行数 |
| `backgroundColor` | `PclControlPalette.surfaceRaised` | 外框背景色 |
| `borderColor` | `PclControlPalette.accent.copy(alpha = 0.4f)` | 外框边框颜色 |
| `borderWidth` | `1.dp` | 外框边框宽度 |
| `shape` | `RoundedCornerShape(10.dp)` | 外框形状，同时裁剪整块面板的水波纹与内容区域 |
| `headerHeight` | `38.dp` | 标题栏高度 |
| `headerHorizontalPadding` | `12.dp` | 标题栏左右内边距 |
| `titleArrowSpacing` | `8.dp` | 标题与箭头之间的间距 |
| `headerHoverColor` | `longMaoBlue.copy(alpha = 0.08f)` | 整块面板的悬停扩散颜色 |
| `headerPressColor` | `Color.White.copy(alpha = 0.16f)` | 整块面板的按压水波纹颜色 |
| `contentPadding` | `PaddingValues(start = 8.dp, end = 8.dp, top = 4.dp, bottom = 8.dp)` | 展开内容区域的内边距 |
| `expandAnimationMillis` | `200` | 内容展开/收起动画时长（毫秒） |
| `content` | `{}` | 展开后显示的内容，作用域为 `ColumnScope` |

## 行为说明

- 整个面板（标题栏 + 展开内容）包在一个 `RippleBox` 中，由它负责背景色、边框、圆角裁剪以及悬停扩散；因此悬停动画背景覆盖整个面板，而不只覆盖标题栏。内层 `RippleBox` 传入 `borderHoverColor = longMaoBlue.lighten(0.05f)`、`disableClickAnimation = true`（点击水波纹关闭，点击回调仍然生效）。
- `RippleBox` 的尺寸随展开内容一起增大，展开后悬停扩散圆按整块面板的尺寸计算半径；内部内容仍可放置 `RippleListItem` 等自带点击反馈的子项，点击子项由子项消费，父级 `RippleBox` 不会误切换展开状态。
- 点击面板任意非交互区域切换展开/折叠，并触发 `onExpandedChange`；标题栏只是面板内固定的 `fillMaxWidth().height(headerHeight)` 的 `Row`。
- 箭头用 `animateFloatAsState` 在 `0f`（朝下，折叠）与 `180f`（朝上，展开）之间旋转，时长由 `arrowRotationMillis` 控制。
- 内容区域用 `AnimatedVisibility` 包裹，`expandVertically` / `shrinkVertically` 与 `fadeIn` / `fadeOut` 使用同一时长 `expandAnimationMillis`。
- 展开状态由组件内部 `remember` 持有；需要感知切换时使用 `onExpandedChange`。若需要外部完全受控，请在调用方用 key 重建或等待后续扩展受控重载。
- 内容高度超过可用空间时不会自动滚动；可在 `content` 中放入 [ScrollBox](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/ScrollBox.kt) 并限制高度。

## 示例：可滚动的版本列表

```kotlin
CollapsibleRippleBox(
    title = "正式版 (${versions.size})",
    initiallyExpanded = true,
    modifier = Modifier.fillMaxWidth()
) {
    ScrollBox(
        modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp)
    ) {
        Column {
            versions.forEach { version ->
                RippleListItem(
                    title = version.id,
                    subtitle = version.releaseTime,
                    onClick = { onSelect(version.id) },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}
```

## 相关入口

- [RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt)
- [ScrollBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/ScrollBox.kt)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
