'use client'

import { useEffect } from 'react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Error:', error)
  }, [error])

  return (
    <div style={{ 
      padding: '40px', 
      textAlign: 'center',
      backgroundColor: '#ffebee',
      minHeight: '100vh'
    }}>
      <h1 style={{ color: '#c62828' }}>出错了！</h1>
      <p style={{ color: '#d32f2f' }}>{error.message}</p>
      {error.digest && (
        <p style={{ color: '#757575', fontSize: '12px' }}>
          Error Digest: {error.digest}
        </p>
      )}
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
  )
}
