/**
 * @FilePath: /src/data/gradients.ts
 * @Description: 顶部栏随机渐变色库（精选自交流用临时文件/渐变.js）
 * @Author: 大橘
 * @Date: 2026-07-06
 * @LastEditors: 大橘
 * @LastEditTime: 2026-07-06
 */

/** 渐变色定义 */
export interface Gradient {
  id: string           // 唯一标识
  css: string          // CSS 渐变值
}

/**
 * 精选渐变色列表（适合作为顶部栏背景，颜色深度适中，浅色文字可读）
 * 来源：交流用临时文件/渐变.js，筛选掉过浅的颜色
 */
export const gradients: Gradient[] = [
  // 红色系
  { id: 'sunset-red', css: 'linear-gradient(135deg, #ff6b6b 0%, #ff8e53 50%, #ff6b6b 100%)' },
  { id: 'fire-flame', css: 'linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)' },
  { id: 'wine-velvet', css: 'linear-gradient(135deg, #8B0000 0%, #CD5C5C 50%, #FF6347 100%)' },
  // 橙色系
  { id: 'autumn-leaves', css: 'linear-gradient(135deg, #FFB347 0%, #FF8C42 50%, #FF6347 100%)' },
  { id: 'amber-glow', css: 'linear-gradient(135deg, #FFBF00 0%, #FF7F00 50%, #FF4500 100%)' },
  { id: 'mandarin-splash', css: 'linear-gradient(135deg, #FF4500 0%, #FFB84D 100%)' },
  // 黄色系
  { id: 'golden-hour', css: 'linear-gradient(135deg, #ffd89b 0%, #19547b 100%)' },
  { id: 'honey-amber', css: 'linear-gradient(135deg, #FFC107 0%, #FF8F00 100%)' },
  // 绿色系
  { id: 'forest-green', css: 'linear-gradient(135deg, #56ab2f 0%, #a8e6cf 100%)' },
  { id: 'mint-fresh', css: 'linear-gradient(135deg, #00b09b 0%, #96c93d 100%)' },
  { id: 'arctic-moss', css: 'linear-gradient(135deg, #2E8B57 0%, #66CDAA 100%)' },
  // 蓝色系
  { id: 'ocean-blue', css: 'linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)' },
  { id: 'deep-blue', css: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { id: 'arctic-frost', css: 'linear-gradient(135deg, #1E3C72 0%, #2A5298 100%)' },
  { id: 'navy-depths', css: 'linear-gradient(135deg, #191970 0%, #4169E1 50%, #6495ED 100%)' },
  { id: 'electric-blue', css: 'linear-gradient(135deg, #0080FF 0%, #00FFFF 100%)' },
  // 紫色系
  { id: 'purple-paradise', css: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { id: 'royal-amethyst', css: 'linear-gradient(135deg, #9932CC 0%, #DA70D6 100%)' },
  { id: 'violet-storm', css: 'linear-gradient(135deg, #8A2BE2 0%, #9370DB 50%, #DDA0DD 100%)' },
  { id: 'mystic-purple', css: 'linear-gradient(135deg, #4B0082 0%, #8B008B 100%)' },
  { id: 'orchid-bloom', css: 'linear-gradient(135deg, #BA55D3 0%, #DDA0DD 100%)' },
  // 粉色系
  { id: 'bubblegum-pop', css: 'linear-gradient(135deg, #FF69B4 0%, #FFB6C1 100%)' },
  { id: 'fuchsia-energy', css: 'linear-gradient(135deg, #FF1493 0%, #FF69B4 100%)' },
  { id: 'magenta-dream', css: 'linear-gradient(135deg, #FF00FF 0%, #FF69B4 100%)' },
  // 灰色系
  { id: 'storm-clouds', css: 'linear-gradient(135deg, #bdc3c7 0%, #2c3e50 100%)' },
  { id: 'charcoal-fade', css: 'linear-gradient(135deg, #36454F 0%, #708090 100%)' },
  { id: 'gunmetal-shadow', css: 'linear-gradient(135deg, #2C3539 0%, #4F4F4F 100%)' },
  // 多色系
  { id: 'cosmic-fusion', css: 'linear-gradient(135deg, #fc466b 0%, #3f5efb 100%)' },
  { id: 'neon-nights', css: 'linear-gradient(135deg, #FF006E 0%, #8338EC 50%, #3A86FF 100%)' },
  { id: 'aurora-borealis', css: 'linear-gradient(135deg, #00C9FF 0%, #92FE9D 50%, #FF006E 100%)' },
  { id: 'galaxy-burst', css: 'linear-gradient(135deg, #8B00FF 0%, #FF1493 33%, #00BFFF 66%, #00FF7F 100%)' },
]

/** 随机获取一个渐变色 */
export function randomGradient(): Gradient {
  return gradients[Math.floor(Math.random() * gradients.length)]
}
