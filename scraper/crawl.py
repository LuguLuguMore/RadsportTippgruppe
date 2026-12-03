"""
Radsport-Tippgruppe Web Crawler (ProCyclingStats -> Firebase Firestore).
Scheduled via GitHub Actions on Fridays & Sundays at 18:00 and 21:00 Europe/Berlin.
"""

import argparse
import json
import os
import re
import unicodedata
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import requests
from bs4 import BeautifulSoup

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    )
}

MONUMENT_MAX_RANK = 40

MONUMENT_URLS = {
    "strade-bianche": "https://www.procyclingstats.com/race/strade-bianche/2027",
    "milano-sanremo": "https://www.procyclingstats.com/race/milano-sanremo/2027",
    "ronde-van-vlaanderen": "https://www.procyclingstats.com/race/ronde-van-vlaanderen/2027",
    "paris-roubaix": "https://www.procyclingstats.com/race/paris-roubaix/2027",
    "amstel-gold-race": "https://www.procyclingstats.com/race/amstel-gold-race/2027",
    "liege-bastogne-liege": "https://www.procyclingstats.com/race/liege-bastogne-liege/2027",
    "il-lombardia": "https://www.procyclingstats.com/race/il-lombardia/2027",
}

UCI_RANKING_URL = "https://www.procyclingstats.com/rankings/me/uci-individual"


def slugify_rider(name: str) -> str:
    """Normalizes a rider name into a stable slug ID."""
    normalized = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", normalized.lower()).strip("-")
    return cleaned


def normalize_monument_rank(raw_rank: Any) -> int:
    """
    Applies the group's Monument rule:
    Ranks 1..39 keep their numeric rank; >= 40, DNF, DNS, OTL, DSQ become 40.
    """
    if raw_rank is None:
        return MONUMENT_MAX_RANK
    text = str(raw_rank).strip().upper()
    if text in {"DNF", "DNS", "OTL", "DSQ", "DF", ""}:
        return MONUMENT_MAX_RANK
    try:
        val = int(float(text))
        if val <= 0 or val >= MONUMENT_MAX_RANK:
            return MONUMENT_MAX_RANK
        return val
    except ValueError:
        return MONUMENT_MAX_RANK


def fetch_html(url: str, timeout: int = 20) -> Optional[str]:
    try:
        resp = requests.get(url, headers=HEADERS, timeout=timeout)
        resp.raise_for_status()
        return resp.text
    except requests.RequestException as exc:
        print(f"[WARN] Could not fetch {url}: {exc}")
        return None


def parse_pcs_results_table(html: str) -> Dict[str, Any]:
    """
    Parses a ProCyclingStats results table into:
      - results: dict[rider_slug, raw_rank]
      - ordered: list[rider_slug]
    """
    soup = BeautifulSoup(html, "html.parser")
    table = soup.select_one("table.results")
    if not table:
        return {"results": {}, "ordered": []}

    results: Dict[str, Any] = {}
    ordered: List[str] = []

    for row in table.select("tbody tr"):
        cols = row.find_all("td")
        if len(cols) < 4:
            continue
        raw_rank = cols[0].get_text(strip=True)
        rider_link = row.select_one("a[href*='rider/']")
        if not rider_link:
            continue
        rider_name = rider_link.get_text(" ", strip=True)
        slug = slugify_rider(rider_name)
        if not slug:
            continue

        if raw_rank.isdigit():
            results[slug] = int(raw_rank)
            ordered.append(slug)
        else:
            results[slug] = raw_rank or "DNF"

    return {"results": results, "ordered": ordered}


def parse_pcs_startlist(html: str) -> List[str]:
    """Parses rider slugs from a ProCyclingStats startlist page."""
    soup = BeautifulSoup(html, "html.parser")
    slugs: List[str] = []
    seen = set()
    for link in soup.select(".startlist_v4 a[href*='rider/'], ul.startlist a[href*='rider/']"):
        name = link.get_text(" ", strip=True)
        slug = slugify_rider(name)
        if slug and slug not in seen:
            seen.add(slug)
            slugs.append(slug)
    return slugs


