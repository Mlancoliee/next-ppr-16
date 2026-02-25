'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html>
      <body>
        <div style={{ 
          padding: '40px', 
          textAlign: 'center',
          backgroundColor: '#ffebee',
          minHeight: '100vh'
        }}>
          <h1 style={{ color: '#c62828' }}>全局错误！</h1>
          <p style={{ color: '#d32f2f' }}>{error.message}</p>
          <button
            onClick={reset}
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              backgroundColor: '#2196f3',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            重试
          </button>
        </div>
      </body>
    </html>
  )
}
