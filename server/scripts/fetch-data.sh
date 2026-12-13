#!/usr/bin/env sh
# Downloads dictionary data into server/data/:
#   - CC-CEDICT (CC BY-SA 4.0): Chinese-English dictionary
#   - KANJIDIC2 (EDRDG, CC BY-SA 4.0): Japanese kanji readings and meanings
set -e
cd "$(dirname "$0")/.."
mkdir -p data
curl -fL https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz | gunzip > data/cedict.txt
curl -fL http://www.edrdg.org/kanjidic/kanjidic2.xml.gz | gunzip > data/kanjidic2.xml
wc -l data/cedict.txt
grep -c "<character>" data/kanjidic2.xml
