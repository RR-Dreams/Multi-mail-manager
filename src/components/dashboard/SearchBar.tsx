import { Search, Filter } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onFilterChange: (filter: string) => void;
  currentFilter: string;
}

const filters = [
  { value: 'all', label: 'All Mail' },
  { value: 'unread', label: 'Unread' },
  { value: 'starred', label: 'Starred' },
  { value: 'important', label: 'Important' },
];

export const SearchBar = ({ value, onChange, onFilterChange, currentFilter }: SearchBarProps) => {
  return (
    <div className="p-4 border-b border-border bg-card space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search emails..."
          className="pl-10 bg-background"
        />
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-start gap-2">
            <Filter className="h-4 w-4" />
            {filters.find(f => f.value === currentFilter)?.label || 'All Mail'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56 bg-popover">
          {filters.map((filter) => (
            <DropdownMenuItem
              key={filter.value}
              onClick={() => onFilterChange(filter.value)}
              className={currentFilter === filter.value ? 'bg-accent' : ''}
            >
              {filter.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
