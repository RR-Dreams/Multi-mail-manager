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
  <div className="flex-1 overflow-auto email-scroll">
      {emails.map((email) => {
        const isSelected = selectedEmail?.id === email.id;
        return (
          <div
            key={email.id}
            onClick={() => onEmailClick(email)}
            // use CSS variables for exact colors requested; fallback classes keep other styles
            style={{
              backgroundColor: isSelected ? 'var(--email-item-selected-hex)' : 'var(--email-item-hex)'
            }}
            className={cn(
              'p-2 border-b border-border cursor-pointer transition-all duration-200 rounded-sm',
              'hover:brightness-110'
            )}
          >
            <div className="flex items-start gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onStarToggle(email.id);
                }}
                className="mt-0.5 hover:scale-110 transition-transform"
              >
                <Star
                  className={cn(
                    'h-4 w-4',
                    email.isStarred
                      ? 'fill-warning text-warning'
                      : 'text-muted-foreground'
                  )}
                />
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span className={cn(
                    'text-sm truncate',
                    !email.isRead && 'font-semibold'
                  )}>
                    {email.sender}
                  </span>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap ml-2">
                    {email.date}
                  </span>
                </div>

                <div className={cn(
                  'text-sm mb-0.5 truncate',
                  !email.isRead ? 'font-medium' : 'text-muted-foreground'
                )}>
                  {email.subject}
                </div>

                <p className="text-xs text-muted-foreground line-clamp-2 mb-1">
                  {email.preview}
                </p>

                <Badge variant="outline" className="text-[11px]">
                  {email.account}
                </Badge>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
