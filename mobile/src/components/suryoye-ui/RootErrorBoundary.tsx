import { Component, ReactNode, useEffect } from "react";
import type { ErrorBoundaryProps } from "expo-router";
import { captureUnhandledError } from "../../features/feedback/engine/sentrySetup";
import { AppErrorView } from "./AppErrorView";

const ERROR_TITLE = "Er ging iets mis";
const ERROR_DESCRIPTION =
  "De app liep onverwacht vast bij het weergeven van dit scherm. Probeer het opnieuw. " +
  "Als het probleem blijft bestaan, neem dan contact op via onze supportpagina.";

/**
 * Expo Router root ErrorBoundary for render errors inside child routes.
 */
export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error("Unhandled route render error:", error);
    captureUnhandledError(error, "route");
  }, [error]);

  return (
    <AppErrorView
      title={ERROR_TITLE}
      description={ERROR_DESCRIPTION}
      onRetry={() => {
        void retry();
      }}
      showSupportLink
    />
  );
}

interface RootErrorCatcherProps {
  children: ReactNode;
}

interface RootErrorCatcherState {
  hasError: boolean;
}

/**
 * Class-based boundary wrapping the root layout tree itself so errors outside
 * Expo Router route boundaries still render a styled Dutch recovery screen.
 */
export class RootErrorCatcher extends Component<RootErrorCatcherProps, RootErrorCatcherState> {
  state: RootErrorCatcherState = { hasError: false };

  static getDerivedStateFromError(): RootErrorCatcherState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error("Unhandled root render error:", error);
    captureUnhandledError(error, "root");
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <AppErrorView
          title={ERROR_TITLE}
          description={ERROR_DESCRIPTION}
          onRetry={this.handleRetry}
          showSupportLink
        />
      );
    }
    return this.props.children;
  }
}
