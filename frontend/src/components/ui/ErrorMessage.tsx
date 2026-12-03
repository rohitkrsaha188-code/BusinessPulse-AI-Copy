import { AlertCircle } from "lucide-react";

interface ErrorMessageProps {
  message: string;
  retry?: () => void;
}

export default function ErrorMessage({ message, retry }: ErrorMessageProps) {
  return (
    <div className="card border-red-900/50 bg-red-950/30 flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm text-red-200 font-medium">Error</p>
        <p className="text-sm text-red-300/80 mt-1">{message}</p>
        {retry && (
          <button onClick={retry} className="mt-3 text-xs text-red-400 hover:text-red-300 font-medium">
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}
