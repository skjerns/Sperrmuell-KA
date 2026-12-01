"""
Turn the calendars in kalender/<year>.json into the compact files the
website loads (../data/<year>.json plus ../data/years.json).

Streets without coordinates are geocoded once via Nominatim and cached
in street_coords.json.

usage: python 1_build_site_data.py [--retry-missing]

@author: skjerns
"""
import os
import re
import sys
import json
from datetime import datetime
from commons import (KALENDER_DIR, load_coords, save_coords, street_key,
                     get_street_coords, in_karlsruhe)

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')


def clean_name(street):
    """repair old spellings like 'BLUMENSTRASSE' or 'HermannstraSSe'"""
    street = re.sub(r'(?<=[a-zäöü])SS', 'ss', street.strip())
    if street.isupper():
        street = re.sub(r"[^\s\-.]+", lambda m: m[0].capitalize(), street)
    # the extractor stores 'ß' as 'ss', undo that for the common suffix
    return re.sub(r'(s|S)trass(e?)\b', lambda m: f'{m[1]}traß{m[2]}', street)


def canonical_names(years):
    """display name per street key, taking the spelling of the newest year"""
    names = {}
    for year in sorted(years):
        with open(os.path.join(KALENDER_DIR, f'{year}.json'), encoding='utf-8') as f:
            for streets in json.load(f).values():
                for street in streets:
                    if not street.isupper() and 'SS' not in street:
                        names[street_key(street)] = clean_name(street)
    return names


def build_year(year, coords, names, retry_missing=False):
    with open(os.path.join(KALENDER_DIR, f'{year}.json'), encoding='utf-8') as f:
        kalender = json.load(f)

    days = {}
    n_streets = n_located = 0
    for date, streets in kalender.items():
        day = datetime.strptime(date, '%d.%m.%Y')
        if day.year != year:
            print(f'  skipping {date}, not in {year}')
            continue
        entries = []
        for street in sorted(set(streets), key=str.casefold):
            lonlat = get_street_coords(street, coords, retry_missing)
            n_streets += 1
            name = names.get(street_key(street)) or clean_name(street)
            if in_karlsruhe(lonlat):
                n_located += 1
                entries.append([name, round(lonlat[1], 5), round(lonlat[0], 5)])
            else:
                entries.append([name, None, None])
        days[day.strftime('%Y-%m-%d')] = entries

    days = dict(sorted(days.items()))
    with open(os.path.join(DATA_DIR, f'{year}.json'), 'w', encoding='utf-8') as f:
        json.dump({'year': year, 'days': days}, f, ensure_ascii=False,
                  separators=(',', ':'))
    print(f'{year}: {len(days)} days, {n_streets} streets, '
          f'{n_streets - n_located} without location')
    return {'year': year, 'days': len(days), 'streets': n_streets}


if __name__ == '__main__':
    retry_missing = '--retry-missing' in sys.argv
    os.makedirs(DATA_DIR, exist_ok=True)
    coords = load_coords()
    years = sorted(int(f[:4]) for f in os.listdir(KALENDER_DIR)
                   if re.fullmatch(r'\d{4}\.json', f))
    names = canonical_names(years)
    summary = []
    try:
        for year in years:
            summary.append(build_year(year, coords, names, retry_missing))
    finally:
        save_coords(coords)

    with open(os.path.join(DATA_DIR, 'years.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)
