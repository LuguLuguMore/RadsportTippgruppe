"""
Email notification service for Radsport Tippgruppe (Bilingual: Deutsch & Nederlands).
Sends:
  1. Registration confirmation (Willkommen / Welkom) once a player links their account.
  2. Tip reminders (~48h before race start / season deadline) to players who haven't tipped yet.
  3. Race result summaries to all players once a Monument/Classic finishes.

Uses standard Python smtplib and tracks sent notifications in Firestore `meta/notifications`.
"""

import argparse
import os
import smtplib
import ssl
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Any, Dict, List
from zoneinfo import ZoneInfo

from crawl import init_firestore, normalize_monument_rank

BERLIN_TZ = ZoneInfo("Europe/Berlin")
APP_URL = os.environ.get(
    "APP_URL", "https://lugulugumore.github.io/RadsportTippgruppe/"
)


def format_berlin(iso_str: str) -> str:
    try:
        dt = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        return dt.astimezone(BERLIN_TZ).strftime("%d.%m.%Y, %H:%M Uhr (%Z)")
    except Exception:
        return iso_str


def send_email(
    to_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    dry_run: bool = False,
) -> bool:
    host = os.environ.get("SMTP_HOST", "").strip()
    port = int(os.environ.get("SMTP_PORT", "587") or "587")
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    sender = os.environ.get("SMTP_FROM", user).strip() or user

    if dry_run:
        print(f"[DRY-RUN] Email -> {to_email} | Subject: {subject}")
        return True

    if not (host and user and password):
        print("[INFO] SMTP_HOST/SMTP_USER/SMTP_PASSWORD not configured; skipping email send.")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Radsport Tippgruppe <{sender}>"
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=context, timeout=20) as server:
            server.login(user, password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=20) as server:
            server.starttls(context=context)
            server.login(user, password)
            server.send_message(msg)
    return True


def build_welcome_html(player_name: str) -> str:
    return f"""
    <div style="font-family: Arial, sans-serif; background:#0f172a; color:#f8fafc; padding:24px; border-radius:12px;">
      <h2 style="color:#f59e0b; margin-top:0;">🚴‍♂️ Willkommen / Welkom, {player_name}!</h2>

      <p><strong>🇩🇪 Deutsch:</strong><br/>
      Deine Anmeldung in der <strong>Radsport Tippgruppe 2027</strong> war erfolgreich! Dein Konto ist jetzt verknüpft und du kannst deine Tipps für Monumente, Klassiker, Grand Tours und die Jahreswertung abgeben.</p>

      <hr style="border:none; border-top:1px solid #1e293b; margin:16px 0;" />

      <p><strong>🇳🇱 Nederlands:</strong><br/>
      Je aanmelding bij de <strong>Radsport Tippgruppe 2027</strong> is gelukt! Je account is nu gekoppeld en je kunt direct je voorspellingen invullen voor de Monumenten, Klassiekers, Grote Rondes en het Jaarklassement.</p>

      <p style="margin-top:20px;">
        <a href="{APP_URL}" style="display:inline-block; background:#f59e0b; color:#020617; font-weight:bold; padding:10px 18px; border-radius:8px; text-decoration:none;">
          Zur App / Naar de app →
        </a>
      </p>
      <p style="font-size:12px; color:#94a3b8; margin-top:16px;">
        Alle Tipps bleiben bis zum Rennstart geheim · Alle voorspellingen blijven geheim tot de start.
      </p>
    </div>
    """


