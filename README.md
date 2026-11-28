# FKdouyu

FKdouyu 是基于小淳的 [douyuEx](https://github.com/qianjiachun/douyuEx) 维护的斗鱼直播间增强脚本。

## 安装与更新

1. 安装 [Tampermonkey](https://www.tampermonkey.net/)。
2. 下载本版本的 [fkdouyu.user.js](dist/fkdouyu.user.js)。在 Tampermonkey 管理面板中新建脚本，将文件内容完整粘贴到编辑器并保存。
3. 如果已安装 DouyuEx，先在 Tampermonkey 中停用它，再刷新斗鱼直播间。点击播放器底部或礼物栏旁的 FKdouyu 图标可打开工具。
4. 更新时，在 Tampermonkey 中打开已安装的 FKdouyu，用新版文件内容覆盖并保存。

同一浏览器中的直播间设置和本地弹幕收藏可继续使用。账号列表保存在各脚本自己的 Tampermonkey 存储中，可在 FKdouyu 中重新添加。

版本变更见 [更新日志](CHANGELOG.md)。

## 构建

构建需要 Node.js 20.19 或更新版本。

```sh
npm ci
npm run build
npm test
```

`dist/fkdouyu.user.js` 用于安装，`dist/fkdouyu.js` 用于调试。两个文件都由 `src/main.js` 中的版本号生成，并包含所需的库与许可证。

遇到问题时，可在 [FKdouyu Issues](https://github.com/spball/FKdouyu/issues) 提供脚本版本、浏览器版本、直播间和复现步骤。
