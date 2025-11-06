import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { filterAPI } from '@/services/api';

interface Props {
  filterId: string | number | null;
  open: boolean;
  onClose: () => void;
  onSaved?: (updated: any) => void;
}

export default function FilterEditModal({ filterId, open, onClose, onSaved }: Props) {
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !filterId) return;
    setLoading(true);
    setError(null);
    filterAPI.getFilter(filterId)
      .then((res) => setFilter(res.data))
      .catch((err) => setError(err?.response?.data?.message || err.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [open, filterId]);

  const handleSave = async () => {
    if (!filterId) return;
    setLoading(true);
    try {
      const payload: any = {
        name: filter.name,
        filter_type: filter.filter_type,
        conditions: filter.conditions,
        priority: filter.priority,
        enabled: filter.enabled,
        action_type: filter.action_type,
      };
      const res = await filterAPI.updateFilter(filterId, payload);
      onSaved?.(res.data);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err.message || 'Failed to save');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl p-6 bg-background rounded-lg shadow-lg">
        <h3 className="text-lg font-semibold mb-4">Edit Filter</h3>
        {error && <p className="text-sm text-destructive mb-2">{error}</p>}
        {loading && !filter ? (
          <p>Loading...</p>
        ) : (
          <> 
            <div className="space-y-3">
              <div>
                <Label>Name</Label>
                <Input value={filter?.name || ''} onChange={(e) => setFilter({ ...filter, name: (e.target as HTMLInputElement).value })} />
              </div>

              <div>
                <Label>Filter Type</Label>
                <select className="w-full rounded-md border border-input px-3 py-2" value={filter?.filter_type || 'custom'} onChange={(e) => setFilter({ ...filter, filter_type: (e.target as HTMLSelectElement).value })}>
                  <option value="sender">Sender</option>
                  <option value="subject">Subject</option>
                  <option value="body">Body</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div>
                <Label>Sender</Label>
                <Input value={filter?.conditions?.sender?.join(',') || ''} onChange={(e) => setFilter({ ...filter, conditions: { ...filter.conditions, sender: (e.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) } })} />
              </div>

              <div>
                <Label>Subject Contains</Label>
                <Input value={filter?.conditions?.subject_contains?.join(',') || ''} onChange={(e) => setFilter({ ...filter, conditions: { ...filter.conditions, subject_contains: (e.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) } })} />
              </div>

              <div>
                <Label>Body Contains</Label>
                <Input value={filter?.conditions?.body_contains?.join(',') || ''} onChange={(e) => setFilter({ ...filter, conditions: { ...filter.conditions, body_contains: (e.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) } })} />
              </div>

              <div>
                <Label>Sender Domain</Label>
                <Input value={filter?.conditions?.sender_domain?.join(',') || ''} onChange={(e) => setFilter({ ...filter, conditions: { ...filter.conditions, sender_domain: (e.target as HTMLInputElement).value.split(',').map(s => s.trim()).filter(Boolean) } })} />
              </div>

              <div>
                <Label>Priority (0-100)</Label>
                <Input type="number" value={filter?.priority ?? ''} onChange={(e) => setFilter({ ...filter, priority: Number((e.target as HTMLInputElement).value) })} />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Enabled</Label>
                </div>
                <Switch checked={!!filter?.enabled} onCheckedChange={(val) => setFilter({ ...filter, enabled: !!val })} />
              </div>

            </div>

            <div className="mt-4 flex justify-end gap-3">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button onClick={handleSave} disabled={loading}>{loading ? 'Saving...' : 'Save'}</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
