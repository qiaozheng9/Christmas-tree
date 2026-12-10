import wechatQrUrl from '../assets/wechat-qr.jpg';

/**
 * 微信公众号「关注回复口令解锁」静态门禁配置
 *
 * 修改口令方法：
 * 在终端执行 `npm run gen-code -- 你的新口令 --apply` 自动更新下方口令哈希，再运行 `npm run build`
 */
export const WECHAT_GATE_CONFIG = {
  // 是否开启公众号关注口令门禁（false 可临时关闭门禁，全部功能直接开放）
  enabled: true,

  // 微信公众号名称（显示在弹窗引导文案中）
  accountName: 'IoDH',

  // 引导访客在公众号内回复的关键词
  replyKeyword: '圣诞树',

  // 公众号二维码（已通过 Vite 自动内联打包进 dist/index.html，单文件直接部署即可显示）
  qrCodeUrl: wechatQrUrl,

  // 解锁后的免密有效期（天）；设为 0 表示永久记住
  unlockDays: 30,

  // 哈希盐值（需与 scripts/gen-gate-code.mjs 中的 SALT 保持一致）
  salt: 'LUMIERE_DOR_WECHAT_GATE_V1',

  // 有效口令的 SHA-256 哈希列表（支持同时配置多个有效口令，不区分大小写）
  // 当前内置口令：NOEL2026（可在公众号后台配置「圣诞树」自动回复此口令，或用 gen-code 替换）
  validCodeHashes: [
    'f9fda070e255fb34ac2798ad6f0932405a51f87df0b7abc2e3a7dcc38d6c7c84',
  ],
};
