import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { SocialLinks } from '../types';

interface FooterProps {
  socials?: SocialLinks;
}

export default function Footer({ socials }: FooterProps) {
  const twitch = socials?.twitch || 'https://www.twitch.tv/sana_rana_vt';
  const youtube = socials?.youtube || 'https://www.youtube.com/@Sana_Numachi';
  const x = socials?.x || 'https://x.com/Sana_Numachi';

  return (
    <footer className="border-t border-white/10 bg-[#070a0d]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <img src="/art/sapito.png" alt="Sapito" className="h-9 w-9 object-contain" />
          <div>
            <p className="font-display text-sm font-bold text-white">
              Sana Numachi · Estudio de Doblaje
            </p>
            <p className="text-xs text-zinc-500">
              Argentina para el mundo · Doblaje, actuación de voz y locución
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-400">
          <a href={twitch} target="_blank" rel="noreferrer" className="hover:text-emerald-300 transition-colors">
            Twitch
          </a>
          <a href={youtube} target="_blank" rel="noreferrer" className="hover:text-emerald-300 transition-colors">
            YouTube
          </a>
          <a href={x} target="_blank" rel="noreferrer" className="hover:text-emerald-300 transition-colors">
            X (Twitter)
          </a>
          <Link to="/seguir" className="hover:text-emerald-300 transition-colors">
            Seguir pedido
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Lock className="h-3 w-3" />
            <span>Panel Sana</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
