import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

export default function InvoiceizeApp() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
