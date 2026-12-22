# three-city

干净的 Nuxt 3 静态站。业务页面已清空。

```bash
npm install
npm run dev      # http://localhost:3111
npm run deploy   # 需要 deploy.env，见 deploy/README.md
```

## 添加作品

在 `data/portfolio.ts` 的 `PORTFOLIO` 数组中加一条记录。展厅、上一件、下一件和索引都按数组顺序排列。首项是默认作品。修改后重新构建静态站。

```ts
{
  id: 'tide-atlas',
  title: '潮汐数据地图',
  shortTitle: '潮汐地图',
  category: '数据可视化',
  kicker: 'Tide / Atlas',
  summary: '沿时间轴查看海岸潮位的变化。',
  tags: ['realtime', 'webgl'],
  themePrimary: '#38aadc',
  themeSecondary: '#b1ebff',
  year: '2026',
  systemNotes: '不同高度的光带代表各站点的潮位。',
  href: 'https://example.com/tide-atlas',
},
```

- `id` 必须唯一且稳定。分享详情用 `/?work=tide-atlas`，定位光门用 `/?orbit=tide-atlas`。调整顺序不会改变链接。
- `shortTitle` 和 `category` 可省略，默认显示完整标题并归到「其他」。分类来自数据，索引每页 8 条。标签取值见 `types/portfolio.ts`。
- `href` 可省略。示例地址需要替换成实际作品地址。外链只在点击「打开项目」时打开。
- 默认由 ID 生成动态封面，详情显示简介和设计手记。仅复用现有交互演示时填写 `demo`，可选 `twin`、`bullion`、`configurator`。专属新场景仍需开发。
