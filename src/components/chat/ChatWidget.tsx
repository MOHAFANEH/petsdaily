"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AddToCartButton } from "@/components/AddToCartButton";
import { PriceTag } from "@/components/PriceTag";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  CHAT_MAX_IMAGE_BYTES,
  CHAT_MAX_IMAGES,
  CHAT_MAX_MESSAGE_CHARS,
  isAllowedImageType,
  type ChatErrorCode,
  type ChatHistoryMessage,
  type ChatProduct,
  type ChatStreamEvent,
} from "@/lib/chat/shared";

type ChatStrings = {
  open: string;
  close: string;
  title: string;
  subtitle: string;
  notice: string;
  privacyLink: string;
  welcome: string;
  placeholder: string;
  send: string;
  attach: string;
  removeImage: string;
  newChat: string;
  thinking: string;
  you: string;
  assistant: string;
  photoAlt: string;
  viewProduct: string;
  charsLeft: string;
  loginTitle: string;
  loginBody: string;
  loginButton: string;
  signupButton: string;
  errors: Record<ChatErrorCode, string>;
};

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrls: string[];
  products: ChatProduct[];
  pending?: boolean;
  errorCode?: ChatErrorCode;
}

interface Attachment {
  file: File;
  previewUrl: string;
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));
}

function fromHistory(message: ChatHistoryMessage): UiMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    imageUrls: message.imageUrls,
    products: message.products,
  };
}

function mergeProducts(existing: ChatProduct[], incoming: ChatProduct[]): ChatProduct[] {
  const slugs = new Set(existing.map((p) => p.slug));
  return [...existing, ...incoming.filter((p) => !slugs.has(p.slug))];
}