def build_reminder_html(player_name: str, event_name: str, deadline_str: str) -> str:
    return f"""
    <div style="font-family: Arial, sans-serif; background:#0f172a; color:#f8fafc; padding:24px; border-radius:12px;">
      <h2 style="color:#f59e0b; margin-top:0;">⏰ Tipp-Erinnerung / Herinnering: {event_name}</h2>

      <p><strong>🇩🇪 Deutsch:</strong><br/>
      Hallo <strong>{player_name}</strong>, dein Tipp für <strong>{event_name}</strong> fehlt noch! Abgabefrist: <strong style="color:#38bdf8;">{deadline_str}</strong>.</p>

      <hr style="border:none; border-top:1px solid #1e293b; margin:16px 0;" />

      <p><strong>🇳🇱 Nederlands:</strong><br/>
      Hoi <strong>{player_name}</strong>, je voorspelling voor <strong>{event_name}</strong> ontbreekt nog! Deadline: <strong style="color:#38bdf8;">{deadline_str}</strong>.</p>

      <p style="margin-top:20px;">
        <a href="{APP_URL}" style="display:inline-block; background:#f59e0b; color:#020617; font-weight:bold; padding:10px 18px; border-radius:8px; text-decoration:none;">
          Jetzt tippen / Nu invullen →
        </a>
      </p>
      <p style="font-size:12px; color:#94a3b8; margin-top:16px;">
        Alle Tipps bleiben bis zum Rennstart geheim · Alle voorspellingen blijven geheim tot de start.
      </p>
    </div>
    """


def build_results_html(race_name: str, standings: List[Dict[str, Any]]) -> str:
    rows = "".join(
        f"<tr><td style='padding:6px 10px;'>{i+1}.</td>"
        f"<td style='padding:6px 10px;'><strong>{r['name']}</strong></td>"
        f"<td style='padding:6px 10px; text-align:right; color:#f59e0b;'><strong>{r['points']} Pkt</strong></td></tr>"
        for i, r in enumerate(standings)
    )
    return f"""
    <div style="font-family: Arial, sans-serif; background:#0f172a; color:#f8fafc; padding:24px; border-radius:12px;">
      <h2 style="color:#10b981; margin-top:0;">🏆 Ergebnis / Uitslag: {race_name}</h2>
      <p><strong>🇩🇪</strong> Das Rennen ist ausgewertet (niedrigste Rangpunkte gewinnen).<br/>
      <strong>🇳🇱</strong> De koers is verwerkt (laagste puntentotaal wint).</p>
      <table style="width:100%; border-collapse:collapse; background:#020617; border-radius:8px; overflow:hidden; margin-top:12px;">
        <thead>
          <tr style="border-bottom:1px solid #1e293b; color:#94a3b8; font-size:12px;">
            <th style="padding:8px 10px; text-align:left;">#</th>
            <th style="padding:8px 10px; text-align:left;">Spieler / Speler</th>
            <th style="padding:8px 10px; text-align:right;">Punkte / Punten</th>
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
      <p style="margin-top:18px;">
        <a href="{APP_URL}" style="display:inline-block; background:#10b981; color:#020617; font-weight:bold; padding:10px 18px; border-radius:8px; text-decoration:none;">
          Details ansehen / Bekijk details →
        </a>
      </p>
    </div>
    """


