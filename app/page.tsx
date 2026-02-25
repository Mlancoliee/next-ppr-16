import { Suspense } from 'react'

// 静态部分 - 会被预渲染
function StaticContent() {
  return (
    <div style={{ padding: '20px', backgroundColor: '#f0f0f0', marginBottom: '20px' }}>
      <h1>Next.js 16 PPR (Partial Pre-rendering) Demo</h1>
      <p>这是静态内容，会在构建时预渲染。</p>
      <p>下面的动态内容会在运行时通过 RSC 流式传输。</p>
    </div>
  )
}

// 模拟异步数据获取
async function fetchData() {
  // 模拟延迟
  await new Promise(resolve => setTimeout(resolve, 100))
  return {
    timestamp: new Date().toISOString(),
    message: '这是从服务端获取的动态数据'
  }
}

// 动态部分 - 需要通过 RSC 流式传输
async function DynamicContent() {
  const data = await fetchData()
  
  return (
    <div style={{ padding: '20px', backgroundColor: '#e0f7fa', marginBottom: '20px' }}>
      <h2>动态内容 (Dynamic Content)</h2>
      <p><strong>服务端时间:</strong> {data.timestamp}</p>
      <p><strong>消息:</strong> {data.message}</p>
    </div>
  )
}

// Loading 组件 - PPR 模式下会被预渲染为占位符
function Loading() {
  return (
    <div style={{ padding: '20px', backgroundColor: '#fff3e0', marginBottom: '20px' }}>
      <h2>加载中...</h2>
      <div style={{ 
        width: '100%', 
        height: '60px', 
        backgroundColor: '#ffcc80',
        animation: 'pulse 1.5s ease-in-out infinite'
      }} />
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  )
}

export default function Home() {
  return (
    <main style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      {/* 静态部分 - 预渲染 */}
      <StaticContent />
      
      {/* 动态部分 - PPR 模式下需要 RSC 流式传输 */}
      <Suspense fallback={<Loading />}>
        <DynamicContent />
      </Suspense>
      
      {/* 说明信息 */}
      <div style={{ padding: '20px', backgroundColor: '#fce4ec', marginBottom: '20px' }}>
        <h2>问题复现说明</h2>
        <p>在 Next.js 16 + PPR 模式下：</p>
        <ul>
          <li>首次加载时，<code>index.html</code> 只包含静态 shell</li>
          <li>动态内容需要通过 RSC 请求获取</li>
          <li>RSC 请求需要服务端处理，不能从静态文件获取</li>
          <li>如果 RSC 请求被路由到静态存储，会返回 404</li>
          <li>客户端收到错误响应，触发 "Connection closed" 错误</li>
        </ul>
      </div>
      
      {/* 调试信息 */}
      <div style={{ padding: '20px', backgroundColor: '#e8eaf6' }}>
        <h2>调试方法</h2>
        <ol>
          <li>打开浏览器开发者工具的 Network 面板</li>
          <li>刷新页面，观察请求</li>
          <li>查找带有 <code>RSC: 1</code> 请求头的请求</li>
          <li>如果该请求返回 404 或不完整的响应，就会触发错误</li>
        </ol>
      </div>
    </main>
  )
}
