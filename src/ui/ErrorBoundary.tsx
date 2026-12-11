import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-moss text-ink flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-card border border-line rounded-3xl p-7 shadow-card space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-flare-100 text-flare-600 mx-auto flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-ink">
              Something went wrong — your data is safe
            </h2>
            <p className="text-sm text-ink/70 leading-relaxed">
              Your encrypted vault is untouched on this device. Reload the screen to continue.
            </p>
            {this.state.errorMessage && (
              <pre className="text-[11px] font-mono text-ink/60 bg-moss border border-line rounded-xl p-3 text-left overflow-x-auto">
                {this.state.errorMessage}
              </pre>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-pine-600 hover:bg-pine-700 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload GrowLedger
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
