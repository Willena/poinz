import React from 'react';
import type {ReactNode} from 'react';

import ErrorPage from '../Landing/ErrorPage';
import {reportError} from '../../services/restApi/errorLogService';

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasRenderingError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasRenderingError: false};
    this.onError = this.onError.bind(this);
    this.onUnhandledPromiseRejection = this.onUnhandledPromiseRejection.bind(this);
  }

  onError(event: ErrorEvent) {
    reportError('EVENT_HANDLER', event?.error?.stack || '');
  }

  onUnhandledPromiseRejection(event: PromiseRejectionEvent) {
    reportError('PROMISE_REJECTION', event?.reason?.stack || '');
  }

  componentDidCatch(error: Error) {
    // will be invoked for errors/exception during rendering of React components.
    // see https://reactjs.org/docs/error-boundaries.html
    reportError('RENDERING', error?.stack || '');
  }

  componentDidMount() {
    window.addEventListener('error', this.onError);
    window.addEventListener('unhandledrejection', this.onUnhandledPromiseRejection);
  }

  componentWillUnmount() {
    window.removeEventListener('error', this.onError);
    window.removeEventListener('unhandledrejection', this.onUnhandledPromiseRejection);
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasRenderingError: true};
  }

  render() {
    if (this.state.hasRenderingError) {
      return <ErrorPage />;
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
