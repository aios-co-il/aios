"""Copy storage files Tokyo -> Frankfurt. Skips files Frankfurt already has at the same size.

Usage: python3 copy_storage.py objects.csv   (rows: bucket_id,name,size)
Needs SUPABASE_ACCESS_TOKEN; fetches each project's service key from the Management API.
"""

import csv
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

OLD_REF = "zvoijyneresvkadpprel"
NEW_REF = "nzuaubfalileuihehlso"
UA = {"User-Agent": "aios-region-move"}


def service_key(ref):
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/api-keys?reveal=true",
        headers={"Authorization": "Bearer " + os.environ["SUPABASE_ACCESS_TOKEN"], **UA},
    )
    keys = json.load(urllib.request.urlopen(req))
    return next(k["api_key"] for k in keys if k["name"] == "service_role")


OLD_KEY = service_key(OLD_REF)
NEW_KEY = service_key(NEW_REF)


def auth(key):
    return {"Authorization": "Bearer " + key, "apikey": key, **UA}


def object_url(ref, bucket, name):
    return f"https://{ref}.supabase.co/storage/v1/object/{bucket}/{urllib.parse.quote(name, safe='/')}"


def frankfurt_size(bucket, name):
    req = urllib.request.Request(object_url(NEW_REF, bucket, name), headers=auth(NEW_KEY), method="HEAD")
    try:
        return urllib.request.urlopen(req, timeout=60).headers.get("Content-Length")
    except urllib.error.HTTPError:
        return None


def copy(row):
    bucket, name, size = row
    try:
        if size and frankfurt_size(bucket, name) == size:
            return "same", name
        src = urllib.request.urlopen(urllib.request.Request(object_url(OLD_REF, bucket, name), headers=auth(OLD_KEY)), timeout=300)
        body = src.read()
        headers = {**auth(NEW_KEY), "x-upsert": "true", "Content-Type": src.headers.get("Content-Type") or "application/octet-stream"}
        urllib.request.urlopen(urllib.request.Request(object_url(NEW_REF, bucket, name), data=body, headers=headers, method="POST"), timeout=300)
        return "copied", name
    except Exception as e:  # report every failure; the run continues
        return "failed", f"{bucket}/{name}: {e}"


rows = [r for r in csv.reader(open(sys.argv[1])) if r]
with ThreadPoolExecutor(8) as pool:
    results = list(pool.map(copy, rows))

counts = {k: sum(1 for s, _ in results if s == k) for k in ("same", "copied", "failed")}
print(f"total {len(rows)}: already there {counts['same']}, copied {counts['copied']}, failed {counts['failed']}")
for status, detail in results:
    if status == "failed":
        print("FAILED", detail)
