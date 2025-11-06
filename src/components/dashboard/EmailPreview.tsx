import { Mail, Star, Reply, Forward, Trash2, Archive } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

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
      {/* Email Actions */}
      <div className="p-4 border-b border-border bg-card flex items-center gap-2">
        <Button variant="ghost" size="sm" className="gap-2">
          <Reply className="h-4 w-4" />
          Reply
        </Button>
        <Button variant="ghost" size="sm" className="gap-2">
          <Forward className="h-4 w-4" />
          Forward
        </Button>
        <Separator orientation="vertical" className="h-6 mx-2" />
        <Button variant="ghost" size="sm">
          <Archive className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm">
          <Trash2 className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm">
          <Star className={email.isStarred ? 'h-4 w-4 fill-warning text-warning' : 'h-4 w-4'} />
        </Button>
      </div>

      {/* Email Header */}
      <div className="p-6 border-b border-border bg-card">
        <h1 className="text-2xl font-bold mb-4">{email.subject}</h1>
        
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-primary flex items-center justify-center">
              <span className="text-sm font-semibold text-primary-foreground">
                {email.sender.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
              </span>
            </div>
            <div>
              <div className="font-medium">{email.sender}</div>
              <div className="text-sm text-muted-foreground">{email.senderEmail}</div>
            </div>
          </div>
          
          <div className="text-right">
            <div className="text-sm text-muted-foreground">{email.date}</div>
            <Badge variant="outline" className="mt-1">
              {email.account}
            </Badge>
          </div>
        </div>
      </div>

      {/* Email Body */}
      <div className="flex-1 overflow-auto p-6">
        <div className="prose prose-sm max-w-none">
          <p className="text-foreground leading-relaxed">
            {email.preview || 'No preview available.'}
          </p>
        </div>
      </div>
    </div>
  );
};
