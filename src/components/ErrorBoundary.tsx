import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'حدث خطأ غير متوقع',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--ink-primary)]"
        >
          <div className="max-w-md w-full glass-bar rounded-3xl p-6 space-y-4 text-center border border-[#e8b84b]/25">
            <h1 className="font-display font-bold text-lg text-[var(--accent-gold)]">
              حصل خطأ بسيط بالتطبيق
            </h1>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              بياناتك المحلية محفوظة بأمان. أعد تحميل الصفحة أو تواصل مع الدعم إذا تكرر الخطأ.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-xl btn-gold-3d text-xs font-bold cursor-pointer"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