export function ChatWidget({
  locale,
  strings,
  currency,
  addToCartLabel,
  addedLabel,
}: {
  locale: "en" | "ar";
  strings: ChatStrings;
  currency: string;
  addToCartLabel: string;
  addedLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  // The assistant is for logged-in customers only; guests see a log-in prompt.
  const [loginRequired, setLoginRequired] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const panelId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  const errorText = useCallback(
    (code: ChatErrorCode) =>
      fill(strings.errors[code] ?? strings.errors.unavailable, {
        max: code === "too_long" ? CHAT_MAX_MESSAGE_CHARS : CHAT_MAX_IMAGES,
      }),
    [strings]
  );

  // Load the existing conversation the first time the panel opens.
  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    fetch("/api/chat", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setEnabled(Boolean(data.enabled));
        setLoginRequired(Boolean(data.loginRequired));
        setConversationId(data.conversationId ?? null);
        setMessages((data.messages as ChatHistoryMessage[]).map(fromHistory));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, loaded]);

  // Logging in or out keeps this component mounted (the layout persists
  // across navigation), so drop what was loaded and reload on next open:
  // a fresh login gets their own chat, and a logout on a shared device
  // doesn't leave the previous customer's conversation on screen.
  const userIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Supabase also fires SIGNED_IN when the tab regains focus or the
      // session is refreshed, so only a change of account counts; the
      // first event (INITIAL_SESSION) just records who is logged in.
      // Resetting on every SIGNED_IN wiped replies mid-stream.
      const userId = session?.user?.id ?? null;
      if (userIdRef.current === undefined || userIdRef.current === userId) {
        userIdRef.current = userId;
        return;
      }
      userIdRef.current = userId;
      setLoaded(false);
      setLoginRequired(false);
      setConversationId(null);
      setMessages([]);
      setInput("");
      setFormError(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Keep the newest message in view while streaming.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Free blob: preview URLs when attachments go away.
  useEffect(
    () => () => attachments.forEach((a) => URL.revokeObjectURL(a.previewUrl)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanup on unmount only
    []
  );

  const addFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    setFormError(null);
    const next = [...attachments];
    for (const file of Array.from(fileList)) {
      if (next.length >= CHAT_MAX_IMAGES) {
        setFormError(errorText("too_many_images"));
        break;
      }
      if (!isAllowedImageType(file.type)) {
        setFormError(errorText("bad_image_type"));
        continue;
      }
      if (file.size > CHAT_MAX_IMAGE_BYTES) {
        setFormError(errorText("image_too_large"));
        continue;
      }
      next.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    setAttachments(next);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (index: number) => {
    setAttachments((current) => {
      URL.revokeObjectURL(current[index].previewUrl);
      return current.filter((_, i) => i !== index);
    });
  };

  const patchMessage = (id: string, patch: (message: UiMessage) => UiMessage) =>
    setMessages((current) => current.map((m) => (m.id === id ? patch(m) : m)));

  const send = async () => {
    if (busy) return;
    const text = input.trim();
    if (!text && attachments.length === 0) return setFormError(errorText("empty"));
    if (text.length > CHAT_MAX_MESSAGE_CHARS) return setFormError(errorText("too_long"));
    setFormError(null);

    const sentAttachments = attachments;
    const userTempId = `tmp-user-${Date.now()}`;
    const replyTempId = `tmp-reply-${Date.now()}`;
    setMessages((current) => [
      ...current,
      {
        id: userTempId,
        role: "user",
        content: text,
        imageUrls: sentAttachments.map((a) => a.previewUrl),
        products: [],
      },
      { id: replyTempId, role: "assistant", content: "", imageUrls: [], products: [], pending: true },
    ]);
    setInput("");
    setAttachments([]);
    setBusy(true);

    const body = new FormData();
    body.set("message", text);
    body.set("locale", locale);
    if (conversationId) body.set("conversationId", conversationId);
    sentAttachments.forEach((a) => body.append("images", a.file));

    // On a rejected send (nothing was saved server-side) put the draft back.
    const rollback = (code: ChatErrorCode) => {
      setMessages((current) => current.filter((m) => m.id !== userTempId && m.id !== replyTempId));
      setInput(text);
      setAttachments(sentAttachments);
      setFormError(errorText(code));
      if (code === "not_found") setConversationId(null);
    };

    try {
      const res = await fetch("/api/chat", { method: "POST", body });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null);
        const code = (data?.error as ChatErrorCode) ?? "unavailable";
        rollback(code);
        if (code === "login_required") setLoginRequired(true);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffered = "";
      let gotError = false;

      const handle = (event: ChatStreamEvent) => {
        switch (event.type) {
          case "start":
            setConversationId(event.conversationId);
            patchMessage(userTempId, (m) => ({
              ...m,
              id: event.userMessageId,
              imageUrls: event.imageUrls.length ? event.imageUrls : m.imageUrls,
            }));
            break;
          case "text":
            patchMessage(replyTempId, (m) => ({ ...m, content: m.content + event.text }));
            break;
          case "reset":
            patchMessage(replyTempId, (m) => ({ ...m, content: event.text }));
            break;
          case "products":
            patchMessage(replyTempId, (m) => ({ ...m, products: mergeProducts(m.products, event.products) }));
            break;
          case "done":
            patchMessage(replyTempId, (m) => ({ ...m, pending: false, id: event.messageId }));
            break;
          case "error":
            gotError = true;
            patchMessage(replyTempId, (m) => ({ ...m, pending: false, errorCode: event.code }));
            break;
        }
      };

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffered += decoder.decode(value, { stream: true });
        let newline;
        while ((newline = buffered.indexOf("\n")) >= 0) {
          const line = buffered.slice(0, newline).trim();
          buffered = buffered.slice(newline + 1);
          if (line) handle(JSON.parse(line) as ChatStreamEvent);
        }
      }
      if (!gotError) patchMessage(replyTempId, (m) => ({ ...m, pending: false }));
    } catch {
      patchMessage(replyTempId, (m) => ({ ...m, pending: false, errorCode: "unavailable" }));
    } finally {
      setBusy(false);
      textareaRef.current?.focus();
    }
  };

  const startNewChat = () => {
    if (busy) return;
    setConversationId(null);
    setMessages([]);
    setFormError(null);
  };

  // An add-to-cart click on a chat card is what makes a later order of that
  // product a chat sale. Fire-and-forget: the cart itself never waits on it.
  const recordChatAdd = (productSlug: string) => {
    if (!conversationId) return;
    void fetch("/api/chat/cart-add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, productSlug }),
      keepalive: true,
    }).catch(() => {});
  };

  const remaining = CHAT_MAX_MESSAGE_CHARS - input.length;

  return (
    <>
      {/* Launcher: the bowl-blob shape, pinned to the inline-end corner (flips in RTL). */}
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? strings.close : strings.open}
        title={open ? strings.close : strings.open}
        className={cn(
          "blob-card fixed bottom-4 end-4 z-50 flex size-16 items-center justify-center bg-marigold text-pine shadow-lg ring-4 ring-cloud transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral sm:bottom-6 sm:end-6",
          open && "max-sm:hidden"
        )}
      >
        {open ? <CloseIcon /> : <ChatIcon />}
      </button>

      {open && (
        <section
          id={panelId}
          role="dialog"
          aria-label={strings.title}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-cloud shadow-2xl sm:inset-auto sm:bottom-24 sm:end-6 sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[400px] sm:rounded-[2rem] sm:ring-1 sm:ring-pine/10"
        >
          <header className="flex items-start gap-3 bg-pine px-4 py-3 text-cloud">
            <span className="blob-card mt-0.5 flex size-10 shrink-0 items-center justify-center bg-marigold text-pine" aria-hidden="true">
              <PawIcon />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-bold leading-tight">{strings.title}</h2>
              <p className="font-body text-xs text-cloud/80">{strings.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              disabled={busy || messages.length === 0}
              className="shrink-0 rounded-full border border-cloud/30 px-3 py-1 font-body text-xs font-semibold hover:bg-cloud/10 disabled:opacity-40"
            >
              {strings.newChat}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                launcherRef.current?.focus();
              }}
              aria-label={strings.close}
              className="shrink-0 rounded-full p-1 hover:bg-cloud/10 focus-visible:outline-2 focus-visible:outline-marigold"
            >
              <CloseIcon />
            </button>
          </header>

          <p className="border-b border-pine/10 bg-mist/60 px-4 py-2 font-body text-[11px] leading-snug text-ink/80">
            {strings.notice}{" "}
            <Link href={`/${locale}/privacy-policy`} className="font-semibold underline">
              {strings.privacyLink}
            </Link>
          </p>

          {loaded && loginRequired ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-6 text-center">
              <span className="blob-card flex size-16 items-center justify-center bg-marigold text-pine" aria-hidden="true">
                <PawIcon />
              </span>
              <h3 className="font-display text-xl font-bold text-pine">{strings.loginTitle}</h3>
              <p className="font-body text-sm text-ink/80">{strings.loginBody}</p>
              <div className="flex w-full flex-col gap-2">
                <Link
                  href={`/${locale}/login`}
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-pine px-5 py-2.5 font-body text-sm font-semibold text-cloud hover:bg-coral-deep"
                >
                  {strings.loginButton}
                </Link>
                <Link
                  href={`/${locale}/signup`}
                  onClick={() => setOpen(false)}
                  className="rounded-full border border-pine/30 px-5 py-2.5 font-body text-sm font-semibold text-pine hover:bg-mist"
                >
                  {strings.signupButton}
                </Link>
              </div>
            </div>
          ) : (
          <>
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <Bubble role="assistant">
              <p className="whitespace-pre-wrap">{strings.welcome}</p>
            </Bubble>

            {messages.map((message) => (
              <Bubble key={message.id} role={message.role} label={message.role === "user" ? strings.you : strings.assistant}>
                {message.imageUrls.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-2">
                    {message.imageUrls.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL / local blob preview */}
                        <img src={url} alt={strings.photoAlt} className="size-20 rounded-xl object-cover ring-1 ring-ink/10" />
                      </a>
                    ))}
                  </div>
                )}
                {message.content && <MessageText text={message.content} />}
                {message.pending && !message.content && (
                  <p className="flex items-center gap-2 text-ink/60">
                    <span className="inline-flex gap-1" aria-hidden="true">
                      <span className="size-1.5 animate-bounce rounded-full bg-pine/60" />
                      <span className="size-1.5 animate-bounce rounded-full bg-pine/60 [animation-delay:150ms]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-pine/60 [animation-delay:300ms]" />
                    </span>
                    {strings.thinking}
                  </p>
                )}
                {message.errorCode && (
                  <p role="alert" className="mt-1 text-coral-deep">
                    {errorText(message.errorCode)}
                  </p>
                )}
                {message.products.length > 0 && (
                  <div className="mt-3 flex flex-col gap-2">
                    {message.products.map((product) => (
                      <ChatProductCard
                        key={product.slug}
                        product={product}
                        locale={locale}
                        currency={currency}
                        viewLabel={strings.viewProduct}
                        addToCartLabel={addToCartLabel}
                        addedLabel={addedLabel}
                        onAdd={() => recordChatAdd(product.slug)}
                      />
                    ))}
                  </div>
                )}
              </Bubble>
            ))}

            {loaded && !enabled && (
              <p role="status" className="rounded-2xl bg-marigold/20 px-3 py-2 font-body text-sm text-ink">
                {strings.errors.disabled}
              </p>
            )}
          </div>

          <form
            className="border-t border-pine/10 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            {formError && (
              <p role="alert" className="mb-2 rounded-xl bg-coral/10 px-3 py-2 font-body text-xs text-coral-deep">
                {formError}
              </p>
            )}
            {attachments.length > 0 && (
              <div className="mb-2 flex gap-2">
                {attachments.map((attachment, index) => (
                  <div key={attachment.previewUrl} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                    <img src={attachment.previewUrl} alt="" className="size-14 rounded-xl object-cover ring-1 ring-ink/10" />
                    <button
                      type="button"
                      onClick={() => removeAttachment(index)}
                      aria-label={strings.removeImage}
                      className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-[10px] text-cloud"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="sr-only"
                tabIndex={-1}
                onChange={(event) => addFiles(event.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy || !enabled || attachments.length >= CHAT_MAX_IMAGES}
                aria-label={strings.attach}
                title={strings.attach}
                className="flex size-10 shrink-0 items-center justify-center rounded-full border border-pine/20 text-pine hover:bg-mist disabled:opacity-40"
              >
                <CameraIcon />
              </button>
              <label className="sr-only" htmlFor={`${panelId}-input`}>
                {strings.placeholder}
              </label>
              <textarea
                id={`${panelId}-input`}
                ref={textareaRef}
                rows={1}
                value={input}
                maxLength={CHAT_MAX_MESSAGE_CHARS}
                disabled={!enabled}
                placeholder={strings.placeholder}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send();
                  }
                }}
                dir="auto"
                className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-pine/20 bg-cloud px-3 py-2 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-marigold"
              />
              <button
                type="submit"
                disabled={busy || !enabled}
                aria-label={strings.send}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pine text-cloud hover:bg-coral-deep disabled:opacity-40"
              >
                <SendIcon />
              </button>
            </div>
            <div className="mt-1 flex justify-between gap-2 font-body text-[11px] text-ink/50">
              <span />
              {remaining < 200 && <span>{fill(strings.charsLeft, { count: remaining })}</span>}
            </div>
          </form>
          </>
          )}
        </section>
      )}
    </>
  );
}

