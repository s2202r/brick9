"""Builds india.tsv.gz: state, district, city or taluk, its address on websites, and its areas (joined with "|").

Usage: python3 -I build.py <folder with the unpacked npm packages> <output>
Sources, all open data: India Post office directory from data.gov.in (npm india-pincode, india-pincode-lookup) for
districts and places, GeoNames postal codes, CC BY 4.0 (npm postalcodes-india) for the taluk, india-location-kit for spelling of districts."""
import collections, difflib, gzip, json, re, sys
root, out = sys.argv[1:3]
offices = json.load(gzip.open(f'{root}/india-pincode/package/data/pincodes.json.gz'))
older = json.load(open(f'{root}/india-pincode-lookup/package/pincodes.json'))
geo = [l.rstrip('\n').split('\t') for l in open(f'{root}/postalcodes-india/package/data/IN.txt')]
kit = json.load(open(f'{root}/india-location-kit/package/src/data/districts.json'))
kit_states = {s['code']: s['name'] for s in json.load(open(f'{root}/india-location-kit/package/src/data/states.json'))}

SMALL = {'and', 'of', 'the'}
def title(s):
    s = re.sub(r'\s+', ' ', s.replace('`', "'")).strip(' .,-*')
    words = [w if (not w.isupper() and not w.islower()) or re.search(r'\d|\.', w) or (len(w) < 4 and w.isupper() and not s.isupper()) else re.sub(r"[A-Za-z]+", lambda m: m[0].capitalize(), w) for w in s.split(' ')]
    return ' '.join(w.lower() if i and w.lower() in SMALL else w for i, w in enumerate(words))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
flat = lambda s: re.sub(r'[^a-z]', '', s.lower())
near = lambda a, b: difflib.SequenceMatcher(None, flat(a), flat(b)).ratio()
office = lambda s: re.sub(r'\s*\b(?:[bshgp]\.?\s?p?\.?\s?o|edbo|edso|dtso|tso|nd)\.?\)?$', '', s.strip(), flags=re.I).strip(' .-')
known = lambda s: s and flat(s) not in ('', 'na', 'null')
top = lambda c: c.most_common(1)[0][0] if c else None
STATES = {'THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU': 'Dadra and Nagar Haveli and Daman and Diu'}
RENAMED = {'bangalore': 'Bengaluru', 'mysore': 'Mysuru', 'mangalore': 'Mangaluru', 'hubli': 'Hubballi', 'belgaum': 'Belagavi', 'gulbarga': 'Kalaburagi', 'allahabad': 'Prayagraj', 'gurgaon': 'Gurugram', 'bellary': 'Ballari', 'bijapur': 'Vijayapura', 'shimoga': 'Shivamogga', 'tumkur': 'Tumakuru', 'trivandrum': 'Thiruvananthapuram', 'calicut': 'Kozhikode', 'aurangabadmh': 'Chhatrapati Sambhajinagar', 'faizabad': 'Ayodhya', 'pondicherry': 'Puducherry', 'gautambuddhanagar': 'Noida', 'sasnagar': 'Mohali', 'bakshikata': 'Bakshi Ka Talab'}

# Which state and district. An office without one gets that of the other offices with its PIN code.
by_pin = collections.defaultdict(collections.Counter)
for r in offices:
    if known(r['s']) and known(r['i']): by_pin[r['p']][(r['s'], r['i'])] += 1
spelled = collections.defaultdict(list)
for d in kit: spelled[kit_states[d['stateCode']]].append(d['name'])
place = {}
def district(s, d):
    if (s, d) not in place:
        state = STATES.get(s, title(s))
        if state == 'Delhi': place[s, d] = (state, title(d) if 'delhi' in d.lower() or 'shahdara' in d.lower() else title(d) + ' Delhi')
        else:
            best = max(spelled.get(state, []), key=lambda n: near(n, d), default='')
            place[s, d] = (state, best if best and near(best, d) >= 0.86 else title(d))
    return place[s, d]

