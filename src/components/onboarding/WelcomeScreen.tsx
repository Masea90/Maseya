import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { track } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { useUser } from '@/contexts/UserContext';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { WELCOME_COPY as COPY } from '@/content/welcome';

export const ONBOARDING_SKIP_KEY = 'maseya_onboarding_skipped';

/** Each clip falls back independently; the shared pause state controls both. */
const WelcomeDemo = ({ src, poster, label, paused }: {
  src: string;
  poster: string;
  label: string;
  paused: boolean;
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || reduced || failed) return;
    if (paused) video.pause();
    else void video.play().catch(() => setFailed(true));
  }, [paused, reduced, failed]);

  return (
    <div className="relative min-w-0 aspect-[388/660] overflow-hidden rounded-2xl">
      {reduced || failed ? (
        <img src={poster} alt="" className="h-full w-full object-cover" />
      ) : (
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          src={src}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden
          onError={() => setFailed(true)}
        />
      )}
      <span className="absolute left-2 top-2 rounded-full bg-foreground/70 px-2 py-1 text-xs font-semibold text-white">
        {label}
      </span>
    </div>
  );
};

export const WelcomeScreen = () => {
  const navigate = useNavigate();
  const { user } = useUser();
  const c = COPY[user.language] ?? COPY.es;
  const scoreWords = {
    es: { fair: 'Regular', excellent: 'Excelente', good: 'Bien' },
    en: { fair: 'Fair', excellent: 'Excellent', good: 'Good' },
    fr: { fair: 'Moyen', excellent: 'Excellent', good: 'Bon' },
  }[user.language] ?? { fair: 'Regular', excellent: 'Excelente', good: 'Bien' };
  const [paused, setPaused] = useState(false);

  const viewTracked = useRef(false);
  useEffect(() => {
    if (viewTracked.current) return;
    viewTracked.current = true;
    track('welcome_view', { language: user.language });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignup = () => {
    track('welcome_signup_cta', { language: user.language });
    navigate('/login?mode=signup');
  };

  const handleScan = () => {
    try {
      localStorage.setItem(ONBOARDING_SKIP_KEY, '1');
    } catch {
      /* ignore storage errors (private mode) */
    }
    track('welcome_cta', { language: user.language });
    navigate('/scan');
  };

  return (
    <div className="min-h-[100dvh] bg-[hsl(var(--ms-surface-page))] text-center text-[hsl(var(--ms-ink))] pt-safe pb-safe">
      <div className="mx-auto w-full max-w-lg px-4">
        <header className="pt-6 pb-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center mb-8">
            <div />
            <div className="flex items-center justify-center gap-2 text-primary">
              <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-lg">🌿</span>
              <span className="font-display font-bold tracking-normal">{c.brand}</span>
            </div>
            <div className="flex justify-end"><LanguageSwitcher variant="dark" /></div>
          </div>
          <h1 className="font-['Fraunces'] text-[38px] sm:text-5xl font-bold leading-[1.08] tracking-normal mb-4">
            {c.titleTop}
          </h1>
          <p className="text-lg leading-7 mb-3">{c.subtitle}<span className="font-semibold text-[hsl(var(--ms-personal))]">{c.subtitleAccent}</span></p>
          <p className="text-base leading-6 text-[hsl(var(--ms-ink-muted))]">{c.personalIntro}</p>
        </header>

        <section className="space-y-4 text-left mb-6">
          {[
            { label: c.ex1Label, general: c.ex1aCond, personal: c.ex1bCond, a: c.ex1aVerdict, b: c.ex1bVerdict, aWord: scoreWords.fair, bWord: '', aColor: 'text-[hsl(var(--ms-score-fair))]', bColor: 'text-[hsl(var(--ms-score-bad))]' },
            { label: c.ex2Label, general: c.ex2aCond, personal: c.ex2bCond, a: c.ex2aVerdict, b: c.ex2bVerdict, aWord: scoreWords.excellent, bWord: scoreWords.good, aColor: 'text-[hsl(var(--ms-score-excellent))]', bColor: 'text-[hsl(var(--ms-score-good))]' },
          ].map(example => (
            <article key={example.label} className="overflow-hidden rounded-2xl border border-[hsl(var(--ms-border-hairline))]">
              <h2 className="px-4 py-4 font-['Fraunces'] text-[22px] font-semibold tracking-normal">{example.label}</h2>
              <div className="flex items-center justify-between gap-3 bg-[hsl(var(--ms-surface-raised))] px-4 py-3">
                <p className="text-sm leading-5">{example.general}</p>
                <p className={`shrink-0 text-right ${example.aColor}`}>
                  <span className="block font-['Fraunces'] text-2xl font-semibold">{example.a}</span>
                  <span className="block text-xs font-semibold">{example.aWord}</span>
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 bg-[hsl(var(--ms-personal-soft))] px-4 py-3">
                <p className="text-sm leading-5 font-medium text-[hsl(var(--ms-personal))]">{example.personal}</p>
                <p className={`shrink-0 text-right ${example.bColor}`}>
                  <span className={`block text-2xl font-semibold ${example.bWord ? "font-['Fraunces']" : ''}`}>{example.b}</span>
                  {example.bWord && <span className="block text-xs font-semibold">{example.bWord}</span>}
                </p>
              </div>
            </article>
          ))}
        </section>

        <p className="mb-3 text-sm leading-6 font-medium text-[hsl(var(--ms-ink-muted))]">{c.trust}</p>
        <p className="mb-8 text-sm leading-6 text-[hsl(var(--ms-ink-muted))]">{c.reach}</p>

        <div className="relative grid grid-cols-1 gap-6">
          <div>
          <WelcomeDemo
            src="/maseya_bienvenida_cosmetica.mp4"
            poster="/maseya_bienvenida_cosmetica_poster.jpg"
            label={c.cosmeticsLabel}
            paused={paused}
          />
          <p className="pt-3 text-sm leading-6 text-[hsl(var(--ms-ink-muted))]">{c.cosmeticsExplanation}</p>
          </div>
          <div>
          <WelcomeDemo
            src="/maseya_bienvenida_alimentacion.mp4"
            poster="/maseya_bienvenida_alimentacion_poster.jpg"
            label={c.foodLabel}
            paused={paused}
          />
          <p className="pt-3 text-sm leading-6 text-[hsl(var(--ms-ink-muted))]">{c.foodExplanation}</p>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="absolute right-2 top-2 h-[30px] w-[30px] rounded-full bg-foreground/70 p-0 text-white hover:bg-foreground/90 hover:text-white"
            aria-label={paused ? c.resumeVideos : c.pauseVideos}
            title={paused ? c.resumeVideos : c.pauseVideos}
            onClick={() => setPaused(value => !value)}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
        </div>

        <div className="pt-8">
          <div className="space-y-3">
            <Button onClick={handleSignup} className="w-full h-14 text-base font-semibold rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 leading-tight">
              {c.signup}
            </Button>
            <Button onClick={handleScan} variant="outline" className="w-full h-14 text-base font-semibold rounded-2xl border-[hsl(var(--ms-border-hairline))] bg-[hsl(var(--ms-surface-page))] text-[hsl(var(--ms-ink))] hover:bg-[hsl(var(--ms-surface-raised))] leading-tight">
              {c.scanNoAccount}
            </Button>
          </div>
          <Button onClick={() => navigate('/login')} variant="link" className="h-11 mt-2 text-sm text-[hsl(var(--ms-ink-muted))]">
            {c.haveAccount}
          </Button>

          <section className="text-left py-8">
            <h2 className="text-xl leading-7 font-semibold tracking-normal mb-5">{c.stepsTitle}</h2>
            <ol className="space-y-4 text-base leading-6">
              {[c.step1, c.step2, c.step3].map((step, index) => (
                <li key={index} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{index + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <p className="border-t border-[hsl(var(--ms-border-hairline))] pt-5 pb-8 text-xs leading-5 text-[hsl(var(--ms-ink-muted))]">
            {c.sources} ·{' '}
            <a href="/aviso-legal" className="underline underline-offset-2">{c.legalNotice}</a>
          </p>
        </div>
      </div>
    </div>
  );
};