// Each line gets its own dir="auto", so an Arabic line reads right-to-left
// (bullet on the right) and an English line left-to-right, whichever
// language the site is in — and mixed replies still lay out correctly.
function MessageText({ text }: { text: string }) {
  return (
    <div className="break-words">
      {text.split("\n").map((line, index) =>
        line.trim() ? (
          <p key={index} dir="auto" className="whitespace-pre-wrap text-start">
            {line}
          </p>
        ) : (
          <div key={index} className="h-3" aria-hidden="true" />
        )
      )}
    </div>
  );
}

function Bubble({
  role,
  label,
  children,
}: {
  role: "user" | "assistant";
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")}>
      <div
        aria-label={label}
        className={cn(
          "max-w-[85%] px-4 py-2.5 font-body text-sm leading-relaxed",
          role === "user"
            ? "rounded-3xl rounded-ee-md bg-pine text-cloud"
            : "rounded-3xl rounded-es-md bg-white text-ink ring-1 ring-pine/10"
        )}
      >
        {children}
      </div>
    </div>
  );
}

function ChatProductCard({
  product,
  locale,
  currency,
  viewLabel,
  addToCartLabel,
  addedLabel,
  onAdd,
}: {
  product: ChatProduct;
  locale: "en" | "ar";
  currency: string;
  viewLabel: string;
  addToCartLabel: string;
  addedLabel: string;
  onAdd: () => void;
}) {
  const href = `/${locale}/product/${product.slug}`;
  return (
    <div className="blob-card flex gap-3 bg-cloud p-2.5 ring-1 ring-pine/10">
      <Link href={href} className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-mist text-2xl" aria-hidden="true" tabIndex={-1}>
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Storage-hosted product photo
          <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          "🐾"
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={href} className="line-clamp-2 font-body text-sm font-semibold text-ink hover:text-coral-deep hover:underline">
          {product.name[locale]}
        </Link>
        <PriceTag product={product} currency={currency} className="font-display text-sm font-bold text-pine" />
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <AddToCartButton
            productSlug={product.slug}
            label={addToCartLabel}
            addedLabel={addedLabel}
            className="px-3 py-1.5"
            onAdd={onAdd}
          />
          <Link href={href} className="font-body text-xs font-semibold text-pine underline hover:text-coral-deep">
            {viewLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function ChatIcon() {
  return (
    <svg {...svgProps} width={28} height={28}>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.6L3 21l1.9-5.6A8.5 8.5 0 1 1 21 11.5z" />
      <circle cx="9" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12.5" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg {...svgProps} width={22} height={22}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg {...svgProps} width={20} height={20}>
      <path d="M14.5 4h-5L7.5 6.5H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-3.5z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg {...svgProps} width={18} height={18} className="rtl:-scale-x-100">
      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
    </svg>
  );
}

function PawIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor" aria-hidden="true">
      <ellipse cx="6" cy="9" rx="2" ry="2.6" />
      <ellipse cx="10" cy="5.5" rx="2" ry="2.6" />
      <ellipse cx="14.5" cy="5.5" rx="2" ry="2.6" />
      <ellipse cx="18.5" cy="9" rx="2" ry="2.6" />
      <path d="M12.2 11c-2.6 0-6 3.6-6 6.3 0 1.8 1.4 2.7 3 2.7 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.9 3-2.7 0-2.7-3.4-6.3-6-6.3z" />
    </svg>
  );
}
