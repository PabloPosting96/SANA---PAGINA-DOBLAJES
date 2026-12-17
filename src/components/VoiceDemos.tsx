import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Volume2 } from 'lucide-react';
import { VoiceDemo } from '../types';

interface VoiceDemosProps {
  demos: VoiceDemo[];
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function VoiceDemos({ demos }: VoiceDemosProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  // Natural PNGTuber blink when idle
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isPlaying) {
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 160);
      }
    }, 3600);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Mouth animation while a voice demo plays
  useEffect(() => {
    if (!isPlaying) {
      setMouthOpen(false);
      return;
    }
    const talkInterval = setInterval(() => {
      setMouthOpen((prev) => !prev);
    }, 145);
    return () => clearInterval(talkInterval);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const togglePlay = async (demo: VoiceDemo) => {
    const audio = audioRef.current;
    if (!audio) return;

    if (activeId === demo.id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        await audio.play().catch(() => undefined);
        setIsPlaying(true);
      }
      return;
    }

    audio.src = demo.audioUrl;
    audio.load();
    setActiveId(demo.id);
    setProgress(0);
    setCurrentTime(0);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const activeDemo = demos.find((d) => d.id === activeId) || demos[0];
  const avatarSrc = isPlaying
    ? mouthOpen
      ? '/art/sana-talk-open.png'
      : '/art/sana-talk-closed.png'
    : isBlinking
      ? '/art/sana-talk-blink.png'
      : '/art/sana-talk-closed.png';

  return (
    <section id="muestras" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <audio
        ref={audioRef}
        onTimeUpdate={() => {
          const el = audioRef.current;
          if (!el || !el.duration) return;
          setCurrentTime(el.currentTime);
          setDuration(el.duration);
          setProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setProgress(0);
          setCurrentTime(0);
        }}
      />

      <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            Reels & Muestras de Estudio
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Escuchá la versatilidad de Sana
          </h2>
        </div>
        <p className="max-w-md text-sm text-zinc-400">
          Probá los distintos registros de voz. Cuando reproducís una muestra, Sana cobra vida en el escenario de estudio.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive PNGTuber Stage */}
        <div className="lg:col-span-4">
          <div className="glass-panel relative flex h-full flex-col items-center justify-between rounded-2xl p-5 text-center overflow-hidden">
            <div className="w-full flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 border border-emerald-400/25 px-2.5 py-1 text-emerald-300 font-medium">
                <Mic className="h-3.5 w-3.5" />
                {isPlaying ? 'Hablando...' : 'En cabina'}
              </span>
              <span className="font-mono text-zinc-400">
                {isPlaying ? formatTime(currentTime) : 'LISTA'}
              </span>
            </div>

            <div className="relative my-4 flex h-64 w-full items-center justify-center">
              <div
                className={`absolute inset-6 rounded-full blur-2xl transition-opacity duration-300 ${
                  isPlaying ? 'bg-emerald-400/25 opacity-100' : 'bg-violet-500/15 opacity-60'
                }`}
              />
              <img
                src={avatarSrc}
                alt="Sana Numachi PNGTuber en cabina de doblaje"
                className={`relative h-60 w-auto object-contain transition-transform duration-150 ${
                  isPlaying && mouthOpen ? 'scale-[1.03] -translate-y-0.5' : 'scale-100'
                }`}
              />
            </div>

            <div className="w-full rounded-xl border border-white/10 bg-[#090c10]/70 p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-white">
                  {activeDemo ? activeDemo.title : 'Seleccioná una muestra'}
                </p>
                <div className="flex items-end gap-0.5 h-3.5 shrink-0">
                  {[0, 120, 240, 360].map((delay) => (
                    <span
                      key={delay}
                      className={`w-1 rounded-full ${
                        isPlaying ? 'bg-emerald-400 animate-eq h-3.5' : 'bg-zinc-600 h-1.5'
                      }`}
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-violet-400 transition-all duration-150"
                  style={{ width: `${isPlaying || activeId ? progress : 0}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Playable Demo Cards */}
        <div className="lg:col-span-8 grid gap-4 sm:grid-cols-2">
          {demos.map((demo) => {
            const current = activeId === demo.id;
            const playingThis = current && isPlaying;
            return (
              <div
                key={demo.id}
                className={`glass-panel flex flex-col justify-between rounded-2xl p-5 transition-all ${
                  current
                    ? 'border-emerald-400/50 shadow-lg shadow-emerald-500/10'
                    : 'hover:border-white/20'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-md bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        {demo.category}
                      </span>
                      <span className="rounded-md bg-violet-400/15 px-2 py-0.5 text-[11px] font-medium text-violet-200">
                        {demo.language}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-zinc-400">{demo.durationLabel}</span>
                  </div>

                  <h3 className="mt-3 font-display text-lg font-bold text-white">{demo.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{demo.description}</p>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => togglePlay(demo)}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer ${
                      playingThis
                        ? 'bg-violet-400 text-zinc-950 shadow-md shadow-violet-500/30'
                        : 'bg-emerald-400 text-zinc-950 hover:brightness-110'
                    }`}
                    aria-label={playingThis ? `Pausar ${demo.title}` : `Reproducir ${demo.title}`}
                  >
                    {playingThis ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                  </button>

                  <div className="flex-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300 transition-all duration-150"
                        style={{ width: current ? `${progress}%` : '0%' }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                      <span className="flex items-center gap-1">
                        <Volume2 className="h-3 w-3 text-emerald-400" />
                        {playingThis ? 'Reproduciendo' : 'Click para oír'}
                      </span>
                      <span>{current && duration ? `${formatTime(currentTime)} / ${formatTime(duration)}` : demo.durationLabel}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
