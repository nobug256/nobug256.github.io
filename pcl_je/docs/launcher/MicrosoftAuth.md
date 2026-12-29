# 微软账号登录与离线账号

`org.pcl_je.launcherMc` 中的微软正版登录：设备码（Device Code）流程 → 微软令牌 → Xbox Live → XSTS → Minecraft 令牌 → 档案，以及离线账号辅助函数。

- 源码：[Launcher.kt](../../shared/src/commonMain/kotlin/org/pcl_je/launcherMc/Launcher.kt)（第六节、第七节）
- 启动入口：[Launcher.md](Launcher.md)
- 日志规范：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
- 返回 [启动器文档引导](README.md)

## 目录

1. [准备：Azure 应用 ID](#准备azure-应用-id)
2. [快速开始](#快速开始)
3. [设备码登录流程](#设备码登录流程)
4. [数据模型](#数据模型)
5. [API](#api)
6. [XSTS 错误码](#xsts-错误码)
7. [离线账号](#离线账号)
8. [日志与排查](#日志与排查)
9. [常见问题](#常见问题)

---

## 准备：Azure 应用 ID

登录需要一个 Azure 应用（公共客户端）ID，填在文件顶部的常量 `MICROSOFT_CLIENT_ID`：

```kotlin
const val MICROSOFT_CLIENT_ID: String = "REPLACE_WITH_YOUR_AZURE_CLIENT_ID"
```

1. 打开 [Azure 门户](https://portal.azure.com) → Microsoft Entra ID → 应用注册 → 新注册；
2. 账户类型选「仅个人 Microsoft 账户」或「任何组织目录中的账户和个人 Microsoft 账户」；
3. 平台选「移动和桌面应用程序」，勾选「允许公共客户端流」；
4. 把「应用程序(客户端) ID」填进 `MICROSOFT_CLIENT_ID`（也可以在调用时逐次传 `clientId`）。

> [!IMPORTANT]
> 默认值是占位符，未替换时第一次请求设备码就会失败（`WARN` / `MicrosoftAuthException`，HTTP 400 `invalid_client`）。

---

## 快速开始

```kotlin
import org.pcl_je.launcherMc.*

// 阻塞式登录：回调里把链接和用户代码展示给用户，然后轮询到授权完成
val account: MicrosoftAccount = loginMicrosoft { code ->
    println("打开 ${code.verificationUri} 并输入代码：${code.userCode}")
}

// 直接用登录结果启动
launchMcFromJson(
    versionsDir = versionsDir,
    libDir = File(gameRoot, "libraries"),
    jsonFile = versionFile,
    account = account
)

// 令牌过期后刷新（需要保存上次的 refreshToken）
val refreshed = refreshMicrosoftAccount(account.refreshToken)
```

> [!NOTE]
> `loginMicrosoft` 会阻塞当前线程（内部 `Thread.sleep` 轮询），在界面里请放到后台线程或协程中调用；`onDeviceCode` 回调在读线程上执行，只适合打印 / 更新状态，不要在里面做耗时操作。

---

## 设备码登录流程

| 步骤 | 请求 | 关键内容 |
| --- | --- | --- |
| 1. 申请设备码 | `POST https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode` | `client_id`、`scope=XboxLive.signin offline_access`；返回 `device_code`、`user_code`、`verification_uri`、`interval`、`expires_in` |
| 2. 轮询令牌 | `POST https://login.microsoftonline.com/consumers/oauth2/v2.0/token` | `grant_type=urn:ietf:params:oauth:grant-type:device_code`、`client_id`、`device_code`；`authorization_pending` 继续等、`slow_down` 间隔 +5 秒、`expired_token` / `authorization_declined` / `bad_verification_code` 直接抛异常 |
| 3. Xbox Live 认证 | `POST https://user.auth.xboxlive.com/user/authenticate` | `RpsTicket = "d=<微软 access_token>"`、`RelyingParty = "http://auth.xboxlive.com"`；取 `Token` 与 `DisplayClaims.xui[0].uhs` |
| 4. XSTS 授权 | `POST https://xsts.auth.xboxlive.com/xsts/authorize` | `SandboxId = "RETAIL"`、`UserTokens = [<XBL Token>]`、`RelyingParty = "rp://api.minecraftservices.com/"`；取 `Token`、`uhs`、`xid`（作为 `xuid`） |
| 5. Minecraft 登录 | `POST https://api.minecraftservices.com/authentication/login_with_xbox` | `identityToken = "XBL3.0 x=<uhs>;<XSTS Token>"`；返回 `access_token` 与 `expires_in`（通常 86400 秒） |
| 6. 获取档案 | `GET https://api.minecraftservices.com/minecraft/profile` | `Authorization: Bearer <Minecraft token>`；返回 `id`（UUID）与 `name`；404 表示该账号没有 Java 版 |

> [!TIP]
> 游戏用的是第 5 步的 **Minecraft 令牌**（`MicrosoftAccount.accessToken`），不是第 2 步的微软 `access_token`；后者只在步骤 3 内部用一次。

---

## 数据模型

```kotlin
data class MicrosoftDeviceCode(
    val deviceCode: String,        // 轮询用，不要展示给用户
    val userCode: String,          // 用户在浏览器里输入的代码
    val verificationUri: String,   // 浏览器打开地址
    val expiresInSeconds: Int,     // 设备码有效期
    val intervalSeconds: Int,      // 轮询间隔（秒）
    val message: String            // 微软返回的完整提示语，可直接打印
)

data class MicrosoftAccount(
    val accessToken: String,       // Minecraft 服务令牌
    val refreshToken: String,      // 微软 refresh_token，用于下次刷新
    val uuid: String,              // 档案 id（32 位十六进制，无短横线）
    val name: String,              // 玩家名
    val xuid: String = "",         // XSTS 的 xid
    val userType: String = "msa",
    val expiresAt: Long = 0L       // 令牌过期时间（毫秒时间戳）
) {
    fun isValid(now: Long = System.currentTimeMillis()): Boolean  // accessToken 非空且离过期还有 60 秒以上
}

class MicrosoftAuthException(
    message: String,
    val errorCode: String? = null, // 微软的 error 字段或 XSTS 的 XErr
    cause: Throwable? = null
) : RuntimeException(message, cause)
```

---

## API

```kotlin
fun requestMicrosoftDeviceCode(clientId: String = MICROSOFT_CLIENT_ID): MicrosoftDeviceCode

fun loginMicrosoft(
    clientId: String = MICROSOFT_CLIENT_ID,
    onDeviceCode: (MicrosoftDeviceCode) -> Unit = { println(it.message) },
    timeoutSeconds: Long = 900L
): MicrosoftAccount

fun refreshMicrosoftAccount(
    refreshToken: String,
    clientId: String = MICROSOFT_CLIENT_ID
): MicrosoftAccount

fun offlineUuid(playerName: String): String
```

| 函数 | 行为 |
| --- | --- |
| `requestMicrosoftDeviceCode` | 只做第一步，返回设备码信息；适合自己控制展示与轮询时机 |
| `loginMicrosoft` | 设备码 → 轮询 → 完整认证链，返回 `MicrosoftAccount`；总等待时间取 `min(timeoutSeconds, expires_in)`，超时抛 `MicrosoftAuthException`（`errorCode = "expired_token"`） |
| `refreshMicrosoftAccount` | 用 `refresh_token` 换新的微软令牌后重走 Xbox / Minecraft 认证链；响应里没有新的 `refresh_token` 时沿用传入值 |
| `offlineUuid` | 生成与官方一致的离线 v3 UUID（MD5(`OfflinePlayer:<name>`)） |

所有网络请求用 JDK 自带的 `HttpClient`：连接超时 15 秒、请求超时 20 秒；非 2xx 响应会把响应体一起写进异常消息和 `ERROR` 日志。

---

## XSTS 错误码

`xstsAuthorize` 遇到 401 时会读响应里的 `XErr`，映射成中文提示并放进 `MicrosoftAuthException.errorCode`：

| `XErr` | 含义 |
| --- | --- |
| `2148916233` | 该微软账号没有 Xbox 档案，需要先到 [xbox.com](https://www.xbox.com) 创建 |
| `2148916235` | 该微软账号所在地区不支持 Xbox Live |
| `2148916236` / `2148916237` | 需要完成年龄验证（xbox.com） |
| `2148916238` | 未成年人账号，需要家长同意 |
| 其他 | 原样返回 `XSTS 授权失败（HTTP xxx）：<响应体>` |

---

## 离线账号

不传 `account` 也不传 `accessToken` 时，`launchMcFromJson` 自动使用离线身份：

- `uuid` = `offlineUuid(playerName)`（未传 `uuid` 时）；
- `accessToken` = `"0"`；
- `userType` 默认 `"msa"`（也可自己传 `"legacy"`）。

```kotlin
launchMcFromJson(
    versionsDir = versionsDir,
    libDir = libsDir,
    jsonFile = jsonFile,
    playerName = "Steve"
)
```

> [!NOTE]
> 离线模式只能进单人游戏与离线服务器；进正版验证服需要第 5 步拿到的 Minecraft 令牌。

---

## 日志与排查

Logger 名 `Core`，流程关键节点都有日志：

| 级别 | 事件 | 示例片段 |
| --- | --- | --- |
| `INFO` | 请求设备码、等待授权、授权成功、登录成功、刷新令牌 | `Minecraft 正版登录成功 name=…，uuid=…，xuid=…` |
| `DEBUG` | 轮询间隔变化、令牌有效期、Xbox / XSTS / 档案结果 | `Xbox Live 认证成功 uhs=…`、`Minecraft 令牌获取成功 expires_in=86400` |
| `WARN` | 设备码登录超时 | `微软设备码登录超时 userCode=…` |
| `ERROR` | HTTP 失败、XSTS 授权失败、档案 404 | `Minecraft 档案 404：该账号未拥有 Java 版` |

排查顺序：看 `ERROR` 里的 HTTP 状态码与响应体 → 对照上表 XSTS 错误码 → 确认 `MICROSOFT_CLIENT_ID` 是否已替换、公共客户端流是否勾选。

---

## 常见问题

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `invalid_client` / HTTP 400 | `MICROSOFT_CLIENT_ID` 还是占位符，或应用没开公共客户端流 | 替换常量并按「准备」重新配置应用 |
| 一直停在 `authorization_pending` | 用户还没在浏览器完成授权 | 把 `code.message` 完整展示给用户；超时会自动抛异常 |
| `slow_down` | 轮询太快 | 启动器会自动把间隔加 5 秒，无需处理 |
| `expired_token` | 设备码过期或超过 `timeoutSeconds` | 重新调用 `loginMicrosoft` |
| `XErr = 2148916233` | 新账号没有 Xbox 档案 | 用该账号登录一次 xbox.com 创建档案 |
| `NOT_ENTITLED` / 档案 404 | 该微软账号没有购买 Minecraft Java 版 | 换有 Java 版的账号 |
| 刷新后还是 401 | 刷新令牌已失效，或被别处刷新覆盖 | 重新走 `loginMicrosoft` |
| 登录后启动进服提示未认证 | 用了旧的 `accessToken`，或把微软 `access_token` 当成了 Minecraft 令牌 | 用 `MicrosoftAccount.accessToken`（第 5 步的令牌），并在 `isValid()` 为 false 时刷新 |

## 相关

- 启动入口：[Launcher.md](Launcher.md)
- 版本与设置：[Versions.md](Versions.md)
- 日志与异常：[Log4jAndErrors](../plugin/components/Log4jAndErrors.md)
