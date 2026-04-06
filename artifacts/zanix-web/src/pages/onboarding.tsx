import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowLeft, CheckCircle2, Sparkles, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import FeatherLogo from '@/components/feather-logo';

const PERSONALITY_OPTIONS = [
  {
    id: 'analytical',
    name: 'Analytical',
    description: 'Data-driven, logical, precise',
    icon: '🔬',
    color: 'from-cyan-500/20 to-blue-500/20',
    borderColor: 'border-cyan-500/30',
    hoverColor: 'hover:border-cyan-500/50 hover:bg-cyan-500/5',
  },
  {
    id: 'creative',
    name: 'Creative',
    description: 'Imaginative, innovative, artistic',
    icon: '🎨',
    color: 'from-violet-500/20 to-pink-500/20',
    borderColor: 'border-violet-500/30',
    hoverColor: 'hover:border-violet-500/50 hover:bg-violet-500/5',
  },
  {
    id: 'friendly',
    name: 'Friendly',
    description: 'Warm, approachable, empathetic',
    icon: '😊',
    color: 'from-emerald-500/20 to-teal-500/20',
    borderColor: 'border-emerald-500/30',
    hoverColor: 'hover:border-emerald-500/50 hover:bg-emerald-500/5',
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'Formal, efficient, expert',
    icon: '💼',
    color: 'from-amber-500/20 to-orange-500/20',
    borderColor: 'border-amber-500/30',
    hoverColor: 'hover:border-amber-500/50 hover:bg-amber-500/5',
  },
];

const CHAT_BACKGROUNDS = [
  { id: 'default', name: 'Default', color: 'bg-gradient-to-br from-primary/10 via-transparent to-cyan-500/5' },
  { id: 'ocean', name: 'Ocean', color: 'bg-gradient-to-br from-cyan-900/20 via-blue-800/10 to-teal-900/15' },
  { id: 'forest', name: 'Forest', color: 'bg-gradient-to-br from-emerald-900/20 via-green-800/10 to-lime-900/15' },
  { id: 'sunset', name: 'Sunset', color: 'bg-gradient-to-br from-orange-900/20 via-amber-800/10 to-pink-900/15' },
  { id: 'midnight', name: 'Midnight', color: 'bg-gradient-to-br from-slate-900/40 via-slate-800/20 to-slate-900/30' },
  { id: 'nebula', name: 'Nebula', color: 'bg-gradient-to-br from-purple-900/20 via-violet-800/10 to-pink-900/15' },
];

interface OnboardingData {
  agentName: string;
  userBackground: string;
  userInterests: string[];
  agentPersonality: string;
  chatBackground: string;
}

