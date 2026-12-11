import React from 'react';

interface SceneErrorBoundaryProps {
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isolates WebGL / lazy-loaded 3D chunk failures so the surrounding photography
 * stage and navigation never crash on older GPUs or interrupted network loads.
 */
export class SceneErrorBoundary extends React.Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally silent fallback: decorative 3D enhancement degrades cleanly to photography.
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}
