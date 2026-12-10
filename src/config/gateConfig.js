/**
 * 微信公众号「关注回复口令解锁」静态门禁配置
 *
 * 【上线前只需修改这里 3 处】：
 * 1. 把 accountName 改成你的公众号名称
 * 2. 把你的公众号二维码图片命名为 wechat-qr.png，放到 public/ 目录（打包后或部署到服务器时与 index.html 同目录即可）
 * 3. 在终端执行 `npm run gen-code -- 你的新口令 --apply` 自动更新下方口令哈希，再运行 `npm run build`
 */
export const WECHAT_GATE_CONFIG = {
  // 是否开启公众号关注口令门禁（false 可临时关闭门禁，全部功能直接开放）
  enabled: true,

  // 你的微信公众号名称（显示在弹窗引导文案中）
  accountName: '你的公众号名称',

  // 引导访客在公众号内回复的关键词
  replyKeyword: '圣诞树',

  // 公众号二维码路径（默认读取与 index.html 同目录的 wechat-qr.png，找不到时显示优雅占位提示）
  qrCodeUrl: './wechat-qr.png',

  // 解锁后的免密有效期（天）；设为 0 表示永久记住
  unlockDays: 30,

  // 哈希盐值（需与 scripts/gen-gate-code.mjs 中的 SALT 保持一致）
  salt: 'LUMIERE_DOR_WECHAT_GATE_V1',

  // 有效口令的 SHA-256 哈希列表（支持同时配置多个有效口令，不区分大小写）
  // 当前默认测试口令：NOEL2026（上线前请用 `npm run gen-code -- 你的口令 --apply` 替换）
  validCodeHashes: [
    'f9fda070e255fb34ac2798ad6f0932405a51f87df0b7abc2e3a7dcc38d6c7c84',
  ],
};
