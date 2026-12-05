"""
One-time Firestore initializer for Radsport Tippgruppe.
Seeds meta/config, admin user, initial riders, 5 Monuments, and 3 Grand Tours.
"""

import argparse
import json
import os
from datetime import datetime, timezone

import firebase_admin
from firebase_admin import credentials, firestore


INITIAL_SEED = {
    "config": {
        "groupName": "Peloton Tippspiel 2027",
        "grandTourBudget": 100,
        "grandTourMaxTransfers": 2,
        "seasonBudget": 100,
        "seasonDeadline": "2027-03-06T09:00:00Z",
        "seasonDeadlineTs": datetime(2027, 3, 6, 9, 0, 0, tzinfo=timezone.utc),
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    },
    "users": [
        {
            "id": "u-admin",
            "userName": "Lukas (Admin)",
            "inviteCode": "ADMIN-2026",
            "role": "admin",
            "authUid": None,
            "joinedAt": datetime.now(timezone.utc).isoformat(),
        }
    ],
    "riders": [
        {"id": "pogacar", "name": "Tadej Pogacar", "team": "UAE Team Emirates", "nationality": "SLO", "price": 28, "uciPoints": 11250, "uciYtd": 4120, "formScore": 98, "formTrend": "hot", "monthlyUci": [0, 620, 1480, 2950, 4120], "recentResults": [{"race": "Liège-Bastogne-Liège", "date": "2026-04-26", "rank": 1}, {"race": "Flèche Wallonne", "date": "2026-04-22", "rank": 1}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": 1}]},
        {"id": "van-der-poel", "name": "Mathieu van der Poel", "team": "Alpecin-Deceuninck", "nationality": "NED", "price": 24, "uciPoints": 7420, "uciYtd": 2980, "formScore": 93, "formTrend": "hot", "monthlyUci": [0, 240, 1120, 2540, 2980], "recentResults": [{"race": "Paris-Roubaix", "date": "2026-04-12", "rank": 1}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": 3}, {"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 1}]},
        {"id": "evenepoel", "name": "Remco Evenepoel", "team": "Soudal Quick-Step", "nationality": "BEL", "price": 23, "uciPoints": 6890, "uciYtd": 1940, "formScore": 78, "formTrend": "up", "monthlyUci": [0, 310, 790, 1320, 1940], "recentResults": [{"race": "Tour de Romandie (GC)", "date": "2026-05-03", "rank": 2}, {"race": "Liège-Bastogne-Liège", "date": "2026-04-26", "rank": 4}]},
        {"id": "vingegaard", "name": "Jonas Vingegaard", "team": "Team Visma | Lease a Bike", "nationality": "DEN", "price": 24, "uciPoints": 6410, "uciYtd": 1620, "formScore": 74, "formTrend": "up", "monthlyUci": [0, 180, 640, 1080, 1620], "recentResults": [{"race": "Itzulia Basque Country", "date": "2026-04-11", "rank": 1}, {"race": "Tirreno-Adriatico", "date": "2026-03-15", "rank": 2}]},
        {"id": "van-aert", "name": "Wout van Aert", "team": "Team Visma | Lease a Bike", "nationality": "BEL", "price": 20, "uciPoints": 5380, "uciYtd": 1180, "formScore": 54, "formTrend": "down", "monthlyUci": [120, 420, 740, 980, 1180], "recentResults": [{"race": "Giro Etappe 3", "date": "2026-05-11", "rank": 2}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": 4}, {"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 18}]},
        {"id": "philipsen", "name": "Jasper Philipsen", "team": "Alpecin-Deceuninck", "nationality": "BEL", "price": 18, "uciPoints": 4920, "uciYtd": 1850, "formScore": 82, "formTrend": "steady", "monthlyUci": [180, 490, 1120, 1590, 1850], "recentResults": [{"race": "Eschborn-Frankfurt", "date": "2026-05-01", "rank": 1}, {"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 2}]},
        {"id": "pedersen", "name": "Mads Pedersen", "team": "Lidl-Trek", "nationality": "DEN", "price": 18, "uciPoints": 4780, "uciYtd": 2490, "formScore": 91, "formTrend": "hot", "monthlyUci": [140, 580, 1210, 1980, 2490], "recentResults": [{"race": "Giro Etappe 3", "date": "2026-05-11", "rank": 1}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": 2}]},
        {"id": "roglic", "name": "Primoz Roglic", "team": "Red Bull - BORA - hansgrohe", "nationality": "SLO", "price": 19, "uciPoints": 4610, "uciYtd": 1790, "formScore": 86, "formTrend": "up", "monthlyUci": [0, 210, 720, 1210, 1790], "recentResults": [{"race": "Giro Etappe 2 (EZF)", "date": "2026-05-10", "rank": 1}, {"race": "Volta a Catalunya", "date": "2026-03-29", "rank": 1}]},
        {"id": "girmay", "name": "Biniam Girmay", "team": "Intermarche-Wanty", "nationality": "ERI", "price": 15, "uciPoints": 3890, "uciYtd": 940, "formScore": 48, "formTrend": "down", "monthlyUci": [210, 480, 690, 860, 940], "recentResults": [{"race": "Eschborn-Frankfurt", "date": "2026-05-01", "rank": 9}, {"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 7}]},
        {"id": "milan", "name": "Jonathan Milan", "team": "Lidl-Trek", "nationality": "ITA", "price": 15, "uciPoints": 3760, "uciYtd": 1680, "formScore": 84, "formTrend": "hot", "monthlyUci": [120, 460, 890, 1210, 1680], "recentResults": [{"race": "Giro Etappe 1", "date": "2026-05-09", "rank": 1}, {"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 42}]},
        {"id": "almeida", "name": "Joao Almeida", "team": "UAE Team Emirates", "nationality": "POR", "price": 14, "uciPoints": 3420, "uciYtd": 1490, "formScore": 79, "formTrend": "steady", "monthlyUci": [0, 290, 680, 1090, 1490], "recentResults": [{"race": "Giro Etappe 2 (EZF)", "date": "2026-05-10", "rank": 3}]},
        {"id": "ayuso", "name": "Juan Ayuso", "team": "UAE Team Emirates", "nationality": "ESP", "price": 14, "uciPoints": 3350, "uciYtd": 1710, "formScore": 85, "formTrend": "up", "monthlyUci": [0, 340, 810, 1240, 1710], "recentResults": [{"race": "Giro Etappe 2 (EZF)", "date": "2026-05-10", "rank": 2}]},
        {"id": "merlier", "name": "Tim Merlier", "team": "Soudal Quick-Step", "nationality": "BEL", "price": 14, "uciPoints": 3290, "uciYtd": 1320, "formScore": 72, "formTrend": "steady", "monthlyUci": [190, 510, 820, 1040, 1320], "recentResults": [{"race": "Giro Etappe 1", "date": "2026-05-09", "rank": 3}]},
        {"id": "pidcock", "name": "Tom Pidcock", "team": "Q36.5 Pro Cycling", "nationality": "GBR", "price": 13, "uciPoints": 2980, "uciYtd": 1090, "formScore": 61, "formTrend": "down", "monthlyUci": [90, 320, 680, 890, 1090], "recentResults": [{"race": "Giro Etappe 3", "date": "2026-05-11", "rank": 3}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": "DNF"}]},
        {"id": "skjelmose", "name": "Mattias Skjelmose", "team": "Lidl-Trek", "nationality": "DEN", "price": 12, "uciPoints": 2810, "uciYtd": 1240, "formScore": 76, "formTrend": "up", "monthlyUci": [0, 190, 520, 980, 1240], "recentResults": [{"race": "Amstel Gold Race", "date": "2026-04-19", "rank": 1}]},
        {"id": "kooij", "name": "Olav Kooij", "team": "Team Visma | Lease a Bike", "nationality": "NED", "price": 12, "uciPoints": 2690, "uciYtd": 1150, "formScore": 71, "formTrend": "steady", "monthlyUci": [140, 380, 620, 880, 1150], "recentResults": [{"race": "Giro Etappe 1", "date": "2026-05-09", "rank": 2}]},
        {"id": "tiberi", "name": "Antonio Tiberi", "team": "Bahrain Victorious", "nationality": "ITA", "price": 10, "uciPoints": 2150, "uciYtd": 980, "formScore": 73, "formTrend": "up", "monthlyUci": [0, 160, 410, 720, 980], "recentResults": [{"race": "Giro Etappe 2 (EZF)", "date": "2026-05-10", "rank": 4}]},
        {"id": "del-toro", "name": "Isaac del Toro", "team": "UAE Team Emirates", "nationality": "MEX", "price": 9, "uciPoints": 1980, "uciYtd": 1120, "formScore": 83, "formTrend": "hot", "monthlyUci": [80, 260, 510, 820, 1120], "recentResults": [{"race": "Milano-Torino", "date": "2026-03-18", "rank": 1}]},
        {"id": "lipowitz", "name": "Florian Lipowitz", "team": "Red Bull - BORA - hansgrohe", "nationality": "GER", "price": 9, "uciPoints": 1840, "uciYtd": 910, "formScore": 75, "formTrend": "up", "monthlyUci": [0, 140, 390, 680, 910], "recentResults": [{"race": "Giro Etappe 2 (EZF)", "date": "2026-05-10", "rank": 6}]},
        {"id": "brennan", "name": "Matthew Brennan", "team": "Team Visma | Lease a Bike", "nationality": "GBR", "price": 7, "uciPoints": 1420, "uciYtd": 870, "formScore": 81, "formTrend": "hot", "monthlyUci": [60, 210, 460, 690, 870], "recentResults": [{"race": "Giro Etappe 1", "date": "2026-05-09", "rank": 6}]},
        {"id": "jorgenson", "name": "Matteo Jorgenson", "team": "Team Visma | Lease a Bike", "nationality": "USA", "price": 15, "uciPoints": 3610, "uciYtd": 1640, "formScore": 84, "formTrend": "up", "monthlyUci": [0, 320, 910, 1340, 1640], "recentResults": [{"race": "Paris-Nice (GC)", "date": "2026-03-15", "rank": 1}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": 6}]},
        {"id": "hirschi", "name": "Marc Hirschi", "team": "Tudor Pro Cycling", "nationality": "SUI", "price": 12, "uciPoints": 2940, "uciYtd": 1180, "formScore": 77, "formTrend": "up", "monthlyUci": [90, 280, 560, 940, 1180], "recentResults": [{"race": "Amstel Gold Race", "date": "2026-04-19", "rank": 4}, {"race": "Flèche Wallonne", "date": "2026-04-22", "rank": 6}]},
        {"id": "kueng", "name": "Stefan Küng", "team": "Groupama-FDJ", "nationality": "SUI", "price": 11, "uciPoints": 2380, "uciYtd": 890, "formScore": 70, "formTrend": "steady", "monthlyUci": [40, 190, 460, 740, 890], "recentResults": [{"race": "Paris-Roubaix", "date": "2026-04-12", "rank": 5}]},
        {"id": "schmid", "name": "Mauro Schmid", "team": "Team Jayco AlUla", "nationality": "SUI", "price": 8, "uciPoints": 1650, "uciYtd": 740, "formScore": 75, "formTrend": "up", "monthlyUci": [110, 260, 420, 590, 740], "recentResults": [{"race": "Cadel Evans Race", "date": "2026-02-01", "rank": 2}]},
        {"id": "ganna", "name": "Filippo Ganna", "team": "INEOS Grenadiers", "nationality": "ITA", "price": 13, "uciPoints": 2890, "uciYtd": 1290, "formScore": 80, "formTrend": "steady", "monthlyUci": [60, 290, 740, 1080, 1290], "recentResults": [{"race": "Milano-Sanremo", "date": "2026-03-21", "rank": 5}, {"race": "Paris-Roubaix", "date": "2026-04-12", "rank": 6}]},
        {"id": "rodriguez", "name": "Carlos Rodriguez", "team": "INEOS Grenadiers", "nationality": "ESP", "price": 14, "uciPoints": 3120, "uciYtd": 1110, "formScore": 69, "formTrend": "steady", "monthlyUci": [0, 180, 470, 810, 1110], "recentResults": [{"race": "Tour de Romandie (GC)", "date": "2026-05-03", "rank": 5}]},
        {"id": "mas", "name": "Enric Mas", "team": "Movistar Team", "nationality": "ESP", "price": 13, "uciPoints": 2910, "uciYtd": 980, "formScore": 67, "formTrend": "steady", "monthlyUci": [0, 150, 420, 710, 980], "recentResults": [{"race": "Volta a Catalunya", "date": "2026-03-29", "rank": 4}]},
        {"id": "oconnor", "name": "Ben O'Connor", "team": "Team Jayco AlUla", "nationality": "AUS", "price": 14, "uciPoints": 3240, "uciYtd": 1020, "formScore": 63, "formTrend": "down", "monthlyUci": [140, 320, 540, 790, 1020], "recentResults": [{"race": "Tour de Romandie (GC)", "date": "2026-05-03", "rank": 9}]},
        {"id": "de-lie", "name": "Arnaud De Lie", "team": "Lotto", "nationality": "BEL", "price": 13, "uciPoints": 2760, "uciYtd": 780, "formScore": 52, "formTrend": "down", "monthlyUci": [80, 290, 510, 650, 780], "recentResults": [{"race": "Gent-Wevelgem", "date": "2026-03-29", "rank": 14}, {"race": "Ronde van Vlaanderen", "date": "2026-04-05", "rank": "DNF"}]},
        {"id": "nys", "name": "Thibau Nys", "team": "Lidl-Trek", "nationality": "BEL", "price": 11, "uciPoints": 2410, "uciYtd": 1340, "formScore": 87, "formTrend": "hot", "monthlyUci": [40, 180, 490, 990, 1340], "recentResults": [{"race": "Flèche Wallonne", "date": "2026-04-22", "rank": 3}, {"race": "Amstel Gold Race", "date": "2026-04-19", "rank": 5}]},
        {"id": "van-eetvelt", "name": "Lennert Van Eetvelt", "team": "Lotto", "nationality": "BEL", "price": 10, "uciPoints": 2180, "uciYtd": 1040, "formScore": 78, "formTrend": "up", "monthlyUci": [0, 290, 540, 820, 1040], "recentResults": [{"race": "UAE Tour (GC)", "date": "2026-02-22", "rank": 2}]},
        {"id": "ciccone", "name": "Giulio Ciccone", "team": "Lidl-Trek", "nationality": "ITA", "price": 11, "uciPoints": 2290, "uciYtd": 1160, "formScore": 81, "formTrend": "up", "monthlyUci": [0, 210, 490, 860, 1160], "recentResults": [{"race": "Liège-Bastogne-Liège", "date": "2026-04-26", "rank": 3}]},
        {"id": "groenewegen", "name": "Dylan Groenewegen", "team": "Team Jayco AlUla", "nationality": "NED", "price": 10, "uciPoints": 1940, "uciYtd": 790, "formScore": 66, "formTrend": "steady", "monthlyUci": [90, 260, 440, 610, 790], "recentResults": [{"race": "Scheldeprijs", "date": "2026-04-08", "rank": 4}]},
        {"id": "landa", "name": "Mikel Landa", "team": "Soudal Quick-Step", "nationality": "ESP", "price": 11, "uciPoints": 2310, "uciYtd": 930, "formScore": 72, "formTrend": "steady", "monthlyUci": [0, 140, 410, 680, 930], "recentResults": [{"race": "Volta a Catalunya", "date": "2026-03-29", "rank": 3}]},
        {"id": "bardet", "name": "Romain Bardet", "team": "Team Picnic PostNL", "nationality": "FRA", "price": 9, "uciPoints": 1780, "uciYtd": 680, "formScore": 60, "formTrend": "down", "monthlyUci": [0, 110, 280, 490, 680], "recentResults": [{"race": "Liège-Bastogne-Liège", "date": "2026-04-26", "rank": 14}]},
        {"id": "seixas", "name": "Paul Seixas", "team": "Decathlon AG2R La Mondiale", "nationality": "FRA", "price": 8, "uciPoints": 1590, "uciYtd": 1080, "formScore": 86, "formTrend": "hot", "monthlyUci": [40, 190, 460, 780, 1080], "recentResults": [{"race": "Tour of the Alps", "date": "2026-04-24", "rank": 4}, {"race": "Liège-Bastogne-Liège", "date": "2026-04-26", "rank": 11}]},
    ],
    "monuments": [
        {
            "id": "strade-bianche",
            "name": "Strade Bianche",
            "date": "2027-03-06",
            "startTime": "2027-03-06T10:00:00Z",
            "startTimeTs": datetime(2027, 3, 6, 10, 0, 0, tzinfo=timezone.utc),
            "status": "open",
            "startlist": ["pogacar", "van-der-poel", "pidcock", "van-aert", "hirschi", "seixas", "del-toro"],
            "results": {},
        },
        {
            "id": "milano-sanremo",
            "name": "Milano-Sanremo",
            "date": "2027-03-20",
            "startTime": "2027-03-20T09:00:00Z",
            "startTimeTs": datetime(2027, 3, 20, 9, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["pogacar", "van-der-poel", "van-aert", "philipsen", "pedersen", "girmay", "milan", "pidcock", "kooij", "ganna"],
            "results": {},
        },
        {
            "id": "ronde-van-vlaanderen",
            "name": "Ronde van Vlaanderen",
            "date": "2027-04-04",
            "startTime": "2027-04-04T08:00:00Z",
            "startTimeTs": datetime(2027, 4, 4, 8, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["pogacar", "van-der-poel", "van-aert", "pedersen", "girmay", "pidcock", "jorgenson", "brennan"],
            "results": {},
        },
        {
            "id": "paris-roubaix",
            "name": "Paris-Roubaix",
            "date": "2027-04-11",
            "startTime": "2027-04-11T09:00:00Z",
            "startTimeTs": datetime(2027, 4, 11, 9, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["van-der-poel", "van-aert", "pedersen", "philipsen", "girmay", "merlier", "ganna", "kueng", "brennan"],
            "results": {},
        },
        {
            "id": "amstel-gold-race",
            "name": "Amstel Gold Race",
            "date": "2027-04-18",
            "startTime": "2027-04-18T08:30:00Z",
            "startTimeTs": datetime(2027, 4, 18, 8, 30, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["pogacar", "van-der-poel", "evenepoel", "pidcock", "skjelmose", "hirschi", "nys", "seixas"],
            "results": {},
        },
        {
            "id": "liege-bastogne-liege",
            "name": "Liège-Bastogne-Liège",
            "date": "2027-04-25",
            "startTime": "2027-04-25T08:15:00Z",
            "startTimeTs": datetime(2027, 4, 25, 8, 15, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["pogacar", "evenepoel", "skjelmose", "pidcock", "almeida", "ayuso", "del-toro", "ciccone", "seixas"],
            "results": {},
        },
        {
            "id": "il-lombardia",
            "name": "Il Lombardia",
            "date": "2027-10-09",
            "startTime": "2027-10-09T08:30:00Z",
            "startTimeTs": datetime(2027, 10, 9, 8, 30, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "startlist": ["pogacar", "evenepoel", "vingegaard", "roglic", "almeida", "tiberi", "lipowitz", "seixas"],
            "results": {},
        },
    ],
    "grandTours": [
        {
            "id": "giro-2027",
            "name": "Giro d'Italia 2027",
            "startTime": "2027-05-08T11:00:00Z",
            "startTimeTs": datetime(2027, 5, 8, 11, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "currentStage": 0,
            "totalStages": 21,
            "budget": 100,
            "maxTransfers": 2,
            "startlist": ["roglic", "ayuso", "almeida", "tiberi", "del-toro", "lipowitz", "milan", "kooij", "merlier", "pedersen", "pidcock", "van-aert", "brennan"],
            "stages": [],
            "finalClassification": {"gc": [], "points": [], "kom": [], "youth": []},
        },
        {
            "id": "tour-2027",
            "name": "Tour de France 2027",
            "startTime": "2027-07-03T10:00:00Z",
            "startTimeTs": datetime(2027, 7, 3, 10, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "currentStage": 0,
            "totalStages": 21,
            "budget": 100,
            "maxTransfers": 2,
            "startlist": ["pogacar", "vingegaard", "evenepoel", "roglic", "almeida", "lipowitz", "philipsen", "girmay", "milan", "van-aert", "van-der-poel", "skjelmose", "seixas"],
            "stages": [],
            "finalClassification": {"gc": [], "points": [], "kom": [], "youth": []},
        },
        {
            "id": "vuelta-2027",
            "name": "Vuelta a España 2027",
            "startTime": "2027-08-21T12:00:00Z",
            "startTimeTs": datetime(2027, 8, 21, 12, 0, 0, tzinfo=timezone.utc),
            "status": "upcoming",
            "currentStage": 0,
            "totalStages": 21,
            "budget": 100,
            "maxTransfers": 2,
            "startlist": ["evenepoel", "roglic", "ayuso", "almeida", "tiberi", "del-toro", "skjelmose", "kooij", "rodriguez", "mas", "landa"],
            "stages": [],
            "finalClassification": {"gc": [], "points": [], "kom": [], "youth": []},
        },
    ],
}


def init_db(key_path: str | None) -> firestore.Client:
    if not firebase_admin._apps:
        if key_path:
            cred = credentials.Certificate(key_path)
        else:
            raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON")
            if not raw:
                raise SystemExit("Provide --key <path-to-json> or FIREBASE_SERVICE_ACCOUNT_JSON")
            cred = credentials.Certificate(json.loads(raw))
        firebase_admin.initialize_app(cred)
    return firestore.client()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed initial Firestore data")
    parser.add_argument("--key", help="Path to Firebase service account JSON")
    args = parser.parse_args()

    db = init_db(args.key)

    db.collection("meta").document("config").set(INITIAL_SEED["config"], merge=True)
    for u in INITIAL_SEED["users"]:
        db.collection("users").document(u["id"]).set(u, merge=True)
    for r in INITIAL_SEED["riders"]:
        db.collection("riders").document(r["id"]).set(r, merge=True)
    for m in INITIAL_SEED["monuments"]:
        db.collection("monuments").document(m["id"]).set(m, merge=True)
    for g in INITIAL_SEED["grandTours"]:
        db.collection("grandTours").document(g["id"]).set(g, merge=True)
    for old_gt in ("giro-2026", "tour-2026", "vuelta-2026"):
        db.collection("grandTours").document(old_gt).delete()

    print("Firestore seeded successfully!")
    print("Admin login: UserName='Lukas (Admin)', InviteCode='ADMIN-2026'")


if __name__ == "__main__":
    main()
