"""
Shared helpers for the Sperrmüll scripts.

@author: skjerns
"""
import os
import json
import time

HERE = os.path.dirname(os.path.abspath(__file__))
KALENDER_DIR = os.path.join(HERE, 'kalender')
COORDS_JSON = os.path.join(HERE, 'street_coords.json')

# rough bounding box of the Karlsruhe city area (lon_min, lat_min, lon_max, lat_max)
KA_BBOX = (8.27, 48.93, 8.55, 49.10)


def street_key(street):
    """normalised key used in street_coords.json"""
    return street.strip().replace('ß', 'ss').upper()


def in_karlsruhe(lonlat):
    if not lonlat:
        return False
    lon, lat = lonlat
    return KA_BBOX[0] < lon < KA_BBOX[2] and KA_BBOX[1] < lat < KA_BBOX[3]


def load_coords():
    if os.path.isfile(COORDS_JSON):
        with open(COORDS_JSON, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {}


def save_coords(coords):
    with open(COORDS_JSON, 'w', encoding='utf-8') as f:
        json.dump(coords, f, indent=4, ensure_ascii=False)


def geocode_street(street):
    """look up a street in Karlsruhe via Nominatim, returns [lon, lat] or None.

    Results are restricted to the city area. Nominatim allows at most
    one request per second, so this sleeps after each call.
    """
    import requests
    params = {'street': street, 'city': 'Karlsruhe', 'country': 'Germany',
              'format': 'json', 'limit': 1, 'bounded': 1,
              'viewbox': ','.join(map(str, KA_BBOX))}
    try:
        res = requests.get('https://nominatim.openstreetmap.org/search',
                           params=params, timeout=30,
                           headers={'User-Agent': 'sperrmuell-ka-map'})
        res.raise_for_status()
        hits = res.json()
    finally:
        time.sleep(1.1)
    if not hits:
        print(f'  no location found for {street}')
        return None
    return [float(hits[0]['lon']), float(hits[0]['lat'])]


_retried = set()


def get_street_coords(street, coords=None, retry_missing=False):
    """return [lon, lat] for a street, geocoding and caching unknown ones"""
    own = coords is None
    if own:
        coords = load_coords()
    key = street_key(street)
    retry = retry_missing and coords.get(key, 0) is None and key not in _retried
    known = key in coords and not retry
    if known and (coords[key] is None or in_karlsruhe(coords[key])):
        return coords[key]
    # display names in the kalender use 'strasse', Nominatim prefers 'straße'
    name = street.replace('strasse', 'straße').replace('Strasse', 'Straße')
    _retried.add(key)
    coords[key] = geocode_street(name)
    if own:
        save_coords(coords)
    return coords[key]
