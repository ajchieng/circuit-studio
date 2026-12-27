import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Catches a crash while drawing the app, so the window shows what happened
 * and a way back instead of going blank. The drawing itself survives in
 * autosave: reloading restores it in the browser, and offers recovery of
 * unsaved changes on the desktop.
 */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="crash-screen" role="alert">
        <h1>Circuit Studio ran into a problem</h1>
        <p>
          Your drawing was autosaved a moment ago. Reload to pick up where you
          left off.
        </p>
        <pre>{error.message || String(error)}</pre>
        <button className="primary-button" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
