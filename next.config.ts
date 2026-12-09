import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  // 启用缓存组件 (包含 PPR 功能) - 这是导致问题的关键配置
  // 在 Next.js 16 中，PPR 已合并到 cacheComponents
  cacheComponents: true,

  async rewrites() {
    return [
      {
        source: '/rewrite',
        destination: '/',
      },
    ]
  },
}

export default nextConfig
