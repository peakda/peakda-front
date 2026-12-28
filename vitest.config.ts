import { defineConfig } from 'vitest/config'
import path from 'path'

export default defineConfig({
  // Next의 jsx: preserve와 별개로 컴포넌트 테스트는 React JSX 런타임으로 변환한다.
  oxc: { jsx: { runtime: 'automatic' } },
  test: { globals: true, environment: 'jsdom' },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