def parse_uci_rankings(html: str, limit: int = 300) -> List[Dict[str, Any]]:
    """Parses top riders and their UCI points from PCS UCI Individual Ranking."""
    soup = BeautifulSoup(html, "html.parser")
    table = soup.select_one("table.basic")
    if not table:
        return []

    riders: List[Dict[str, Any]] = []
    for row in table.select("tbody tr")[:limit]:
        rider_link = row.select_one("a[href*='rider/']")
        if not rider_link:
            continue
        name = rider_link.get_text(" ", strip=True)
        slug = slugify_rider(name)
        team_link = row.select_one("a[href*='team/']")
        team = team_link.get_text(" ", strip=True) if team_link else ""

        cols = row.find_all("td")
        pts_text = cols[-1].get_text(strip=True).replace(",", "") if cols else "0"
        try:
            uci_points = int(float(pts_text))
        except ValueError:
            uci_points = 0

        # Derive a simple 5..30 Mio price from UCI points if not manually overridden
        price = max(5, min(30, round(uci_points / 380)))
        riders.append(
            {
                "id": slug,
                "name": name,
                "team": team,
                "uciPoints": uci_points,
                "price": price,
            }
        )
    return riders


def init_firestore():
    creds_json = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
    if not creds_json:
        return None
    import firebase_admin
    from firebase_admin import credentials, firestore

    if not firebase_admin._apps:
        cred_dict = json.loads(creds_json)
        cred = credentials.Certificate(cred_dict)
        firebase_admin.initialize_app(cred)
    return firestore.client()


def run_crawl(dry_run: bool = False) -> None:
    db = None if dry_run else init_firestore()
    now_iso = datetime.now(timezone.utc).isoformat()
    print(f"[INFO] Starting crawl at {now_iso} (firestore={'connected' if db else 'dry-run'})")

    uci_html = fetch_html(UCI_RANKING_URL)
    riders = parse_uci_rankings(uci_html) if uci_html else []
    print(f"[INFO] Parsed {len(riders)} riders from UCI rankings")

    monument_updates = {}
    for m_id, base_url in MONUMENT_URLS.items():
        res_html = fetch_html(f"{base_url}/result")
        parsed_res = parse_pcs_results_table(res_html) if res_html else {"results": {}, "ordered": []}
        sl_html = fetch_html(f"{base_url}/startlist")
        startlist = parse_pcs_startlist(sl_html) if sl_html else []
        monument_updates[m_id] = {
            "startlist_count": len(startlist),
            "results_count": len(parsed_res["results"]),
            "startlist": startlist,
            "results": parsed_res["results"],
        }
        print(
            f"[INFO] Monument {m_id}: startlist={len(startlist)}, results={len(parsed_res['results'])}"
        )

    if db is None:
        print("[INFO] Dry-run complete. Set FIREBASE_SERVICE_ACCOUNT_JSON to write to Firestore.")
        return

    for r in riders:
        db.collection("riders").document(r["id"]).set(r, merge=True)

    for m_id, data in monument_updates.items():
        payload: Dict[str, Any] = {}
        if data["startlist"]:
            payload["startlist"] = data["startlist"]
        if data["results"]:
            payload["results"] = data["results"]
            payload["status"] = "finished"
        if payload:
            db.collection("monuments").document(m_id).set(payload, merge=True)

    db.collection("meta").document("config").set({"lastUpdated": now_iso}, merge=True)
    print("[INFO] Firestore updated successfully.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Radsport-Tippgruppe Crawler")
    parser.add_argument("--dry-run", action="store_true", help="Do not write to Firestore")
    args = parser.parse_args()
    run_crawl(dry_run=args.dry_run)
