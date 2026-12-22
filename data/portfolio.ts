import type { CreatorProfile, PortfolioProject } from '~/types/portfolio'

export const CREATOR: CreatorProfile = {
  name: 'Hute',
  title: '空间交互设计师',
}

export const PORTFOLIO: readonly PortfolioProject[] = [
  {
    id: 'twin',
    demo: 'twin',
    shortTitle: '香港维港',
    category: '城市',
    title: '香港维多利亚港 · 城市数字孪生',
    kicker: 'Hong / Kong',
    summary: '点击楼体查看名称、高度与位置。滚轮缩放，拖动环绕，选择全景返回维港。',
    tags: ['webgl', 'iiot', 'realtime'],
    themePrimary: '#00F0FF',
    themeSecondary: '#7CFFF2',
    year: '2026',
    systemNotes:
      '模型由公开建筑轮廓与高程数据简化拉伸生成。航拍影像按视距加载，网络不可用时显示示意地形。幕墙及地标造型为程序模拟。高度为顶部与基底高程差，坐标为简化轮廓顶点均值，未命名楼宇显示本地编号。',
  },
  {
    id: 'bullion',
    demo: 'bullion',
    shortTitle: '金融交易终端',
    category: '金融',
    title: '贵金属与全球金融交易终端',
    kicker: 'Bullion / Book',
    summary: '黑金盘口。报价、深度和持仓压在同一焦平面，闪烁只留给成交。',
    tags: ['dark-gold', 'hft', 'fintech'],
    themePrimary: '#FFB800',
    themeSecondary: '#FFE7A3',
    year: '2026',
    systemNotes:
      '视觉语言是暗底、金线和高密度等宽数字。动效幅度被压到像素级，避免干扰读价。难点是高频刷新和可读性同时成立。',
  },
  {
    id: 'configurator',
    demo: 'configurator',
    shortTitle: '三维产品配置',
    category: '三维交互',
    title: '3D 多行业产品云端配置器',
    kicker: 'Form / Configure',
    summary: '在同一个三维空间里切换星核、磁场和螺旋。按住可分解粒子，拖动改变视角，松开后粒子重新聚合。',
    tags: ['render3d', 'ixd', 'fullstack'],
    themePrimary: '#7000FF',
    themeSecondary: '#C9A6FF',
    year: '2026',
    systemNotes: '每个光点都保留自己的轨道编号和随机种子。切换形态时，着色器逐帧改变轨迹，光点从原位飞向新的位置。',
  },
]
