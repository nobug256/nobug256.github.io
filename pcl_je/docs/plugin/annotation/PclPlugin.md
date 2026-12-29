# `@PclPlugin`

声明一个插件入口类。入口类必须实现 `Plugin` 接口并提供无参构造，加载器会反射实例化它，并在加载阶段调用生命周期方法。

- 源码：[PclAnnotations.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/PclAnnotations.kt)（注解）、[Plugin.kt](../../../shared/src/commonMain/kotlin/org/pcl_je/plugin/Plugin.kt)（接口）
- 生命周期详情：[PluginManager](../components/PluginManager.md)

## 注解定义

```kotlin
@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class PclPlugin(
    val id: String,
    val name: String = "",
    val version: String = "1.0.0",
    val description: String = "",
    val order: Int = 0,
    val enabled: Boolean = true
)
```

## 参数

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `String` | 必填 | 全局唯一插件 ID，建议 `作者:插件名` 形式；贡献注解的 `plugin` 用它建立归属。不能为空白（否则加载报错） |
| `name` | `String` | `""` | 显示名称；留空时加载器用 `id` 作为名称 |
| `version` | `String` | `"1.0.0"` | 版本号 |
| `description` | `String` | `""` | 描述 |
| `order` | `Int` | `0` | 加载顺序：越小越早 `onLoad`/`onEnable`；`shutdown` 时越大越早 `onDisable` |
| `enabled` | `Boolean` | `true` | 设为 `false` 时不注册、不启用（等效于把该 `id` 写入配置 `disabledPlugins`） |

## 必须实现的接口

```kotlin
interface Plugin {
    fun onLoad(context: PluginContext) {}
    fun onEnable() {}
    fun onDisable() {}
}
```

三个方法都有默认空实现；参见 [PluginManager](../components/PluginManager.md) 了解 `PluginContext`。日志统一使用 Apache Log4j（格式见 [Log4jAndErrors](../components/Log4jAndErrors.md#log4j-日志规范)），`PluginContext.logger`（`PluginLogger`）已弃用。

### 示例：最小插件

```kotlin
package com.example.demo

import org.pcl_je.plugin.PclPlugin
import org.pcl_je.plugin.Plugin

@PclPlugin(
    id = "com.example:demo",
    name = "Demo 插件",
    version = "1.0.0",
    description = "演示页面、侧边栏与标题栏"
)
class DemoPlugin : Plugin
```

### 示例：完整生命周期与日志

```kotlin
package com.example.demo

import org.apache.logging.log4j.LogManager
import org.apache.logging.log4j.Logger
import org.pcl_je.plugin.PclPlugin
import org.pcl_je.plugin.Plugin
import org.pcl_je.plugin.PluginContext

@PclPlugin(
    id = "com.example:lifecycle",
    name = "生命周期示例",
    version = "1.0.0",
    order = 10
)
class LifecyclePlugin : Plugin {
    // $name 用插件显示名；宿主 / 核心统一用 "Core"
    private val logger: Logger = LogManager.getLogger("生命周期示例")

    override fun onLoad(context: PluginContext) {
        logger.info("loaded, dataDirectory=${context.dataDirectory}")
        // 如需在代码中注册贡献点，可在这里使用 context.registries
        // context.registries.pages.register(...)
    }

    override fun onEnable() {
        logger.info("enabled")
    }

    override fun onDisable() {
        logger.info("disabled")
    }
}

// 输出形如：
// @生命周期示例 [LifecyclePlugin.onLoad:9 INFO](2026-12-26 13:52:05'214) loaded, dataDirectory=...
```

### 示例：带 `enabled` 开关的插件

```kotlin
@PclPlugin(id = "com.example:experimental", name = "实验功能", enabled = false)
class ExperimentalPlugin : Plugin {
    override fun onLoad(context: PluginContext) {
        // 不会被执行：注解 enabled = false 时加载器直接跳过该插件
    }
}
```

> [!NOTE]
> `@PclPlugin` 只标在**插件入口类**上。页面、侧边栏、标题栏、按钮类只标各自的注解，并通过 `plugin = "com.example:demo"` 归属到插件；贡献类不需要实现 `Plugin`。

## 行为说明

| 主题 | 规则 |
| --- | --- |
| 注册 | 加载器扫描候选类，发现 `@PclPlugin` 且 `enabled` 且未被 `disabledPlugins` 列入时，新建实例并注册到 `PluginManager` |
| 生命周期 | `loadAll()` 按 `order` 升序：`onLoad(context)` → `onEnable()`；`shutdown()` 按 `order` 降序：`onDisable()` |
| 异常 | 生命周期抛异常时该插件状态变为 `FAILED`，`Core` 记录 `ERROR` 日志 `failed to enable <id>: <message>`；`failOnError = true` 时抛出 |
| 归属校验 | 贡献类的 `plugin` 必须等于某个已注册插件的 `id`；插件被禁用后其贡献类会被跳过 |
| `name` | 留空时 `PluginMetadata.name` 用 `id` |
| 源 | `PluginInfo.source` 是类全限定名 |

> [!IMPORTANT]
> 插件类必须 **实现 `Plugin` 接口**；标注了 `@PclPlugin` 但没有实现的类会让加载器报告 `@PclPlugin class <类名> must implement org.pcl_je.plugin.Plugin`（`failOnError = false` 时仅记录日志并跳过）。

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 插件没有出现在 `loaded.plugins` | `enabled = false`、`disabledPlugins` 包含该 id，或不在扫描包内 | 检查注解与配置；确认 `scanPackages` 包含插件包 |
| `@Core` 日志出现 `skipped disabled plugin` | 插件被禁用 | 修改注解或配置 |
| `@Core` 日志出现 `failed to instantiate` | 缺少无参构造，或用匿名/内部类 | 提供可访问的无参构造 |
| 生命周期回调不执行 | 加载前就抛异常，或 `failOnError` 中止 | 查看 `@Core` 的 `failed` 日志 |

## 相关

- 生命周期与管理器：[PluginManager](../components/PluginManager.md)
- 配置（`disabledPlugins`、`failOnError`）：[PluginConfigLoader](../components/PluginConfigLoader.md)
- 加载流程：[PluginLoader](../components/PluginLoader.md)
- 页面：[PclPage](PclPage.md) · 侧边栏：[PclSidebar](PclSidebar.md) · 标题栏：[PclTitleBar](PclTitleBar.md) · 按钮：[PclTitleBarButton](PclTitleBarButton.md)
- 返回 [注解目录](README.md) · [插件文档引导](../README.md) · [文档索引](../../README.md)