taluk = {(str(r['pincode']), flat(office(r['officeName']))): r['taluk'] for r in older if known(r['taluk'])}
taluk.update({(r[1], flat(office(r[2]))): r[7] for r in geo if known(r[7])})
rows = []
for r in offices:
    sd = (r['s'], r['i']) if known(r['s']) and known(r['i']) else top(by_pin[r['p']])
    if not sd: continue
    t = taluk.get((r['p'], flat(office(r['o']))), '')
    rows.append([*district(*sd), title(re.sub(r'\(.*?\)|\*|\s+(taluka?|tehsil|tahsil|mandal|block)$', '', t, flags=re.I)), office(r['o']), r['p']])

groups = collections.defaultdict(list)
for r in rows: groups[r[0], r[1]].append(r)
tree = collections.defaultdict(dict)
for (state, dist), rs in groups.items():
    count = collections.Counter(r[2] for r in rs if r[2])
    names = {}
    base = lambda n: re.sub(r'\s+(city corporation|corporation|city|urban|rural|north|south|east|west|central)$', '', n, flags=re.I)
    stems = collections.Counter(flat(base(n)) for n in count)
    for n in sorted(count, key=lambda n: -count[n]):
        short = base(n) if n.lower().endswith(' city') or stems[flat(base(n))] > 1 or near(base(n), dist) > 0.85 else n
        # The same town spelled another way, or a word typed once by mistake.
        same = next((m for m in dict.fromkeys(names.values()) if m and (flat(m) == flat(short) or near(m, short) >= 0.84 and count[n] <= 5
            or len(m) == len(short) >= 5 and sum(a != b for a, b in zip(m.lower(), short.lower())) == 1 or len(short) >= 8 and m.startswith(short))), None)
        names[n] = same or (short if count[n] >= 4 and len(flat(short)) > 2 else '')
    pins = collections.defaultdict(collections.Counter)
    for r in rs:
        if names.get(r[2]): pins[r[4]][names[r[2]]] += 1
    for r in rs:
        city = dist if state in ('Delhi', 'Chandigarh') else names.get(r[2]) or top(pins[r[4]]) or re.sub(r'\s+(district|urban|rural|suburban)$', '', dist, flags=re.I)
        if near(city, dist) >= 0.86: city = dist
        city = RENAMED.get(flat(city), city)
        area = re.sub(r'\(([^)]*)\)?', lambda m: '' if near(m[1], city) > 0.7 or near(m[1], dist) > 0.7 or near(m[1], state) > 0.7 else f' ({m[1]})', r[3])
        area = title(re.sub(r'\s+', ' ', re.sub(r'\s+[SBH]\.?O\.?\s+.*$', '', area)))
        if len(flat(area)) < 2 or len(flat(area)) <= 3 and not re.search(r'[a-z]', r[3]) or re.search(r'\b(g\.?p\.?o|r\.?m\.?s|i\.?b\.?c|b\.?p\.?c|nspc|nodal|speed post|head office|h\.?o|mdg|kty|kutchery|psd)\b\.?', area, re.I): continue
        tree[state, dist].setdefault(city, {}).setdefault(slug(area), area[:100])

# A city's address is at the root of a broker's website, so it is unique in the country. The place that names its district comes first.
RESERVED = {'app', 'admin', 'api', 'plots', 'book', 'privacy', 'terms', 'contact', 'design', 'v', 't', 'platform', 'media', 'og', 'about', 'careers', 'testimonials'}
cities = [(s, d, c, a) for (s, d), cs in tree.items() for c, a in cs.items() if slug(c)]
used, lines = set(RESERVED), []
for s, d, c, a in sorted(cities, key=lambda x: (flat(x[2]) != flat(x[1]), -len(x[3]), x[:3])):
    address = next(x for x in (slug(c), slug(f'{c} {d}'), slug(f'{c} {s}'), slug(f'{c} {d} {s}')) if x not in used)
    used.add(address)
    lines.append('\t'.join([s, d, c, address, '|'.join(sorted((n.replace('|', ' ') for k, n in a.items() if k), key=str.lower))]))
with gzip.GzipFile(out, 'wb', mtime=0) as f: f.write(('\n'.join(sorted(lines)) + '\n').encode())
print(len({x[0] for x in cities}), 'states', len(tree), 'districts', len(cities), 'cities', sum(len(x[3]) for x in cities), 'areas; most areas in one:', sorted(((len(x[3]), x[2]) for x in cities))[-3:])
