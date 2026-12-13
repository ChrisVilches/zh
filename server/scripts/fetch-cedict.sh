#!/usr/bin/env sh
# Downloads CC-CEDICT (CC BY-SA 4.0) into server/data/cedict.txt
set -e
cd "$(dirname "$0")/.."
mkdir -p data
curl -fL https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz | gunzip > data/cedict.txt
wc -l data/cedict.txt
