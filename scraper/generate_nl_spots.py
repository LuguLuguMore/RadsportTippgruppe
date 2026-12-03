"""
Generates natural-sounding Dutch & Flemish cycling radio announcements
using Microsoft Edge Neural TTS voices for LAUI FM 104.8.
"""

import asyncio
import json
from pathlib import Path
import edge_tts

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "audio" / "nl_spots"

SPOTS = [
    {
        "id": "spot_01",
        "tag": "📻 KOERSNIEUWS",
        "color": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        "voice": "nl-BE-ArnaudNeural",
        "rate": "+10%",
        "pitch": "+4Hz",
        "text": "Welkom bij Laui FM 104.8! Het peloton rijdt volle bak richting de Oude Kwaremont... Alle kopmannen zitten goed van voren!",
    },
    {
        "id": "spot_02",
        "tag": "📻 KOERSNIEUWS",
        "color": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        "voice": "nl-BE-ArnaudNeural",
        "rate": "+14%",
        "pitch": "+6Hz",
        "text": "Flitsnieuws uit de koers! Tadej Pogacar en Mathieu van der Poel hebben een gat geslagen op de kasseien van Carrefour de l'Arbre! Wat een aanval!",
    },
    {
        "id": "spot_03",
        "tag": "📻 KOERSNIEUWS",
        "color": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        "voice": "nl-NL-MaartenNeural",
        "rate": "+6%",
        "pitch": "+2Hz",
        "text": "Mededeling van Radio Tour: drie renners in de vroege vlucht hebben nu vier minuten voorsprong op het jagende peloton.",
    },
    {
        "id": "spot_04",
        "tag": "📻 KOERSNIEUWS",
        "color": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        "voice": "nl-BE-ArnaudNeural",
        "rate": "+12%",
        "pitch": "+5Hz",
        "text": "Wat een spanning in de Amstel Gold Race! Op de Cauberg wordt er flink doorgetrokken door de favorieten!",
    },
    {
        "id": "spot_05",
        "tag": "🎙️ PLOEGLEIDER",
        "color": "bg-amber-500/20 text-amber-300 border-amber-500/40",
        "voice": "nl-NL-MaartenNeural",
        "rate": "+8%",
        "pitch": "-3Hz",
        "text": "Ploegleider aan alle renners: blijf uit de wind, goed drinken... en vergeet je bidon niet voor de laatste klim!",
    },
    {
        "id": "spot_06",
        "tag": "🎙️ PLOEGLEIDER",
        "color": "bg-amber-500/20 text-amber-300 border-amber-500/40",
        "voice": "nl-BE-ArnaudNeural",
        "rate": "+12%",
        "pitch": "-2Hz",
        "text": "Attentie, attentie! Zijwind over twintig kilometer... allemaal naar voren schuiven voor de waaiers!",
    },
    {
        "id": "spot_07",
        "tag": "🎙️ PLOEGLEIDER",
        "color": "bg-amber-500/20 text-amber-300 border-amber-500/40",
        "voice": "nl-NL-MaartenNeural",
        "rate": "+10%",
        "pitch": "+2Hz",
        "text": "Kop op mannen! Nog dertig kilometer tot de finish... alles geven voor het klassement in de tippgruppe!",
    },
    {
        "id": "spot_08",
        "tag": "🌦️ WEERBERICHT",
        "color": "bg-sky-500/20 text-sky-300 border-sky-500/40",
        "voice": "nl-NL-FennaNeural",
        "rate": "+2%",
        "pitch": "+1Hz",
        "text": "Het weerbericht voor Vlaanderen en Roubaix: stevige westenwind kracht vijf en kans op natte kasseien. Opgelet in de bochten!",
    },
    {
        "id": "spot_09",
        "tag": "🌦️ WEERBERICHT",
        "color": "bg-sky-500/20 text-sky-300 border-sky-500/40",
        "voice": "nl-BE-DenaNeural",
        "rate": "+0%",
        "pitch": "+0Hz",
        "text": "Stralend koersweer op de witte wegen van Strade Bianche: twintig graden en veel stof in de finale.",
    },
    {
        "id": "spot_10",
        "tag": "📣 RECLAME",
        "color": "bg-pink-500/20 text-pink-300 border-pink-500/40",
        "voice": "nl-NL-FennaNeural",
        "rate": "+12%",
        "pitch": "+6Hz",
        "text": "Reclame! Zware benen na de Redoute? Probeer nu Laui Bidon Turbo met extra cafeïne... en een broodje kroket na de finish!",
    },
    {
        "id": "spot_11",
        "tag": "📣 RECLAME",
        "color": "bg-pink-500/20 text-pink-300 border-pink-500/40",
        "voice": "nl-BE-DenaNeural",
        "rate": "+10%",
        "pitch": "+4Hz",
        "text": "Deze koersuitzending wordt mede mogelijk gemaakt door Grillen aan de Redoute... altijd gezellig langs het parcours!",
    },
]


async def generate_all():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest = []
    for s in SPOTS:
        mp3_path = OUT_DIR / f"{s['id']}.mp3"
        if not mp3_path.exists() or mp3_path.stat().st_size == 0:
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(
                        s["text"],
                        s["voice"],
                        rate=s["rate"],
                        pitch=s["pitch"],
                    )
                    await comm.save(str(mp3_path))
                    break
                except Exception as exc:
                    if attempt == 2:
                        raise
                    await asyncio.sleep(1.5)
            await asyncio.sleep(0.5)
        manifest.append(
            {
                "id": s["id"],
                "tag": s["tag"],
                "color": s["color"],
                "text": s["text"],
                "url": f"./audio/nl_spots/{s['id']}.mp3",
            }
        )
        print(f"Generated {mp3_path.name} ({s['voice']})")

    (OUT_DIR / "spots.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Done: {len(manifest)} spots generated.")


if __name__ == "__main__":
    asyncio.run(generate_all())
