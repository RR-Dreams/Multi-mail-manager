import { Mail, CheckCircle, Zap, Shield, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { authAPI } from '@/services/api';
import { useApp } from '@/context/AppContext';

const features = [
  {
    icon: Mail,
    title: 'Unified Inbox',
    description: 'Manage multiple Gmail accounts in one beautiful dashboard',
  },
  {
    icon: Zap,
    title: 'Smart Filters',
    description: 'Automatically detect and highlight important emails',
  },
  {
    icon: CheckCircle,
    title: 'Real-time Alerts',
    description: 'Get instant notifications for critical emails via WhatsApp',
  },
  {
    icon: Shield,
    title: 'Secure & Private',
    description: 'Your data is encrypted and never shared with third parties',
  },
];

export default function Landing() {
  const navigate = useNavigate();

  const { setUser } = useApp();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<0 | 1>(0); // 0 = enter phone, 1 = enter code
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOtpModal, setShowOtpModal] = useState(false);

  const handleRequestOtp = async () => {
    setError(null);
    if (!phone) {
      setError('Please enter phone number in E.164 format (eg. +15551234567)');
      return;
    }
    setLoading(true);
    try {
      await authAPI.requestOtp({ phone_number: phone });
      setStep(1);
    } catch (err: any) {
      console.error('requestOtp error', err);
      const serverMsg = err?.response?.data?.message || err?.response?.data || err?.message;
      setError(typeof serverMsg === 'string' ? serverMsg : JSON.stringify(serverMsg));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!code) {
      setError('Please enter the verification code');
      return;
    }
    setLoading(true);
    try {
      const res = await authAPI.verifyOtp({ phone_number: phone, code });
      // Try to extract a token from response (scan common fields and nested)
      const extractToken = (obj: any): string | null => {
        if (!obj || typeof obj !== 'object') return null;
        const keys = Object.keys(obj);
        for (const k of keys) {
          const v = obj[k];
          if (typeof v === 'string' && /token|access|auth/i.test(k)) return v;
          if (typeof v === 'string' && /eyJ[A-Za-z0-9_-]{10,}/.test(v)) return v; // possible JWT
          if (typeof v === 'object') {
            const nested = extractToken(v);
            if (nested) return nested;
          }
        }
        return null;
      };

      const token = extractToken(res?.data) || res?.data?.access_token || res?.data?.token || res?.data?.accessToken || res?.data?.authToken;
      if (token) {
        localStorage.setItem('authToken', token);
      }

      // fetch current user and set in context
      try {
        const userRes = await authAPI.getCurrentUser();
        setUser(userRes.data);
        // redirect to connect email flow
        navigate('/connect-email');
        return;
      } catch (userErr: any) {
        console.warn('getCurrentUser failed after verify:', userErr);
        // If server supports refresh token flow, try refresh once
        try {
          await authAPI.refreshToken();
          const userRes2 = await authAPI.getCurrentUser();
          setUser(userRes2.data);
          navigate('/connect-email');
          return;
        } catch (refreshErr: any) {
          console.error('Refresh attempt failed', refreshErr);
          // fall through to show error below
        }
      }
      setError('Verification succeeded but authentication could not be established. Check server response or cookies.');
    } catch (err: any) {
      console.error('verifyOtp error', err);
      const serverMsg = err?.response?.data?.message || err?.response?.data || err?.message;
      setError(typeof serverMsg === 'string' ? serverMsg : JSON.stringify(serverMsg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              Multi-Inbox AI Manager
            </span>
          </div>
          <Button onClick={() => { setStep(0); setShowOtpModal(true); }} variant="outline">
            Sign In
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-6 py-20 md:py-32">
        <div className="max-w-4xl mx-auto text-center animate-fade-in">
          <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-primary bg-clip-text text-transparent">
            Manage All Your Emails
            <br />
            In One Place
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground mb-10 max-w-2xl mx-auto">
            Connect multiple Gmail accounts, filter important messages, and never miss
            critical emails with AI-powered alerts.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" className="gap-2 shadow-glow" onClick={() => setShowOtpModal(true)}>
              <Mail className="h-5 w-5" />
              Sign In
              <ArrowRight className="h-5 w-5" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Learn More
            </Button>
          </div>

          {/* OTP Modal */}
          {showOtpModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div className="absolute inset-0 bg-black/40" onClick={() => setShowOtpModal(false)} />
              <div className="relative z-10 w-full max-w-md p-6 bg-background rounded-lg shadow-lg">
                <h3 className="text-lg font-semibold mb-4">Sign In with OTP</h3>
                {step === 0 ? (
                  <div className="space-y-3">
                    <Input
                      placeholder="Phone number (E.164) e.g. +15551234567"
                      value={phone}
                      onChange={(e) => setPhone((e.target as HTMLInputElement).value)}
                      disabled={loading}
                    />
                    <div className="flex gap-3">
                      <Button onClick={handleRequestOtp} size="lg" className="w-full" disabled={loading}>
                        Request Code
                      </Button>
                      <Button variant="ghost" onClick={() => setShowOtpModal(false)}>
                        Cancel
                      </Button>
                    </div>
                    {error && <p className="text-sm text-destructive">{error}</p>}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Input
                      placeholder="Enter verification code"
                      value={code}
                      onChange={(e) => setCode((e.target as HTMLInputElement).value)}
                      disabled={loading}
                    />
                    <div className="flex gap-3">
                      <Button onClick={handleVerifyOtp} size="lg" className="w-full" disabled={loading}>
                        Verify & Continue
                      </Button>
                      <Button variant="ghost" onClick={() => setStep(0)}>
                        Back
                      </Button>
                    </div>
                    {error && <p className="text-sm text-destructive">{error}</p>}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="container mx-auto px-6 py-20 bg-card rounded-3xl shadow-medium my-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Powerful Features</h2>
          <p className="text-xl text-muted-foreground">
            Everything you need to manage your emails efficiently
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, index) => (
            <div
              key={index}
              className="p-6 rounded-xl border border-border bg-background hover:shadow-medium transition-all duration-300 animate-scale-in"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="h-12 w-12 rounded-lg bg-gradient-primary flex items-center justify-center mb-4">
                <feature.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-6 py-20 text-center">
        <div className="max-w-3xl mx-auto bg-gradient-primary rounded-3xl p-12 shadow-glow">
          <h2 className="text-4xl font-bold text-primary-foreground mb-4">
            Ready to Get Started?
          </h2>
          <p className="text-xl text-primary-foreground/90 mb-8">
            Join thousands of users who are already managing their emails smarter
          </p>
          <Button
            onClick={() => { setStep(0); setShowOtpModal(true); }}
            size="lg"
            variant="secondary"
            className="gap-2"
          >
            <Mail className="h-5 w-5" />
            Sign In
            <ArrowRight className="h-5 w-5" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card/50 py-8">
        <div className="container mx-auto px-6 text-center text-muted-foreground">
          <p>&copy; 2025 Multi-Inbox AI Manager. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
