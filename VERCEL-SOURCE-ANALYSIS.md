# Vercel 源码分析：Next.js 16 PPR RSC 请求处理

## 概述

本文档分析 Vercel 如何处理 Next.js 16 PPR 模式下的 RSC 请求，为 EdgeOne Pages 提供修复参考。

---

## 问题回顾

EdgeOne Pages 部署 Next.js 16 PPR 项目后：
- 普通请求 `GET /` → 返回静态 shell HTML ✅
- RSC 请求 `GET /` (带 `RSC: 1` 头) → 返回 404 ❌

错误原因：EdgeOne Pages 尝试从静态存储查找 `index.rsc` 文件，但 Next.js 16 PPR 模式不生成此文件。

---

## Vercel 源码关键发现

### 1. RSC 路由重写规则

**源码位置：** `packages/next/src/server-build.ts:2440-2471`

```typescript
// 当请求带有 RSC: 1 头时，重写到 .rsc 路径
{
  src: `^${path.posix.join('/', entryDirectory, '/?')}`,
  has: [
    {
      type: 'header',
      key: rscHeader,  // 'rsc'
      value: '1',
    },
  ],
  dest: path.posix.join('/', entryDirectory, '/index.rsc'),
  headers: { vary: rscVaryHeader },
  continue: true,
  override: true,
},
{
  src: `^${path.posix.join('/', entryDirectory, '/((?!.+\\.rsc).+?)(?:/)?$')}`,
  has: [
    {
      type: 'header',
      key: rscHeader,
      value: '1',
    },
  ],
  dest: path.posix.join('/', entryDirectory, '/$1.rsc'),
  headers: { vary: rscVaryHeader },
  continue: true,
  override: true,
},
```

**作用：**
- 检测请求头中的 `RSC: 1`
- 将 `/` 重写为 `/index.rsc`
- 将 `/path` 重写为 `/path.rsc`

---

### 2. 为每个页面创建 `.rsc` Lambda 变体

**源码位置：** `packages/next/src/server-build.ts:1601-1630`

```typescript
if (appPathRoutesManifest) {
  // create .rsc variant for app lambdas and edge functions
  // to match prerenders so we can route the same when the
  // RSC header is present
  const edgeFunctions = middleware.edgeFunctions;

  for (const page of Object.values(appPathRoutesManifest)) {
    const pathname = path.posix.join(
      './',
      entryDirectory,
      page === '/' ? '/index' : page
    );

    if (lambdas[pathname]) {
      // 关键：为每个页面创建 .rsc Lambda 变体
      lambdas[`${pathname}.rsc`] = lambdas[pathname];

      if (isAppPPREnabled) {
        lambdas[`${pathname}${RSC_PREFETCH_SUFFIX}`] = lambdas[pathname];
      }
    }

    if (edgeFunctions[pathname]) {
      edgeFunctions[`${pathname}.rsc`] = edgeFunctions[pathname];

      if (isAppPPREnabled) {
        edgeFunctions[`${pathname}${RSC_PREFETCH_SUFFIX}`] =
          edgeFunctions[pathname];
      }
    }
  }
}
```

**关键点：**
- `lambdas['index.rsc'] = lambdas['index']`
- `.rsc` 变体和原始页面**指向同一个 Lambda**
- 这意味着 `/index.rsc` 请求会被同一个 Lambda 处理

---

### 3. PPR Chain 机制

**源码位置：** `packages/next/src/utils.ts:2988-3039`

```typescript
let chain: Chain | undefined;
let experimentalStreamingLambdaPath: string | undefined;

if (
  renderingMode === RenderingMode.PARTIALLY_STATIC &&
  routesManifest?.ppr?.chain?.headers
) {
  // When the chain is present in the routes manifest, we use the
  // output path as the target for the chain and assign all the provided
  // headers to the chain.
  chain = {
    outputPath: pathnameToOutputName(entryDirectory, routeKey),
    headers: routesManifest.ppr.chain.headers,  // { "next-resume": "1" }
  };
}
```

**Chain 的作用：**
- 当 PPR 页面需要动态恢复时，使用 `chain` 配置
- `chain.headers` 包含 `{ "next-resume": "1" }`，告诉 Lambda 这是一个 PPR 恢复请求

---

### 4. Prerender 配置

**源码位置：** `packages/build-utils/src/prerender.ts`

```typescript
export class Prerender {
  public chain?: Chain;  // PPR chain 配置
  public experimentalStreamingLambdaPath?: string;
  public fallback: File | null;
  // ...
}
```

---

### 5. Vercel 构建输出结构

```
.vercel/output/
├── config.json                    # 路由配置（包含 RSC 重写规则）
├── functions/
│   ├── index.func/                # 页面 Lambda
│   ├── index.rsc.func/            # RSC Lambda（指向同一个 Lambda）
│   ├── index.prerender-config.json
│   ├── index.rsc.prerender-config.json
│   ├── index.prerender-fallback   # HTML fallback
│   └── index.rsc.prerender-fallback  # RSC fallback
└── static/
    └── ...
```

---

### 6. config.json 路由规则