export default function OnboardingPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<OnboardingData>({
    agentName: '',
    userBackground: '',
    userInterests: [],
    agentPersonality: 'friendly',
    chatBackground: 'default',
  });

  const [userName, setUserName] = useState('');

  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch('/api/auth/me', { 
          signal: AbortSignal.timeout(5000) 
        });
        
        if (res.status === 401) {
          setAuthError(true);
          setTimeout(() => setLocation('/'), 2000);
          return;
        }
        
        if (res.ok) {
          const { user } = await res.json();
          setUserName(user.name || '');
          
          // If onboarding already completed, redirect to chat
          if (user.onboardingCompleted) {
            setLocation('/chat');
            return;
          }
        } else {
          setAuthError(true);
          setTimeout(() => setLocation('/'), 2000);
        }
      } catch (error) {
        console.error('Failed to fetch user:', error);
        setAuthError(true);
        setTimeout(() => setLocation('/'), 2000);
      } finally {
        setInitializing(false);
      }
    };
    
    fetchUser();
  }, [setLocation]);

  const handleInterestToggle = (interest: string) => {
    setData(prev => ({
      ...prev,
      userInterests: prev.userInterests.includes(interest)
        ? prev.userInterests.filter(i => i !== interest)
        : [...prev.userInterests, interest],
    }));
  };

  const handleComplete = async () => {
    // Validation
    if (!data.agentName.trim()) {
      toast({ title: 'Validation Error', description: 'Agent name cannot be empty', variant: 'destructive' });
      return;
    }

    if (data.agentName.length < 2 || data.agentName.length > 50) {
      toast({ title: 'Validation Error', description: 'Agent name must be 2-50 characters', variant: 'destructive' });
      return;
    }

    if (!data.agentPersonality) {
      toast({ title: 'Validation Error', description: 'Please select an agent personality', variant: 'destructive' });
      return;
    }

    if (!data.chatBackground) {
      toast({ title: 'Validation Error', description: 'Please select a chat background', variant: 'destructive' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/profile/onboarding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: data.agentName.trim(),
          agentPersonality: data.agentPersonality,
          userInterests: data.userInterests,
          userBackground: data.userBackground.trim(),
          chatBackground: data.chatBackground,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || 'Failed to complete onboarding');
      }

      toast({ 
        title: 'Success', 
        description: `Welcome! ${data.agentName} is ready to chat with you.`,
        variant: 'default'
      });
      
      setTimeout(() => setLocation('/chat'), 800);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to save profile';
      console.error('Onboarding error:', error);
      toast({ 
        title: 'Error', 
        description: errorMessage, 
        variant: 'destructive' 
      });
    } finally {
      setLoading(false);
    }
  };

  const progressVariants = {
    initial: { scaleX: 0 },
    animate: { scaleX: (step / 4) as number },
  };

  // Auth error state
  if (authError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col items-center justify-center px-5">
        <div className="text-center space-y-4 max-w-md">
          <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">Authentication Required</h1>
          <p className="text-white/60">Please log in to continue with onboarding.</p>
          <p className="text-xs text-white/40">Redirecting...</p>
        </div>
      </div>
    );
  }

  // Loading skeleton
  if (initializing) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col animate-pulse">
        <div className="h-1 bg-primary/10" />
        <header className="border-b border-white/5 py-4 px-5 md:px-10">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-white/10" />
              <div className="h-4 w-32 rounded bg-white/10" />
            </div>
            <div className="h-4 w-16 rounded bg-white/10" />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center px-5 py-12">
          <div className="w-full max-w-2xl space-y-8">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-white/10 mx-auto" />
              <div className="space-y-3">
                <div className="h-8 bg-white/10 rounded w-2/3 mx-auto" />
                <div className="h-5 bg-white/10 rounded w-1/2 mx-auto" />
              </div>
            </div>
            <div className="bg-white/5 rounded-3xl p-8 space-y-6">
              <div className="h-6 bg-white/10 rounded w-2/5" />
              <div className="h-10 bg-white/10 rounded-xl" />
              <div className="h-10 bg-white/10 rounded-xl" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col">
      {/* Progress bar */}
      <motion.div
        className="h-1 bg-primary/30"
        variants={progressVariants}
        initial="initial"
        animate="animate"
        transition={{ duration: 0.5 }}
      />

      {/* Header */}
      <header className="border-b border-white/5 glass-elevated py-4 px-5 md:px-10 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center shrink-0">
              <FeatherLogo size={18} />
            </div>
            <span className="text-xs md:text-sm font-bold text-white/75 truncate">Zanix</span>
          </div>
          <div className="text-[10px] md:text-xs text-white/40 font-medium whitespace-nowrap">
            {step}/4
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center px-4 md:px-5 py-8 md:py-12">
        <div className="w-full max-w-2xl">
          <AnimatePresence mode="wait">
            {/* Step 1: Welcome & Agent Name */}
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="space-y-8"
              >
                <div className="text-center space-y-4">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 3, repeat: Infinity }}
                    className="w-20 h-20 rounded-3xl bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/25 flex items-center justify-center mx-auto"
                  >
                    <Sparkles className="w-10 h-10 text-primary" />
                  </motion.div>
                  <div>
                    <h1 className="text-3xl md:text-4xl font-display font-bold text-white mb-2">
                      Welcome, {userName}
                    </h1>
                    <p className="text-white/50 text-lg">
                      Let&apos;s create your perfect AI companion
                    </p>
                  </div>
                </div>

                <div className="glass-elevated rounded-3xl p-8 border border-white/6 space-y-6">
                  <div>
                    <label htmlFor="agent-name" className="text-sm font-semibold text-white mb-3 block">
                      What should we call your AI agent?
                    </label>
                    <input
                      id="agent-name"
                      type="text"
                      placeholder="e.g., Alex, Luna, Nexus..."
                      value={data.agentName}
                      onChange={(e) => setData(prev => ({ ...prev, agentName: e.target.value }))}
                      maxLength={50}
                      aria-label="Agent name"
                      aria-describedby="agent-name-hint"
                      className="w-full px-4 py-3 rounded-xl bg-white/8 border border-white/12 text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all duration-200"
                    />
                    <p id="agent-name-hint" className="text-xs text-white/35 mt-2">{data.agentName.length}/50 characters</p>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setStep(2)}
                    disabled={!data.agentName.trim()}
                    className="w-full py-3 rounded-xl bg-primary hover:bg-primary/90 disabled:bg-white/8 disabled:cursor-not-allowed text-white font-bold transition-all flex items-center justify-center gap-2 glow-lg active:scale-95 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 focus:ring-offset-background"
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* Step 2: User Profile */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="space-y-8"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-3xl md:text-4xl font-display font-bold text-white">
                    Tell us about yourself
                  </h2>
                  <p className="text-white/50">So {data.agentName} can understand you better</p>
                </div>

                <div className="glass-elevated rounded-3xl p-8 border border-white/6 space-y-6">
                  <div>
                    <label htmlFor="user-background" className="text-sm font-semibold text-white mb-3 block">
                      Your background (optional)
                    </label>
                    <textarea
                      id="user-background"
                      placeholder="Tell us about yourself, your background, profession, hobbies..."
                      value={data.userBackground}
                      onChange={(e) => setData(prev => ({ ...prev, userBackground: e.target.value }))}
                      maxLength={500}
                      rows={4}
                      aria-label="User background"
                      aria-describedby="background-hint"
                      className="w-full px-4 py-3 rounded-xl bg-white/8 border border-white/12 text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                    />
                    <p id="background-hint" className="text-xs text-white/35 mt-2">{data.userBackground.length}/500 characters</p>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-white mb-3 block">
                      Your main interests
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {['Technology', 'Business', 'Science', 'Arts', 'Sports', 'Travel', 'Food', 'Music', 'Learning'].map(interest => (
                        <motion.button
                          key={interest}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleInterestToggle(interest)}
                          className={cn(
                            'px-3 py-2 rounded-lg border transition-all text-sm font-medium',
                            data.userInterests.includes(interest)
                              ? 'bg-primary/25 border-primary/40 text-white'
                              : 'bg-white/6 border-white/12 text-white/60 hover:bg-white/12'
                          )}
                        >
                          {interest}
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setStep(1)}
                      className="flex-1 py-3 rounded-xl border border-white/12 hover:border-white/25 text-white font-bold transition-all flex items-center justify-center gap-2"
                    >
                      <ArrowLeft className="w-4 h-4" /> Back
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setStep(3)}
                      className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold transition-all flex items-center justify-center gap-2 glow-lg"
                    >
                      Continue <ArrowRight className="w-4 h-4" />
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 3: Agent Personality */}
            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="space-y-8"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-3xl md:text-4xl font-display font-bold text-white">
                    Choose {data.agentName}&apos;s personality
                  </h2>
                  <p className="text-white/50">How would you like them to interact?</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {PERSONALITY_OPTIONS.map(personality => (
                    <motion.button
                      key={personality.id}
                      whileHover={{ scale: 1.02, y: -4 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setData(prev => ({ ...prev, agentPersonality: personality.id }))}
                      className={cn(
                        'p-6 rounded-2xl border transition-all text-left group',
                        data.agentPersonality === personality.id
                          ? `bg-gradient-to-br ${personality.color} ${personality.borderColor} border-2`
                          : `bg-white/5 border-white/10 hover:bg-white/8 ${personality.hoverColor}`
                      )}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <span className="text-3xl">{personality.icon}</span>
                        {data.agentPersonality === personality.id && (
                          <CheckCircle2 className="w-5 h-5 text-primary" />
                        )}
                      </div>
                      <h3 className="font-bold text-white mb-1">{personality.name}</h3>
                      <p className="text-xs text-white/50">{personality.description}</p>
                    </motion.button>
                  ))}
                </div>

                <div className="flex gap-3 pt-4">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setStep(2)}
                    className="flex-1 py-3 rounded-xl border border-white/12 hover:border-white/25 text-white font-bold transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setStep(4)}
                    className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold transition-all flex items-center justify-center gap-2 glow-lg"
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* Step 4: Chat Background */}
            {step === 4 && (
              <motion.div
                key="step-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.35 }}
                className="space-y-8"
              >
                <div className="text-center space-y-2">
                  <h2 className="text-3xl md:text-4xl font-display font-bold text-white">
                    Choose your chat background
                  </h2>
                  <p className="text-white/50">Personalize your conversation space</p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {CHAT_BACKGROUNDS.map(bg => (
                    <motion.button
                      key={bg.id}
                      whileHover={{ scale: 1.05, y: -4 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setData(prev => ({ ...prev, chatBackground: bg.id }))}
                      className={cn(
                        'relative aspect-square rounded-2xl overflow-hidden border-2 transition-all group',
                        data.chatBackground === bg.id
                          ? 'border-primary shadow-[0_0_24px_hsl(260_84%_63%/0.3)]'
                          : 'border-white/10 hover:border-white/25'
                      )}
                    >
                      <div className={cn('absolute inset-0', bg.color)} />
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <p className="text-sm font-semibold text-white/80">{bg.name}</p>
                        {data.chatBackground === bg.id && (
                          <CheckCircle2 className="w-5 h-5 text-primary mt-2" />
                        )}
                      </div>
                    </motion.button>
                  ))}
                </div>

                <div className="glass-elevated rounded-3xl p-6 border border-white/6">
                  <p className="text-sm text-white/60 mb-4">Preview:</p>
                  <div className={cn(
                    'relative h-32 rounded-2xl border border-white/10 flex items-center justify-center overflow-hidden',
                    CHAT_BACKGROUNDS.find(bg => bg.id === data.chatBackground)?.color
                  )}>
                    <p className="text-xs text-white/50">Chat preview with {CHAT_BACKGROUNDS.find(bg => bg.id === data.chatBackground)?.name.toLowerCase()} theme</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setStep(3)}
                    className="flex-1 py-3 rounded-xl border border-white/12 hover:border-white/25 text-white font-bold transition-all flex items-center justify-center gap-2"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleComplete}
                    disabled={loading}
                    className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary/90 disabled:bg-white/8 disabled:cursor-not-allowed text-white font-bold transition-all flex items-center justify-center gap-2 glow-lg"
                  >
                    {loading ? (
                      <>
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity }}
                          className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full"
                        />
                        Setting up...
                      </>
                    ) : (
                      <>
                        Start Chatting <CheckCircle2 className="w-4 h-4" />
                      </>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-white/2 py-4 px-4 md:px-10 text-center text-[11px] md:text-xs text-white/40">
        <p>You can update these settings anytime in your profile</p>
      </footer>
    </div>
  );
}
