"use client";

import * as React from "react";
import { Toast as ToastPrimitive } from "radix-ui";
import { XIcon } from "lucide-react";
import { cn } from "cn";

/**
 * Minimal toast on the already-installed radix-ui Toast primitive (no new
 * dependency). Call `toast({ title, description?, variant? })` from client
 * code after a Server Action resolves; mount <Toaster /> once per shell
 * (AppShell does).
 */

export type ToastVariant = "default" | "destructive";

export type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastItem = ToastInput & { id: number };

let items: ToastItem[] = [];
const listeners = new Set<() => void>();
let counter = 0;

const EMPTY: ToastItem[] = [];

function emit() {
  listeners.forEach((listener) => listener());
}

/** Show a toast. Safe to call from any client component or effect. */
export function toast(input: ToastInput): number {
  counter += 1;
  items = [...items, { ...input, id: counter }];
  emit();
  return counter;
}

/** Remove a toast early (used when an action's result supersedes it). */
export function dismissToast(id: number) {
  items = items.filter((item) => item.id !== id);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ToastItem[] {
  return items;
}

function getServerSnapshot(): ToastItem[] {
  return EMPTY;
}

export function Toaster() {
  const current = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  return (
    <ToastPrimitive.Provider swipeDirection="right" duration={5000}>
      {current.map((item) => (
        <ToastPrimitive.Root
          key={item.id}
          onOpenChange={(open) => {
            if (!open) dismissToast(item.id);
          }}
          className={cn(
            "group flex items-start gap-3 rounded-md border bg-popover p-4 pr-10 text-popover-foreground shadow-lg",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out",
            "data-[state=closed]:fade-out-80 data-[state=open]:slide-in-from-top-2",
            item.variant === "destructive" && "border-destructive text-destructive",
          )}
        >
          <div className="grid gap-1">
            <ToastPrimitive.Title className="text-sm font-semibold">
              {item.title}
            </ToastPrimitive.Title>
            {item.description ? (
              <ToastPrimitive.Description className="text-sm opacity-80">
                {item.description}
              </ToastPrimitive.Description>
            ) : null}
          </div>
          <ToastPrimitive.Close
            aria-label="Dismiss notification"
            className="absolute right-2 top-2 rounded p-1 opacity-70 transition-opacity hover:opacity-100"
          >
            <XIcon className="size-4" aria-hidden />
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport
        className="fixed top-3 right-3 z-50 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-2 outline-none"
      />
    </ToastPrimitive.Provider>
  );
}
