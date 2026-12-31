# ScrollBox（带自定义滚动条的滚动容器）

源码：[ScrollBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/ScrollBox.kt)

以 `Box` 为基底的可垂直滚动容器，内容区使用 Compose 的 `verticalScroll`，右侧绘制自定义滚动条。支持悬停/按压颜色反馈、拖动滑块、点击轨道跳转与滚轮滚动；滚动条会根据容器尺寸和内容高度自动渐显/渐隐。

## 签名

```kotlin
@Composable
fun ScrollBox(
    modifier: Modifier = Modifier,
    state: ScrollState = rememberScrollState(),
    contentPadding: PaddingValues = PaddingValues(0.dp),
    scrollbarColor: Color = PclControlPalette.accent,
    scrollbarWidth: Dp = 4.dp,
    scrollbarMargin: Dp = 2.dp,
    scrollbarMinHeight: Dp = 24.dp,
    scrollbarHitPadding: Dp = 6.dp,
    scrollbarFadeMillis: Int = 180,
    content: @Composable BoxScope.() -> Unit
)
```

## 参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `modifier` | `Modifier` | 作用于外层 `Box`，尺寸由调用方决定 |
| `state` | `rememberScrollState()` | 滚动状态，可外部传入以读取或控制滚动位置 |
| `contentPadding` | `PaddingValues(0.dp)` | 内容区内边距 |
| `scrollbarColor` | `PclControlPalette.accent` | 滚动条基础色，默认主题强调色 |
| `scrollbarWidth` | `4.dp` | 滑块绘制宽度 |
| `scrollbarMargin` | `2.dp` | 滑块距离容器上、下、右边缘的间距 |
| `scrollbarMinHeight` | `24.dp` | 滑块最小高度 |
| `scrollbarHitPadding` | `6.dp` | 滑块可交互区域向左右额外扩展的宽度，让细滚动条更容易悬停与拖动 |
| `scrollbarFadeMillis` | `180` | 滚动条显示/隐藏的渐变动画时长（毫秒） |
| `content` | 必填 | 滚动内容，作用域为 `BoxScope`；列表项可用 `RippleBox` / `RippleListItem` 包裹获得反馈 |

## 行为说明

### 布局与滚动

- 外层 `Box` 通过 `onSizeChanged` 记录视口高度；内层 `Box` 使用 `fillMaxSize().verticalScroll(state).padding(contentPadding)` 承载内容。
- 滚动条绘制在右侧的 `Canvas` 中，画布宽度为 `scrollbarWidth + scrollbarHitPadding * 2`，高度撑满容器，位于内容之上。
- 滑块高度按 `viewportHeight / (viewportHeight + state.maxValue)` 计算，并限制在 `scrollbarMinHeight`（不超过轨道高度）与轨道高度之间；滑块位置按 `state.value / state.maxValue` 在轨道剩余可移动距离内线性插值。
- 容器尺寸变化或内容高度变化时，`state.maxValue` 与视口高度同步更新，滑块几何随每次绘制即时重算。

### 自动显示/隐藏与渐变动画

- `canScroll = state.maxValue > 0 && viewportSize.height > 0`。当内容可滚动时目标可见度为 `1f`，内容不再溢出或尚未完成测量时为 `0f`。
- 可见度通过 `animateFloatAsState(..., tween(scrollbarFadeMillis))` 过渡：内容溢出被消除（例如窗口或容器变高）时滚动条渐隐，重新溢出时渐显，不再瞬时移除/出现。
- 可见度以乘法叠加到滑块颜色的 alpha 上绘制（`thumbColor.copy(alpha = thumbColor.alpha * visibility)`）；可见度为 0 时不绘制滑块。
- 隐藏期间不响应指针事件：只有 `canScroll = true` 时才通过 `Modifier.then(...)` 给 `Canvas` 挂载 `pointerInput`；`canScroll = false` 时不挂载指针输入修饰符，不会拦截下层内容区域的滚轮/点击事件。
- 滚动条 `Canvas` 始终保留在组合中，不会因 `maxValue == 0` 被移除；同时 `LaunchedEffect(canScroll)` 在 `canScroll` 变为 `false` 时重置 `scrollbarHovered` 与 `scrollbarPressed`，修复了悬停或拖拽期间内容变得无需滚动时交互状态残留、下次出现时颜色错误的问题。

### 颜色状态

滑块颜色通过 `animateColorAsState(..., tween(120))` 在以下状态间平滑过渡：

| 状态 | 颜色 |
| --- | --- |
| 非悬停 | `scrollbarColor.copy(alpha = 0.5f)` |
| 悬停 | `scrollbarColor.copy(alpha = 0.8f)` |
| 按压/拖拽 | `scrollbarColor.lighten(0.2f).copy(alpha = 1f)` |

滑块的位置、高度与宽度没有额外动画：拖动跟手，滚轮滚动与尺寸变化时几何即时更新。

### 鼠标交互

- **悬停**：指针进入画布触发 `Enter` → 悬停态；离开触发 `Exit` → 恢复默认态。
- **点击轨道**：按下位置不在滑块上且滑块有可移动距离时，按指针纵向位置换算目标滚动值并 `scrollTo`（使滑块中心对齐指针），同时进入按压态。
- **拖动滑块**：按住后移动的纵向增量按 `dragY * state.maxValue / travel` 转为原始滚动增量（`dispatchRawDelta`），拖动期间保持按压态。
- **滚轮**：在滚动条区域内滚轮仍可滚动内容，换算为 `-delta * (viewportHeight / 20f)` 后 `dispatchRawDelta`，与 Compose Desktop 在 Windows 上的默认滚轮换算保持一致。
- 交互事件会消费对应指针变化，避免点击滚动条时穿透到下层内容。

## 示例：版本列表

```kotlin
ScrollBox(
    modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp),
    scrollbarColor = PclControlPalette.accent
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
```

## 相关入口

- [RippleBox.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/ui/components/RippleBox.kt)
- [CollapsibleRippleBox 文档](CollapsibleRippleBox.md)
- [UI 组件文档](../README.md)
- [文档索引](../../README.md)
