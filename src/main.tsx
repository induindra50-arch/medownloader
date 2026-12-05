import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('medownloader render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gradient-to-br from-[#0A2214] via-[#133B22] to-[#08170E] text-[#0D1C13] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl border border-[#DCE5DE] bg-[#F6F8F6] shadow-[0_24px_60px_rgba(0,0,0,0.45)] p-6 text-center">
            <h1 className="font-display font-bold text-lg mb-2">medownloader</h1>
            <p className="text-sm text-[#4B5F53] mb-4">
              Something went wrong while loading the interface ({this.state.message}).
            </p>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem('vidsave_saved_videos_v1');
                } catch {
                  // ignore storage errors
                }
                window.location.reload();
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1911] hover:bg-[#13291C] font-display font-bold text-sm text-white cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
    <SpeedInsights />
  </AppErrorBoundary>
);