def run_notifications(dry_run: bool = False) -> None:
    db = init_firestore()
    if db is None:
        print("[INFO] FIREBASE_SERVICE_ACCOUNT_JSON not set; skipping notifications.")
        return

    now = datetime.now(timezone.utc)
    horizon = now + timedelta(hours=48)

    notif_ref = db.collection("meta").document("notifications")
    notif_snap = notif_ref.get()
    sent_log: Dict[str, Any] = notif_snap.to_dict() if notif_snap.exists else {}
    updates: Dict[str, Any] = {}

    users = [
        {"id": d.id, **(d.to_dict() or {})} for d in db.collection("users").stream()
    ]
    submissions = {
        d.id: (d.to_dict() or {}) for d in db.collection("submissions").stream()
    }
    config_snap = db.collection("meta").document("config").get()
    config = config_snap.to_dict() if config_snap.exists else {}

    # 1. Registration confirmation (Welcome email in DE + NL)
    for u in users:
        email = u.get("email")
        if not (email and u.get("authUid")):
            continue
        w_key = f"welcomed_{u['id']}"
        if sent_log.get(w_key):
            continue
        ok = send_email(
            email,
            "Anmeldung bestätigt / Aanmelding bevestigd – Radsport Tippgruppe",
            build_welcome_html(u["userName"]),
            (
                f"DE: Willkommen {u['userName']}! Deine Anmeldung war erfolgreich.\n"
                f"NL: Welkom {u['userName']}! Je aanmelding is gelukt.\n"
                f"App: {APP_URL}"
            ),
            dry_run=dry_run,
        )
        if ok:
            updates[w_key] = now.isoformat()

    # 2. Reminder for Season Championship deadline
    season_dl = config.get("seasonDeadline")
    if season_dl:
        dl_dt = datetime.fromisoformat(season_dl.replace("Z", "+00:00"))
        if now < dl_dt <= horizon:
            dl_text = format_berlin(season_dl)
            for u in users:
                email = u.get("email")
                if not email:
                    continue
                if submissions.get(u["id"], {}).get("season"):
                    continue
                key = f"reminded_season_{u['id']}"
                if sent_log.get(key):
                    continue
                ok = send_email(
                    email,
                    "Erinnerung / Herinnering: Jahreswertung 2027 (Strade Bianche)",
                    build_reminder_html(u["userName"], "Jahreswertung 2027 / Jaarklassement", dl_text),
                    (
                        f"DE: Hallo {u['userName']}, dein Jahresteam fehlt noch! Frist: {dl_text}\n"
                        f"NL: Hoi {u['userName']}, je jaarteam ontbreekt nog! Deadline: {dl_text}\n"
                        f"App: {APP_URL}"
                    ),
                    dry_run=dry_run,
                )
                if ok:
                    updates[key] = now.isoformat()

    # 3. Reminders & Results for Monuments / Classics
    monuments = [
        {"id": d.id, **(d.to_dict() or {})} for d in db.collection("monuments").stream()
    ]
    for m in monuments:
        m_id = m["id"]
        start_iso = m.get("startTime")
        if start_iso and m.get("status") != "finished":
            start_dt = datetime.fromisoformat(start_iso.replace("Z", "+00:00"))
            if now < start_dt <= horizon:
                start_text = format_berlin(start_iso)
                for u in users:
                    email = u.get("email")
                    if not email:
                        continue
                    if submissions.get(u["id"], {}).get("monuments", {}).get(m_id):
                        continue
                    key = f"reminded_{m_id}_{u['id']}"
                    if sent_log.get(key):
                        continue
                    ok = send_email(
                        email,
                        f"Erinnerung / Herinnering: {m['name']}",
                        build_reminder_html(u["userName"], m["name"], start_text),
                        (
                            f"DE: Hallo {u['userName']}, dein Tipp für {m['name']} fehlt noch! Start: {start_text}\n"
                            f"NL: Hoi {u['userName']}, je voorspelling voor {m['name']} ontbreekt nog! Start: {start_text}\n"
                            f"App: {APP_URL}"
                        ),
                        dry_run=dry_run,
                    )
                    if ok:
                        updates[key] = now.isoformat()

        if m.get("status") == "finished" and m.get("results"):
            res_key = f"result_{m_id}"
            if not sent_log.get(res_key):
                picks_docs = db.collection("monumentPicks").where("monumentId", "==", m_id).stream()
                picks_by_user = {d.to_dict().get("userId"): d.to_dict().get("picks", []) for d in picks_docs}
                results_map = m.get("results", {})

                standings = []
                for u in users:
                    p = picks_by_user.get(u["id"], [])
                    p1 = normalize_monument_rank(results_map.get(p[0])) if len(p) > 0 else 40
                    p2 = normalize_monument_rank(results_map.get(p[1])) if len(p) > 1 else 40
                    standings.append({"name": u["userName"], "points": p1 + p2})
                standings.sort(key=lambda x: x["points"])

                html = build_results_html(m["name"], standings)
                plain = f"Ergebnis / Uitslag {m['name']}:\n" + "\n".join(
                    f"{i+1}. {r['name']}: {r['points']} Pkt" for i, r in enumerate(standings)
                )
                any_sent = False
                for u in users:
                    if u.get("email"):
                        if send_email(u["email"], f"Ergebnis / Uitslag: {m['name']}", html, plain, dry_run=dry_run):
                            any_sent = True
                if any_sent:
                    updates[res_key] = now.isoformat()

    if updates and not dry_run:
        notif_ref.set(updates, merge=True)
        print(f"[INFO] Recorded {len(updates)} notification(s) in meta/notifications.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Radsport Tippgruppe Email Notifier")
    parser.add_argument("--dry-run", action="store_true", help="Print emails without sending")
    args = parser.parse_args()
    run_notifications(dry_run=args.dry_run)
