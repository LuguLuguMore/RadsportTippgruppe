import React, { useEffect, useRef, useState } from 'react';
import { Radio, SkipForward, Volume2, Mic } from 'lucide-react';

const DUTCH_SEGMENTS = [
  {
    tag: '📻 KOERSNIEUWS',
    color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    lines: [
      'Welkom bij Laui FM 104.8! Het peloton rijdt volle bak richting de Oude Kwaremont. Alle kopmannen zitten goed van voren!',
      'Flitsnieuws uit de koers: Tadej Pogacar en Mathieu van der Poel hebben een gat geslagen op de kasseien van Carrefour de l’Arbre!',
      'Mededeling van Radio Tour: drie renners in de vroege vlucht hebben nu vier minuten voorsprong op het jagende peloton.',
      'Wat een spanning in de Amstel Gold Race! Op de Cauberg wordt er flink doorgetrokken door de favorieten.',
    ],
  },
  {
    tag: '🎙️ PLOEGELEIDER',
    color: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    lines: [
      'Ploegleider aan alle renners: blijf uit de wind, goed drinken en vergeet je bidon niet voor de laatste klim!',
      'Attentie, attentie! Zijwind over twintig kilometer, allemaal naar voren schuiven voor de waaiers!',
      'Kop op mannen! Nog dertig kilometer tot de finish, alles geven voor het klassement in de tippgruppe!',
    ],
  },
  {
    tag: '🌦️ WEERBERICHT',
    color: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    lines: [
      'Het weerbericht voor Vlaanderen en Roubaix: stevige westenwind kracht vijf en kans op natte kasseien. Opgelet in de bochten!',
      'Stralend koersweer op de witte wegen van Strade Bianche: twintig graden en veel stof in de finale.',
    ],
  },
  {
    tag: '📣 RECLAME',
    color: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
    lines: [
      'Reclame: Zware benen na de Redoute? Probeer nu Laui Bidon Turbo met extra cafeïne en een broodje kroket na de finish!',
      'Deze koersuitzending wordt mede mogelijk gemaakt door Grillen aan de Redoute — altijd gezellig langs het parcours!',
    ],
  },
];

function playStaticNoise(durationSec = 0.22) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * durationSec), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.12 * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    src.connect(filter);
    filter.connect(ctx.destination);
    src.start();
    setTimeout(() => ctx.close().catch(() => {}), durationSec * 1000 + 120);
  } catch {
    // ignore audio context errors
  }
}

function playSquelchBeep(freq = 1320, duration = 0.08) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close().catch(() => {}), duration * 1000 + 80);
  } catch {
    // ignore
  }
}

