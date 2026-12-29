import React from "react";
import { AlertTriangle, LifeBuoy, RefreshCw } from "lucide-react";

export default class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      retryKey: 0,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Route rendering error:", error, info);
  }

  handleRetry = () => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryKey: prev.retryKey + 1,
    }));
  };

  handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const errorMessage =
        (typeof this.state.error?.message === "string" && this.state.error.message.trim()) ||
        "An unexpected interface error occurred while loading this section.";

      return (
        <div className="rounded-overlay border border-line bg-surface p-8">
          <div className="mx-auto flex max-w-xl flex-col items-center text-center">
            <div className="mb-4 grid size-12 place-items-center rounded-card bg-danger-soft text-danger">
              <AlertTriangle size={22} />
            </div>
            <h2 className="text-section font-semibold text-ink">This Screen Hit an Error</h2>
            <p className="mt-2 text-body text-ink-muted">
              {errorMessage}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] cursor-pointer"
              >
                <RefreshCw size={14} />
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex h-9 pointer-coarse:h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken active:scale-[0.98] cursor-pointer"
              >
                <LifeBuoy size={14} />
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}
