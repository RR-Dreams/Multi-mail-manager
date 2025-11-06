import { Star, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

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

interface EmailListProps {
  emails: Email[];
  selectedEmail: Email | null;
  onEmailClick: (email: Email) => void;
  onStarToggle: (emailId: string) => void;
}

export const EmailList = ({ emails, selectedEmail, onEmailClick, onStarToggle }: EmailListProps) => {
  if (emails.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <Mail className="h-16 w-16 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">No emails found</h3>
        <p className="text-sm text-muted-foreground">
          Try adjusting your search or filters
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      {emails.map((email) => (
        <div
          key={email.id}
          onClick={() => onEmailClick(email)}
          className={cn(
            'p-4 border-b border-border cursor-pointer transition-all duration-200',
            'hover:bg-accent/50',
            selectedEmail?.id === email.id ? 'bg-accent' : '',
            !email.isRead ? 'bg-muted/30' : ''
          )}
        >
          <div className="flex items-start gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onStarToggle(email.id);
              }}
              className="mt-1 hover:scale-110 transition-transform"
            >
              <Star
                className={cn(
                  'h-5 w-5',
                  email.isStarred
                    ? 'fill-warning text-warning'
                    : 'text-muted-foreground'
                )}
              />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className={cn(
                  'font-medium truncate',
                  !email.isRead && 'font-semibold'
                )}>
                  {email.sender}
                </span>
                <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                  {email.date}
                </span>
              </div>

              <div className={cn(
                'text-sm mb-1 truncate',
                !email.isRead ? 'font-medium' : 'text-muted-foreground'
              )}>
                {email.subject}
              </div>

              <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
                {email.preview}
              </p>

              <Badge variant="outline" className="text-xs">
                {email.account}
              </Badge>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
