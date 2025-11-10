import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Plus, Trash2 } from 'lucide-react';
import { filterAPI } from '@/services/api';
import FilterEditModal from '@/components/filters/FilterEditModal';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';

interface Filter {
  id: string;
  name?: string;
  filter_type?: string;
  conditions?: Record<string, string[] | string>;
  action_type?: string;
  priority?: number;
  enabled?: boolean;
}

export default function Settings() {
  const [filters, setFilters] = useState<Filter[]>([]);
  // New filter form state
  const [filterType, setFilterType] = useState<'sender' | 'subject' | 'body' | 'custom'>('custom');
  const [senderInput, setSenderInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [senderDomainInput, setSenderDomainInput] = useState('');
  const [priorityInput, setPriorityInput] = useState<string>('');
  const [editFilterId, setEditFilterId] = useState<string | number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<{ conditions?: string; priority?: string }>({});
  const { toast } = useToast();

  // derived enabled flags for the modal inputs
  const senderEnabled = filterType === 'custom' || filterType === 'sender';
  const senderDomainEnabled = filterType === 'custom' || filterType === 'sender';
  const subjectEnabled = filterType === 'custom' || filterType === 'subject';
  const bodyEnabled = filterType === 'custom' || filterType === 'body';

  // When the filterType changes, auto-clear any inputs that are now disabled.
  // This prevents stale values in disabled fields from being accidentally submitted.
  useEffect(() => {
    if (!senderEnabled) setSenderInput('');
    if (!senderDomainEnabled) setSenderDomainInput('');
    if (!subjectEnabled) setSubjectInput('');
    if (!bodyEnabled) setBodyInput('');
    // keep priority alone — user might want to keep priority between type swaps
  }, [filterType]);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const filtersRes = await filterAPI.getFilters();
      const fetched = filtersRes?.data?.filters || filtersRes?.data || [];
      setFilters(fetched || generateDefaultFilters());
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      setFilters(generateDefaultFilters());
    }
  };

  const generateDefaultFilters = (): Filter[] => {
    return [];
  };

  const handleAddFilter = async () => {
    setErrors({});

  // build conditions based on inputs — only include enabled fields
  const conditions: Record<string, string[]> = {};
  if (senderEnabled && senderInput.trim()) conditions.sender = senderInput.split(',').map(s => s.trim()).filter(Boolean);
  if (subjectEnabled && subjectInput.trim()) conditions.subject_contains = subjectInput.split(',').map(s => s.trim()).filter(Boolean);
  if (bodyEnabled && bodyInput.trim()) conditions.body_contains = bodyInput.split(',').map(s => s.trim()).filter(Boolean);
  if (senderDomainEnabled && senderDomainInput.trim()) conditions.sender_domain = senderDomainInput.split(',').map(s => s.trim()).filter(Boolean);

    if (!Object.keys(conditions).length) {
      setErrors(prev => ({ ...prev, conditions: 'Please provide at least one condition' }));
      return;
    }

    const derivedName = senderInput || subjectInput || bodyInput || senderDomainInput || 'Custom Filter';
    const payload: any = {
      name: derivedName,
      filter_type: filterType,
      conditions,
      action_type: 'whatsapp',
    };
    if (priorityInput.trim()) {
      const p = Number(priorityInput);
      if (Number.isNaN(p) || p < 0 || p > 100) {
        setErrors(prev => ({ ...prev, priority: 'Priority must be a number between 0 and 100' }));
        return;
      }
      payload.priority = p;
    }

    setIsSaving(true);
    try {
      await filterAPI.createFilter(payload);
      // refresh canonical list from server
      await fetchSettings();
      // clear inputs
      setSenderInput(''); setSubjectInput(''); setBodyInput(''); setSenderDomainInput(''); setPriorityInput('');
      setIsAddOpen(false);
      toast({ title: 'Filter Added', description: `${derivedName} created` });
    } catch (err: any) {
      console.error('Create filter failed', err);
      toast({ title: 'Error', description: err?.response?.data?.detail || 'Failed to create filter', variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFilter = async (filterId: string) => {
    const filter = filters.find(f => f.id === filterId);
    if (!filter) return;
    try {
      await filterAPI.updateFilter(filterId, { enabled: !filter.enabled });
      setFilters(filters.map(f => f.id === filterId ? { ...f, enabled: !f.enabled } : f));
    } catch (error) {
      console.error('Failed to toggle filter:', error);
      toast({ title: 'Error', description: 'Failed to update filter', variant: 'destructive' });
    }
  };

  const handleDeleteFilter = async (filterId: string) => {
    try {
      await filterAPI.deleteFilter(filterId);
      setFilters(filters.filter(f => f.id !== filterId));
      
      toast({
        title: 'Filter Removed',
        description: 'Filter has been deleted',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete filter',
        variant: 'destructive',
      });
    }
  };

  const handleOpenEdit = (id: string | number) => {
    setEditFilterId(id);
    setEditOpen(true);
  };

  const handleAfterSave = (updated: any) => {
    // refresh list to get canonical server copy
    fetchSettings();
  };

  const handleSaveNotifications = async () => {
    // notifications removed — kept for compatibility if needed later
    return;
  };

  return (
    <DashboardLayout>
      <div className="p-8 max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Settings</h1>
          <p className="text-muted-foreground">
            Manage your email filters and notification preferences
          </p>
        </div>

        {/* Email Filters */}
  <Card className="p-6 rounded-xl bg-[rgba(255,255,255,0.02)] backdrop-blur-sm border border-white/10">
          <h2 className="text-2xl font-semibold mb-4">Email Filters</h2>
          <p className="text-muted-foreground mb-6">
            Create filters by choosing a type and providing conditions. Conditions accept comma-separated values.
          </p>

          <div className="flex items-center justify-between mb-6">            <div>
              <Button onClick={() => setIsAddOpen(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                Add Filter
              </Button>
            </div>
          </div>

          {/* Add Filter Modal */}
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogContent className="bg-[rgba(11,18,42,0.92)] backdrop-blur-xl border border-white/10 sm:rounded-xl">
              <DialogHeader>
                <DialogTitle className="text-[#8DEBFF]">Create Filter</DialogTitle>
                <DialogDescription>
                  Choose a filter type, add one or more conditions (comma-separated), and an optional priority (0-100).
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 space-y-4">
                <div>
                  <Label>Filter Type</Label>
                  <select className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 focus:outline-none focus:border-white/20" value={filterType} onChange={(e) => setFilterType(e.target.value as any)}>
                    <option value="sender">Sender</option>
                    <option value="subject">Subject</option>
                    <option value="body">Body</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div>
                  <Label>Priority (0-100)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      inputMode="numeric"
                      pattern="\d*"
                      value={priorityInput}
                      className="bg-white/5 border-white/10 focus-visible:ring-0 focus:border-white/20"
                      onChange={(e) => {
                        // Keep value as string to preserve partial input while typing
                        setPriorityInput((e.target as HTMLInputElement).value);
                        setErrors(prev => ({ ...prev, priority: undefined }));
                      }}
                      onWheel={(e) => {
                        // Prevent accidental value changes via mouse wheel when focused
                        (e.currentTarget as HTMLInputElement).blur();
                      }}
                      placeholder="optional"
                    />
                    {errors.priority ? <p className="text-sm text-destructive mt-1">{errors.priority}</p> : null}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <Label>Sender</Label>
                    <Input placeholder="alice@example.com, bob@org.com" value={senderInput} onChange={(e) => { setSenderInput(e.target.value); setErrors(prev => ({ ...prev, conditions: undefined })); }} disabled={!senderEnabled} className="bg-white/5 border-white/10 focus-visible:ring-0 focus:border-white/20 disabled:opacity-60" />
                  </div>
                  <div>
                    <Label>Sender Domain</Label>
                    <Input placeholder="example.com, org.com" value={senderDomainInput} onChange={(e) => { setSenderDomainInput(e.target.value); setErrors(prev => ({ ...prev, conditions: undefined })); }} disabled={!senderDomainEnabled} className="bg-white/5 border-white/10 focus-visible:ring-0 focus:border-white/20 disabled:opacity-60" />
                  </div>
                  <div>
                    <Label>Subject Contains</Label>
                    <Input placeholder="invoice, urgent" value={subjectInput} onChange={(e) => { setSubjectInput(e.target.value); setErrors(prev => ({ ...prev, conditions: undefined })); }} disabled={!subjectEnabled} className="bg-white/5 border-white/10 focus-visible:ring-0 focus:border-white/20 disabled:opacity-60" />
                  </div>
                  <div>
                    <Label>Body Contains</Label>
                    <Input placeholder="payment received, congratulations" value={bodyInput} onChange={(e) => { setBodyInput(e.target.value); setErrors(prev => ({ ...prev, conditions: undefined })); }} disabled={!bodyEnabled} className="bg-white/5 border-white/10 focus-visible:ring-0 focus:border-white/20 disabled:opacity-60" />
                  </div>
                </div>
                {errors.conditions ? <p className="text-sm text-destructive mt-1">{errors.conditions}</p> : null}
              </div>

              <DialogFooter>
                <div className="flex w-full justify-end gap-2">
                  <Button variant="ghost" onClick={() => setIsAddOpen(false)} disabled={isSaving}>Cancel</Button>
                  <Button onClick={handleAddFilter} disabled={isSaving} className="gap-2">
                    <Plus className="h-4 w-4" />
                    {isSaving ? 'Saving...' : 'Add Filter'}
                  </Button>
                </div>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Separator className="my-6" />

          <div className="space-y-3">
            {filters.map((filter) => (
              <div
                key={filter.id}
                className="flex items-center justify-between p-3 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Switch checked={!!filter.enabled} onCheckedChange={() => handleToggleFilter(filter.id)} />
                  <div>
                    <div className="font-medium">{filter.name || filter.id}</div>
                    <div className="text-sm text-muted-foreground">{filter.filter_type || ''}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteFilter(filter.id)} className="text-destructive hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(filter.id)} className="ml-2">Edit</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Notifications section removed per request */}
      </div>
      <FilterEditModal
        filterId={editFilterId}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={handleAfterSave}
      />
    </DashboardLayout>
  );
}
