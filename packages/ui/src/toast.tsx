"use client"

import * as React from "react"
import { AlertTriangle, CheckCircle, XCircle, Info, X } from "lucide-react"
import { cn } from "./utils"

export interface Toast {
  id: string
  title: string
  message?: string
  type: "success" | "error" | "info" | "warning"
}

interface ToastContextValue {
  addToast: (title: string, type: Toast["type"], message?: string) => void
  removeToast: (id: string) => void
}

const ToastContext = React.createContext<ToastContextValue | null>(null)
export { ToastContext }

const iconMap: Record<Toast["type"], React.ComponentType<{ className?: string }>> = {
  success: CheckCircle,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
}

const iconColorMap: Record<Toast["type"], string> = {
  success: "text-success",
  error: "text-destructive",
  info: "text-primary",
  warning: "text-warning",
}

const defaultTitleMap: Record<Toast["type"], string> = {
  success: "Success",
  error: "Error",
  info: "Info",
  warning: "Warning",
}

const borderColorMap: Record<Toast["type"], string> = {
  success: "border-l-success",
  error: "border-l-destructive",
  info: "border-l-primary",
  warning: "border-l-warning",
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([])
  // Auto-dismiss timers, cleared on unmount so a toast added just before
  // the provider unmounts cannot call setState on an unmounted component.
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([])

  React.useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((timer) => clearTimeout(timer))
    }
  }, [])

  const addToast = React.useCallback(
    (title: string, type: Toast["type"], message?: string) => {
      const id = crypto.randomUUID()
      // Under exactOptionalPropertyTypes an explicit `message: undefined`
      // is not assignable to `Toast`; omit the key when there is no message.
      const toast: Toast =
        message !== undefined ? { id, title, message, type } : { id, title, type }
      setToasts((prev) => [...prev, toast])
      timers.current.push(
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }, 4000),
      )
    },
    []
  )

  const removeToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      <div className="fixed top-4 right-4 z-[9999] space-y-3 w-80 pointer-events-none">
        {toasts.map((toast) => {
          const Icon = iconMap[toast.type]
          return (
            <div
              key={toast.id}
              role="alert"
              // Colours come from the theme tokens (`bg-background` /
              // `text-foreground`), not hard-coded white/#1a1a2e: the old
              // inline style rendered a light toast on a dark page.
              style={{
                opacity: 1,
                zIndex: 9999,
                pointerEvents: 'auto'
              }}
              className={cn(
                "flex items-start gap-3 border border-border bg-background text-foreground rounded-md shadow-2xl px-4 py-3 border-l-4 transition-all duration-300",
                borderColorMap[toast.type]
              )}
            >
              <Icon className={cn("w-5 h-5 shrink-0 mt-0.5", iconColorMap[toast.type])} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">
                  {toast.title ?? defaultTitleMap[toast.type]}
                </p>
                {toast.message && (
                  <p className="text-xs text-muted-foreground mt-0.5">{toast.message}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground rounded transition-colors"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) {
    // Return a dummy object on the server to prevent SSR crashes
    // On the client, we still want to warn/error if the provider is missing
    if (typeof window === "undefined") {
      return {
        addToast: () => {},
        removeToast: () => {},
      }
    }
    throw new Error("useToast must be used within a ToastProvider")
  }
  return ctx
}
