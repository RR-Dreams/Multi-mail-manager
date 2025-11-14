import { Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useApp } from '@/context/AppContext';

interface Email {
  id: string;
  subject: string;
  sender: string;
  senderEmail: string;
  preview: string;
  date: string;
  isRead: boolean;
  isStarred: boolean;
  account: string;
}

interface EmailPreviewProps {
  email: Email | null;
}

export const EmailPreview = ({ email }: EmailPreviewProps) => {
  const { toast } = useToast();
  const [message, setMessage] = useState<any | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(false);
  const { getMessage, getCachedMessage } = useApp();

  // Basic sanitizer to remove scripts and inline event handlers
  const sanitizeHtml = (html: string) => {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      // remove script and style tags
      doc.querySelectorAll('script, style').forEach((n) => n.remove());
      // remove inline event handlers and javascript: hrefs
      const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT, null);
      let node: Element | null = walker.nextNode() as Element | null;
      while (node) {
        // remove attributes starting with on (onclick, onerror, etc.)
        for (const attr of Array.from(node.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value || '';
          if (name.startsWith('on') || (name === 'href' && val.trim().toLowerCase().startsWith('javascript:'))) {
            node.removeAttribute(attr.name);
          }
        }
        node = walker.nextNode() as Element | null;
      }
      return doc.body.innerHTML;
    } catch (e) {
      return html;
    }
  };

  useEffect(() => {
    let mounted = true;
    const loadMessage = async () => {
      if (!email) return;
      const connectedId = email.account;
      const messageId = email.id;
      if (!connectedId || !messageId) {
        setMessage(null);
        return;
      }

      // Quick show cached message if present (cached is a CachedMessage)
      const cached = getCachedMessage(connectedId, messageId);
      if (cached && mounted) {
        setMessage(cached);
      }

      setLoadingMessage(true);
      try {
        const msg = await getMessage(connectedId, messageId, { format: 'full' });
        if (!mounted) return;
        if (msg) setMessage(msg);
      } catch (err: any) {
        console.error('Failed to fetch full message:', err);
        toast({ title: 'Error', description: 'Could not load full message', variant: 'destructive' });
        setMessage(null);
      } finally {
        if (mounted) setLoadingMessage(false);
      }
    };

    loadMessage();

    return () => { mounted = false; };
  }, [email, toast, getMessage, getCachedMessage]);
  if (!email) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <Mail className="h-20 w-20 text-muted-foreground mb-4" />
        <h3 className="text-2xl font-semibold mb-2">Select an email</h3>
        <p className="text-muted-foreground">
          Choose an email from the list to view its contents
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Email Header */}
      <div className="p-6 border-b border-border bg-[rgba(255,255,255,0.01)]">
        <div className="flex items-start justify-start gap-4">
          <div className="h-12 w-12 rounded-full bg-white/5 flex items-center justify-center border border-white/10">
            <span className="text-sm font-semibold text-white">
              {email.sender.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            {/* Sender row */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium truncate max-w-[50%]" title={email.sender}>{email.sender}</span>
              {email.senderEmail ? <span className="text-muted-foreground truncate">&lt;{email.senderEmail}&gt;</span> : null}
              <span className="text-muted-foreground">•</span>
              <span className="text-muted-foreground text-sm">{email.date}</span>
            </div>
            {/* Subject below sender details */}
            <h1 className="text-xl font-bold mt-1 break-words">{email.subject}</h1>
          </div>
        </div>
      </div>

      {/* Email Body */}
      <div className="flex-1 overflow-auto p-6">
        {loadingMessage ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
          </div>
        ) : (
          <div className="prose prose-sm max-w-none">
            {(() => {
              // try to extract HTML body from fetched message
              const msg = message;
              let html: string | null = null;
              let textPlain: string | null = null;
              try {
                if (msg) {
                  // prefer normalized htmlBody from CachedMessage
                  if ((msg as any).htmlBody) html = (msg as any).htmlBody as string;
                  // case: direct html property on raw payload
                  if (!html && (msg as any).html) html = (msg as any).html as string;

                  // case: payload.body.data (base64url)
                  const tryDecode = (b64: string) => {
                    try {
                      // base64url -> base64
                      const s = b64.replace(/-/g, '+').replace(/_/g, '/');
                      // pad
                      const pad = s.length % 4;
                      const padded = pad ? s + '='.repeat(4 - pad) : s;
                      return decodeURIComponent(escape(atob(padded)));
                    } catch (e) {
                      return null;
                    }
                  };

                  const payload = (msg as any).payload || (msg as any).raw?.payload;
                  if (!html && payload) {
                    const parts = payload.parts || [];
                    // look for text/html part
                    for (const p of parts) {
                      if (p.mimeType === 'text/html' && p.body?.data) {
                        html = tryDecode(p.body.data);
                        break;
                      }
                      // nested parts
                      if (p.parts) {
                        for (const sp of p.parts) {
                          if (sp.mimeType === 'text/html' && sp.body?.data) {
                            html = tryDecode(sp.body.data);
                            break;
                          }
                          // also check for text/plain
                          if (!textPlain && sp.mimeType === 'text/plain' && sp.body?.data) {
                            textPlain = tryDecode(sp.body.data);
                          }
                        }
                      }
                    }
                    // fallback to payload.body.data
                    if (!html && payload.body && payload.body.data) {
                      html = tryDecode(payload.body.data);
                    }
                    // if still no html, try to extract plain text from parts
                    if (!html && !textPlain) {
                      const flat = (payload.parts || []).flatMap((p: any) => p.parts ? p.parts : [p]);
                      for (const p of flat) {
                        if (p.mimeType === 'text/plain' && p.body?.data) {
                          textPlain = tryDecode(p.body.data);
                          break;
                        }
                      }
                    }
                  }
                }
              } catch (e) {
                console.error('Error extracting HTML from message', e);
                html = null;
              }

              if (html) {
                const safe = sanitizeHtml(html);
                return <div dangerouslySetInnerHTML={{ __html: safe }} />;
              }

              // fallback to plain text or snippet/preview
              if (textPlain) {
                return <pre className="whitespace-pre-wrap text-foreground">{textPlain}</pre>;
              }

              return (
                <p className="text-foreground leading-relaxed">
                  {message?.snippet || email.preview || 'No preview available.'}
                </p>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
