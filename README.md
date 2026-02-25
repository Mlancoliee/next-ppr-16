# Next.js 16 PPR 问题复现项目

本项目用于复现 Next.js 16 + PPR (Partial Pre-rendering / cacheComponents) 模式在 EdgeOne Pages 上部署时遇到的 "Connection closed" 错误。

## 问题描述

用户在 EdgeOne Pages 上部署 Next.js 16 项目后，浏览器控制台报错：

```
Uncaught (in promise) Error: Connection closed.
    at el (50-0c7876ac25961447.js:1:58837)
    at t (50-0c7876ac25961447.js:1:59192)
```

## 根因分析

### Next.js 16 PPR 模式的变化

1. **静态 HTML 不再包含完整的 RSC payload**
   - 在 Next.js 15 及之前，静态页面的 `index.html` 包含内嵌的 RSC 数据（`self.__next_f.push([...])`）
   - 在 Next.js 16 PPR 模式下，`index.html` 只包含静态 shell

2. **RSC 数据分离到 segments 目录**
   ```
   .next/server/app/
   ├── index.html              # 只有静态 shell (~3KB)
   ├── index.prefetch.rsc      # 用于 prefetch
   ├── index.meta
   └── index.segments/         # PPR 分段数据
       ├── _full.segment.rsc   # 完整 RSC payload
       ├── __PAGE__.segment.rsc
       ├── _head.segment.rsc
       ├── _index.segment.rsc
       └── _tree.segment.rsc
   ```

3. **不再生成 `index.rsc` 文件**
   - 完整的 RSC 响应需要服务端动态组装

### 当前部署架构的问题

1. **路由配置**：`preferStatic: true` 导致请求优先匹配静态资源
2. **RSC 请求处理**：
   - 客户端发送带 `RSC: 1` 头的请求
   - 该请求被路由到静态存储
   - 静态存储找不到 `index.rsc` 文件，返回 404
   - 客户端收到错误响应，触发 "Connection closed"

## 复现步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 本地开发（正常工作）

```bash
npm run dev
```

访问 http://localhost:3000，页面正常显示。

### 3. 构建项目

```bash
npm run build
```

检查构建产物：

```bash
# 查看 index.html 大小（应该很小，~3KB）
wc -c .next/server/app/index.html

# 查看是否有 index.rsc（PPR 模式下不存在）
ls -la .next/server/app/index.rsc

# 查看 segments 目录
ls -la .next/server/app/index.segments/

# 查看 prerender-manifest.json
cat .next/prerender-manifest.json | grep -A 10 '"/"'
```

### 4. 部署到 EdgeOne Pages

```bash
tef deploy
```

### 5. 验证问题

访问部署后的页面，打开浏览器开发者工具：

1. **Console 面板**：查看 "Connection closed" 错误
2. **Network 面板**：
   - 找到带 `RSC: 1` 头的请求
   - 该请求应该返回 404 或不完整的响应

## 解决方案

### 方案 1：平台侧适配

1. **路由规则**：对于带 `RSC: 1` 头的请求，即使 `preferStatic: true`，也应路由到 SSR Function
2. **SSR Function**：需要能正确处理 PPR 模式的 RSC 请求，从 `.segments/` 目录读取数据

### 方案 2：项目侧配置

关闭 PPR 模式（但会失去 PPR 带来的性能优化）：

```typescript
// next.config.ts
const nextConfig: NextConfig = {
  output: 'standalone',
  cacheComponents: false,  // 关闭 PPR（在 Next.js 16 中 PPR 已合并到 cacheComponents）
}
```

## 关键文件说明

| 文件 | 说明 |
|------|------|
| `index.html` | 静态 shell，不包含 RSC payload |
| `index.prefetch.rsc` | 用于 prefetch/导航的 RSC 数据 |
| `index.segments/_full.segment.rsc` | 完整的 RSC payload |
| `prerender-manifest.json` | 包含 `renderingMode: "PARTIALLY_STATIC"` |

## 相关链接

- [Next.js PPR 文档](https://nextjs.org/docs/app/building-your-application/rendering/partial-prerendering)
- [Next.js Prefetching 文档](https://nextjs.org/docs/app/guides/prefetching)
