#!/usr/bin/env python
"""Generate synthetic NCRB-style suicide data for 10 Vidarbha districts."""
import csv
import os
import random

random.seed(42)

DISTRICTS = [
    ('Yavatmal', 19.2, 5),
    ('Wardha', 16.8, 4),
    ('Buldhana', 14.5, 4),
    ('Akola', 11.2, 3),
    ('Amravati', 9.8, 3),
    ('Nagpur', 5.5, 2),
    ('Washim', 12.5, 3),
    ('Hingoli', 11.8, 3),
    ('Parbhani', 10.5, 3),
    ('Nanded', 10.0, 3),
]

YEARS = list(range(2015, 2026))

FARMER_POP = {
    'Yavatmal': 1800000,
    'Wardha': 750000,
    'Buldhana': 1600000,
    'Akola': 1100000,
    'Amravati': 1800000,
    'Nagpur': 1200000,
    'Washim': 700000,
    'Hingoli': 700000,
    'Parbhani': 1100000,
    'Nanded': 2000000,
}

def make_rate(base, volatility):
    noise = random.gauss(0, volatility)
    rate = base + noise
    return max(3, round(rate, 2))

def main():
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'data')
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, 'ncrb_synthetic.csv')

    with open(out_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['district', 'year', 'farmer_suicides', 'farmer_population', 'suicide_rate_per_1l'])

        for district_name, base_rate, volatility in DISTRICTS:
            pop = FARMER_POP[district_name]
            for year in YEARS:
                rate = make_rate(base_rate, volatility)
                if year >= 2021:
                    rate *= random.uniform(1.0, 1.05)
                if district_name == 'Yavatmal' and year >= 2023:
                    rate *= random.uniform(1.08, 1.15)
                rate = round(max(3, rate), 2)
                suicides = int(round(rate * pop / 100000))
                writer.writerow([district_name, year, suicides, pop, rate])

    print(f"Wrote synthetic NCRB data to {out_path}")
    print(f"  Districts: {len(DISTRICTS)}")
    print(f"  Years: {YEARS[0]}-{YEARS[-1]}")
    print(f"  Records: {len(DISTRICTS) * len(YEARS)}")

if __name__ == '__main__':
    main()