export default function LauiFMPlayer() {
  const [enabled, setEnabled] = useState(false);
  const [trackTitle, setTrackTitle] = useState('LAUI FM 104.8');
  const [volume, setVolume] = useState(0.5);
  const [banner, setBanner] = useState(null);

  const audioRef = useRef(null);
  const spotAudioRef = useRef(null);
  const spotsRef = useRef([]);
  const lastSpotIdxRef = useRef(-1);
  const queueRef = useRef([]);
  const posRef = useRef(0);
  const speakingRef = useRef(false);
  const spotTimerRef = useRef(null);
  const bannerTimerRef = useRef(null);

  const loadAndPlay = async () => {
    if (!queueRef.current.length) {
      try {
        const res = await fetch('./audio/playlist.json', { cache: 'no-store' });
        const data = await res.json();
        const tracks = [...(data.tracks || [])];
        for (let i = tracks.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
        }
        queueRef.current = tracks;
        posRef.current = 0;
      } catch {
        setTrackTitle('Playlist nicht gefunden');
        return;
      }
    }
    playCurrentTrack(true);
  };

  const playCurrentTrack = (randomSeek = true) => {
    const tracks = queueRef.current;
    if (!tracks.length) return;
    const track = tracks[posRef.current % tracks.length];
    if (!audioRef.current) {
      const a = new Audio();
      a.crossOrigin = 'anonymous';
      a.addEventListener('ended', () => nextTrack());
      audioRef.current = a;
    }
    const audio = audioRef.current;
    audio.src = track.url;
    audio.volume = speakingRef.current ? volume * 0.18 : volume;
    setTrackTitle(track.title);

    const onMeta = () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      if (randomSeek && Number.isFinite(audio.duration) && audio.duration > 40) {
        audio.currentTime = audio.duration * (0.12 + Math.random() * 0.5);
      }
      audio.play().catch(() => {});
    };
    audio.addEventListener('loadedmetadata', onMeta);
    audio.load();
    audio.play().catch(() => {});
  };

  const nextTrack = () => {
    if (!queueRef.current.length) return;
    posRef.current = (posRef.current + 1) % queueRef.current.length;
    playStaticNoise(0.2);
    playCurrentTrack(true);
  };

  const loadSpots = async () => {
    if (spotsRef.current.length) return spotsRef.current;
    try {
      const res = await fetch('./audio/nl_spots/spots.json', { cache: 'no-store' });
      if (res.ok) {
        spotsRef.current = await res.json();
      }
    } catch {
      // fallback to inline DUTCH_SEGMENTS
    }
    return spotsRef.current;
  };

  const triggerDutchAnnouncement = async () => {
    if (speakingRef.current) return;
    const loadedSpots = await loadSpots();

    let spotObj;
    if (loadedSpots.length > 0) {
      let idx = Math.floor(Math.random() * loadedSpots.length);
      if (loadedSpots.length > 1 && idx === lastSpotIdxRef.current) {
        idx = (idx + 1) % loadedSpots.length;
      }
      lastSpotIdxRef.current = idx;
      spotObj = loadedSpots[idx];
    } else {
      const seg = DUTCH_SEGMENTS[Math.floor(Math.random() * DUTCH_SEGMENTS.length)];
      const line = seg.lines[Math.floor(Math.random() * seg.lines.length)];
      spotObj = { tag: seg.tag, color: seg.color, text: line, url: null };
    }

    speakingRef.current = true;
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0.05, volume * 0.16);
    }
    playStaticNoise(0.22);
    playSquelchBeep(1380, 0.08);
    setBanner({ tag: spotObj.tag, color: spotObj.color, text: spotObj.text });
    clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBanner(null), 10500);

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      speakingRef.current = false;
      playSquelchBeep(980, 0.07);
      if (audioRef.current) {
        audioRef.current.volume = volume;
      }
    };

    if (spotObj.url) {
      try {
        if (!spotAudioRef.current) {
          spotAudioRef.current = new Audio();
        }
        const sa = spotAudioRef.current;
        sa.src = spotObj.url;
        sa.volume = Math.min(1, volume + 0.25);
        sa.onended = done;
        sa.onerror = done;
        await sa.play();
        setTimeout(done, 15000);
        return;
      } catch {
        // fall through to speechSynthesis
      }
    }

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(spotObj.text);
        u.lang = 'nl-NL';
        u.rate = 1.04;
        const voices = window.speechSynthesis.getVoices();
        const nlVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('nl'));
        if (nlVoice) u.voice = nlVoice;
        u.onend = done;
        u.onerror = done;
        window.speechSynthesis.speak(u);
        setTimeout(done, Math.max(4500, spotObj.text.length * 85));
        return;
      } catch {
        // fallback below
      }
    }
    setTimeout(done, 4500);
  };

  const toggleRadio = () => {
    if (enabled) {
      setEnabled(false);
      clearInterval(spotTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (spotAudioRef.current) spotAudioRef.current.pause();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      speakingRef.current = false;
      setTrackTitle('LAUI FM 104.8');
    } else {
      setEnabled(true);
      playStaticNoise(0.25);
      loadAndPlay();
      setTimeout(() => triggerDutchAnnouncement(), 2500);
      clearInterval(spotTimerRef.current);
      spotTimerRef.current = setInterval(() => {
        triggerDutchAnnouncement();
      }, 42000);
    }
  };

  useEffect(() => {
    if (audioRef.current && !speakingRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      clearInterval(spotTimerRef.current);
      clearTimeout(bannerTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (spotAudioRef.current) spotAudioRef.current.pause();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  return (
    <>
      <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
        <button
          type="button"
          onClick={toggleRadio}
          className={`flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-lg transition ${
            enabled
              ? 'bg-amber-500 text-slate-950'
              : 'text-slate-200 hover:bg-slate-800'
          }`}
          title="LAUI FM 104.8 mit niederländischen Durchsagen"
        >
          <Radio className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {enabled ? 'LAUI FM: AN' : 'LAUI FM'}
          </span>
        </button>

        {enabled && (
          <>
            <span className="text-[11px] text-slate-400 max-w-[110px] truncate hidden md:inline">
              {trackTitle}
            </span>
            <button
              type="button"
              onClick={nextTrack}
              className="p-1 text-slate-300 hover:text-white rounded"
              title="Nächster Track"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={triggerDutchAnnouncement}
              className="flex items-center gap-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-amber-300 px-2 py-1 rounded-md"
              title="Niederländische Koersradio-Durchsage abspielen"
            >
              <Mic className="w-3 h-3" />
              <span className="hidden lg:inline">NL-Funk</span>
            </button>
            <div className="hidden xl:flex items-center gap-1 pl-1">
              <Volume2 className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-14 accent-amber-500"
              />
            </div>
          </>
        )}
      </div>

      {banner && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-slate-900/95 backdrop-blur border border-slate-700 rounded-2xl p-3.5 shadow-2xl">
          <div className="flex items-center gap-2 mb-1.5">
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${banner.color}`}>
              {banner.tag}
            </span>
            <span className="text-[11px] text-slate-400">LAUI FM 104.8 🇳🇱</span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{banner.text}</p>
        </div>
      )}
    </>
  );
}
