"""Drop COPY blocks for tables Frankfurt does not let postgres write (platform-managed storage tables).

Usage: python3 filter_copy.py in.sql out.sql schema.table [schema.table ...]
"""

import sys

src, dst, *tables = sys.argv[1:]
skip_prefixes = tuple('COPY "%s"."%s" ' % tuple(t.split(".", 1)) for t in tables)
skipping = None
rows = {}

with open(src) as f, open(dst, "w") as out:
    for line in f:
        if skipping:
            if line.rstrip("\n") == "\\.":
                skipping = None
            else:
                rows[skipping] += 1
            continue
        if line.startswith(skip_prefixes):
            skipping = line.split(" (", 1)[0]
            rows[skipping] = 0
            continue
        out.write(line)

for name, n in rows.items():
    print(f"skipped {name}: {n} rows")
