import { Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { gmailAPI } from '@/services/api';
import { useToast } from '@/hooks/use-toast';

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

  useEffect(() => {
    let mounted = true;
    const loadMessage = async () => {
      if (!email) return;
      // If we have account and id, try to fetch full message from Gmail API
      const connectedId = email.account;
      const messageId = email.id;
      if (!connectedId || !messageId) {
        setMessage(null);
        return;
      }

      setLoadingMessage(true);
      try {
        const resp = await gmailAPI.getMessageById(connectedId, messageId, { format: 'full', use_cache: true });
        if (!mounted) return;
        // backend shapes vary; prefer resp.data.message or resp.data
        const data = resp.data?.message || resp.data || null;
        setMessage(data);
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
  }, [email, toast]);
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
                  // case: direct html property
                  if (msg.html) html = msg.html;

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

                  if (!html && msg.payload) {
                    const parts = msg.payload.parts || [];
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
                    if (!html && msg.payload.body && msg.payload.body.data) {
                      html = tryDecode(msg.payload.body.data);
                    }
                    // if still no html, try to extract plain text from parts
                    if (!html && !textPlain) {
                      const flat = (msg.payload.parts || []).flatMap((p: any) => p.parts ? p.parts : [p]);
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
                return <div dangerouslySetInnerHTML={{ __html: html }} />;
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
