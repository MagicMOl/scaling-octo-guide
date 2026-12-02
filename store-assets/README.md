# 商店素材清单

生成时间：2026-12-02
生成脚本：`tools/make-icon-ios.py`、`tools/make-store-assets.mjs`

---

## 一、图标

| 文件 | 尺寸 | 说明 |
|---|---|---|
| `store-assets/ios/icon-1024.png` | 1024×1024 | iOS App Store 用，**直角、RGB 无透明** |
| `design-demos/icons/icon-512.png` | 512×512 | Android / PWA |
| `design-demos/icons/icon-192.png` | 192×192 | Android 自适应 / PWA |

iOS 要求：正方形、无圆角、无 alpha 通道。已按此生成（`Image.new('RGB')`，不带 alpha）。

---

## 二、截图

四套，每套 7 张（按用户流程顺序）：

| 目录 | 尺寸 | 用途 |
|---|---|---|
| `store-assets/ios-6.7-1290x2796/` | 1290×2796 | App Store 6.7 英寸（必需） |
| `store-assets/ios-6.5-1242x2688/` | 1242×2688 | App Store 6.5 英寸（可选兼容） |
| `store-assets/android-1080x1920/` | 1080×1920 | Google Play / 应用宝 / 华为 / 小米 |
| `store-assets/ios-6.7-1290x2796-en/` | 1290×2796 | 英文版（同一尺寸） |

每套 7 张对应：

| 序号 | 画面 | 标题 | 副标题 |
|---|---|---|---|
| 01 | 封面 | 把「想做」变成「在做」 | 记录想法，判断值不值得做，再拆成能开工的清单 |
| 02 | 灵感库 | 随手记一句 | 想到什么写什么，之后随时可以判断 |
| 03 | 立项 | 三个问题，把想法说清楚 | 给出两版方案与评审意见 |
| 04 | 团队 | 谁来做，先算清楚 | AI 承担什么，还需要招谁 |
| 05 | 启动资金预估 | 要投多少，市场什么行情 | 一次性投入、每月固定、同类定价参考 |
| 06 | 开工清单 | 买什么，买哪家 | 软件与硬件清单一次列全 |
| 07 | 确认清单 | 什么时候到，谁发货 | 比商家、看交付、跟踪物流 |

**注意**：第 5 张涉及金额。App Store 审核对「金融」类内容敏感，但本页是成本参考且页面自带「不涉及资金往来、不构成投资建议」声明。若遇到审核质疑，可直接删除第 5 张（保留 6 张即可，商店最低要求 3 张）。

---

## 三、重新生成

### 图标

```powershell
python tools/make-icon-ios.py
```

### 截图

```powershell
node tools/make-store-assets.mjs
```

前提：`softcopyright-output/shots-v2/` 里已有最新截图（由 `tools/shot-manual-v2.mjs` 生成）。

---

## 四、各平台额外要求

| 平台 | 要求 | 状态 |
|---|---|---|
| App Store | 6.7 寸至少 1 张，最多 10 张 | ✅ 7 张 |
| Google Play | 至少 2 张，最长边 ≤ 3840 | ✅ 7 张 |
| 应用宝 | 1080×1920 竖图 | ✅ |
| 华为应用市场 | 竖图，建议 1080×1920 | ✅ |
| 小米应用商店 | 1080×1920 | ✅ |
| 特色图形（Google Play） | 1024×500 | ✅ store-assets/google-play/feature-1024x500.png |

---

## 五、待补

- 商店预览视频（可选）
