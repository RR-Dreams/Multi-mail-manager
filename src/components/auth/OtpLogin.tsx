import React, { useState } from 'react';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authAPI, apiClient } from '@/services/api';
import { useToast } from '@/hooks/use-toast';
import { useApp } from '@/context/AppContext';
import { useNavigate } from 'react-router-dom';

interface OtpLoginProps {
  label?: React.ReactNode;
  size?: 'sm' | 'lg';
  variant?: 'default' | 'outline' | 'secondary';
  className?: string;
}

export default function OtpLogin({ label = 'Sign In', size = 'lg', variant = 'default', className }: OtpLoginProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'phone' | 'verify'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { setUser } = useApp();
  const navigate = useNavigate();

  const handleRequest = async () => {
    const raw = phone || '';
    const trimmed = raw.trim();
    if (!trimmed) {
      toast({ title: 'Please enter your WhatsApp number' });
      return;
    }

    // Basic normalization: remove spaces, parentheses and dashes
    const normalized = trimmed.replace(/[\s()-]/g, '');

    // Require international format with leading + and country code to match common backend validation
    if (!normalized.startsWith('+')) {
      toast({ title: 'Include country code', description: 'Please include the country code (e.g. +1...)', variant: 'destructive' });
      return;
    }

    // First try the explicit phone-based helper (per OpenAPI). If it fails with 422,
    // fall back to the existing permissive payload permutations for resilience.
    const sendOtpWithFallback = async (phoneValue: string) => {
      try {
        return await authAPI.requestOtpPhone(phoneValue);
      } catch (e: any) {
        // If server responded with validation error, attempt legacy payload shapes
        if (e?.response?.status && e.response.status !== 422) throw e;
      }

      const candidates = [
        { phone_number: phoneValue },
        { phone: phoneValue },
        { whatsappNumber: phoneValue },
        { identifier: phoneValue },
      ];
      let lastError: any = null;
      for (const payload of candidates) {
        try {
          return await authAPI.requestOtp(payload as any);
        } catch (e: any) {
          lastError = e;
          if (e?.response?.status && e.response.status !== 422) throw e;
        }
      }
      if (lastError) throw lastError;
      throw new Error('All payload variations were rejected by server');
    };

    try {
      setLoading(true);
      await sendOtpWithFallback(normalized);
      // store normalized phone in state so verify uses the exact value that succeeded
      setPhone(normalized);
      setStep('verify');
      toast({ title: 'OTP sent', description: `A one-time code was sent to ${normalized} via WhatsApp` });
    } catch (err: any) {
      // Show server validation error when available so we can see why 422 was returned
      const serverMessage = extractServerMessage(err?.response?.data) || err?.message;
      console.error('requestOtp failed:', err?.response || err);
      toast({
        title: 'Failed to request OTP',
        description: typeof serverMessage === 'string' ? serverMessage : String(serverMessage),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!otp.trim()) return;
    // prepare verification with the normalized phone in state (set during request)
    const phoneValue = phone;
    const sendVerifyWithFallback = async (phoneVal: string, otpVal: string) => {
      try {
        return await authAPI.verifyOtpPhone(phoneVal, otpVal);
      } catch (e: any) {
        // If non-validation error, rethrow. Otherwise fall back to legacy permutations.
        if (e?.response?.status && e.response.status !== 422) throw e;
      }

      const phoneKeys = ['phone_number', 'phone', 'whatsappNumber', 'identifier'];
      const codeKeys = ['code', 'otp'];

      let lastError: any = null;
      for (const pk of phoneKeys) {
        for (const ck of codeKeys) {
          const payload: any = {};
          payload[pk] = phoneVal;
          payload[ck] = otpVal;
          try {
            return await authAPI.verifyOtp(payload as any);
          } catch (e: any) {
            lastError = e;
            if (e?.response?.status && e.response.status !== 422) throw e;
          }
        }
      }
      if (lastError) throw lastError;
      throw new Error('All verification payload variations were rejected by server');
    };

    try {
      setLoading(true);
      const res = await sendVerifyWithFallback(phoneValue, otp.trim());
      const token = res.data?.token || res.data;
      if (token) {
        // Normalize token value (could be a string or an object with access_token / token)
        let accessToken: string | null = null;
        try {
          if (typeof token === 'string') accessToken = token;
          else if (token.access_token) accessToken = token.access_token;
          else if (token.token) accessToken = token.token;
        } catch (e) {
          // fallback
          accessToken = String(token);
        }

        // Persist tokens via helpers
        authAPI.setToken(token as any);
        // If a refresh token is present in the response object, persist it as well
        try {
          const maybeRefresh = (token as any)?.refresh_token || (token as any)?.refreshToken;
          if (maybeRefresh) authAPI.setRefreshToken(maybeRefresh);
        } catch (e) {
          /* ignore */
        }

        // Immediately call /users/me with an explicit Authorization header using extracted token
        if (accessToken) {
          try {
            const userRes = await apiClient.get('/users/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            setUser(userRes.data || userRes.data.user || null);
          } catch (e) {
            // If this fails, we'll still proceed; AppContext will attempt auth-check/refresh on mount
            console.error('Immediate user fetch after OTP verify failed:', e);
          }
        }

        setOpen(false);
        navigate('/connect-email');
        toast({ title: 'Signed in', description: 'Welcome back' });
        return;
      }
  toast({ title: 'Signed in', description: 'Authenticated' });
  setOpen(false);
  navigate('/connect-email');
    } catch (err: any) {
      const serverMessage = extractServerMessage(err?.response?.data) || err?.message;
      console.error('verifyOtp failed:', err?.response || err);
      toast({ title: 'Error', description: typeof serverMessage === 'string' ? serverMessage : String(serverMessage), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Helper to extract readable server validation messages (FastAPI / Pydantic style)
  const extractServerMessage = (data: any) => {
    if (!data) return null;
    if (typeof data === 'string') return data;
    if (Array.isArray(data)) return data.join('; ');
    if (data.detail && Array.isArray(data.detail)) {
      return data.detail.map((d: any) => d.msg || JSON.stringify(d)).join('; ');
    }
    return data.message || JSON.stringify(data);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setStep('phone'); setPhone(''); setOtp(''); } }}>
      <DialogTrigger asChild>
        <Button size={size} variant={variant} className={`gap-2 ${className || ''}`}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign in with OTP</DialogTitle>
          <DialogDescription>
            Enter your WhatsApp number to receive a one-time code. This will sign you into the app.
          </DialogDescription>
        </DialogHeader>

        {step === 'phone' ? (
          <div className="space-y-4 mt-4">
            <Input placeholder="+1234567890 (WhatsApp)" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <div className="flex justify-end">
              <Button onClick={handleRequest} disabled={loading}>
                Send code
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 mt-4">
            <Input placeholder="Enter code" value={otp} onChange={(e) => setOtp(e.target.value)} />
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep('phone')} disabled={loading}>
                Back
              </Button>
              <Button onClick={handleVerify} disabled={loading}>
                Verify & Sign in
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