```json
{
  "routes": [
    {
      "src": "^/?",
      "has": [{ "type": "header", "key": "rsc", "value": "1" }],
      "dest": "/index.rsc",
      "headers": { 
        "vary": "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch" 
      },
      "continue": true,
      "override": true
    },
    {
      "handle": "filesystem"
    }
  ]
}
```

**路由处理流程：**
1. 收到 RSC 请求 `GET /` (带 `RSC: 1` 头)
2. 匹配路由规则，重写到 `/index.rsc`
3. 继续处理 (`continue: true`)
4. `handle: filesystem` 查找 `index.rsc.func/`
5. Lambda 动态生成 RSC payload 并返回

---

### 7. prerender-config.json 对比

**index.prerender-config.json (HTML):**
```json
{
  "type": "Prerender",
  "fallback": {
    "contentType": "application/x-nextjs-pre-render; state-length=1875; origin=\"text/html; charset=utf-8\"",
    "fsPath": "index.prerender-fallback"
  },
  "chain": {
    "outputPath": "index",
    "headers": { "next-resume": "1" }
  }
}
```

**index.rsc.prerender-config.json (RSC):**
```json
{
  "type": "Prerender",
  "fallback": {
    "contentType": "application/x-nextjs-pre-render; state-length=1875; origin=\"text/x-component\"",
    "fsPath": "index.rsc.prerender-fallback"
  },
  "initialHeaders": {
    "cache-control": "private, no-store, no-cache, max-age=0, must-revalidate"
  },
  "chain": {
    "outputPath": "index.rsc",
    "headers": { "next-resume": "1" }
  }
}
```

**关键差异：**
- RSC 响应有 `cache-control: private, no-store` 头
- RSC 的 `content-type` 是 `text/x-component`
- 两者都有 `chain` 配置，指向各自的 Lambda

---

## EdgeOne Pages 修复方案

### 方案 A：路由层实现 RSC 重写（推荐）

在 EdgeOne Pages 路由层添加 RSC 请求重写规则：

```javascript
function routeRequest(request) {
  const isRSCRequest = request.headers.get('RSC') === '1';
  const url = new URL(request.url);
  
  if (isRSCRequest && !url.pathname.endsWith('.rsc')) {
    // 重写到 .rsc 路径
    if (url.pathname === '/' || url.pathname === '') {
      url.pathname = '/index.rsc';
    } else {
      url.pathname = url.pathname.replace(/\/?$/, '.rsc');
    }
    // 路由到 SSR Function
    return routeToSSRFunction(request, url);
  }
  
  // 普通请求按原有逻辑处理
  return originalRouteLogic(request);
}
```

### 方案 B：SSR Function 内部处理

在 SSR Function 内部检测 `RSC: 1` 头并生成 RSC 响应：

```javascript
// ef-runtime-hooks 或 SSR Function 入口
export default async function handler(request, env, ctx) {
  const isRSCRequest = request.headers.get('RSC') === '1';
  
  if (isRSCRequest) {
    // 调用 Next.js 服务器生成 RSC payload
    const rscResponse = await generateRSCPayload(request);
    return new Response(rscResponse.body, {
      headers: {
        'Content-Type': 'text/x-component',
        'Cache-Control': 'private, no-store, no-cache, max-age=0, must-revalidate',
        'Vary': 'RSC, Next-Router-State-Tree, Next-Router-Prefetch'
      }
    });
  }
  
  // 普通请求返回 HTML
  return originalHandler(request, env, ctx);
}
```

### 方案 C：在 meta.json 中添加 RSC 路由

在框架检测/构建时，将 RSC 路由规则写入 `meta.json`：

```json
{
  "frameworkRoutes": [
    {
      "regexPath": "/",
      "isStatic": true,
      "rscHandler": "ssr"  // RSC 请求走 SSR
    }
  ],
  "rscRoutes": [
    {
      "src": "^/?$",
      "has": [{ "type": "header", "key": "rsc", "value": "1" }],
      "dest": "/index.rsc",
      "handler": "ssr"
    }
  ]
}
```

---

## 总结

Vercel 处理 RSC 请求的核心机制：

1. **路由重写**：将带 `RSC: 1` 头的请求重写到 `.rsc` 路径
2. **Lambda 映射**：`.rsc` 路径指向同一个页面 Lambda
3. **动态生成**：Lambda 动态生成 RSC payload，不依赖静态 `.rsc` 文件
4. **Chain 机制**：PPR 页面使用 `chain` 配置处理动态恢复

EdgeOne Pages 需要实现类似的路由重写逻辑，确保 RSC 请求被路由到 SSR Function 而非静态存储。

---

## 相关源码文件

| 文件 | 说明 |
|------|------|
| `packages/next/src/server-build.ts` | Next.js 构建主逻辑，包含 RSC 路由规则生成 |
| `packages/next/src/utils.ts` | 工具函数，包含 PPR/RSC 相关常量和处理逻辑 |
| `packages/next/src/index.ts` | 构建入口，PPR 启用检测 |
| `packages/build-utils/src/prerender.ts` | Prerender 类定义，包含 chain 配置 |
| `packages/routing-utils/src/index.ts` | 路由工具库 |
