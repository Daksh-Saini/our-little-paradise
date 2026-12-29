import React, { Component } from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Island render error:', error);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="error-fallback" role="alert">
          <div className="error-card">
            <p className="error-eyebrow">Our Little Paradise</p>
            <h1>Unable to render the 3D island</h1>
            <p className="error-detail">{this.state.message}</p>
            <p className="error-hint">
              Please make sure WebGL is enabled in your browser and try refreshing the page.
            </p>
            <button type="button" className="btn-primary" onClick={this.handleReload}>
              Reload Island
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
