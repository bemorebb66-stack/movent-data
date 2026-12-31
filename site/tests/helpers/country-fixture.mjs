import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
/** The country file that belongs to data/market-manifest.json, compressed because it is 10 MB or more. */
export const countryFixture=code=>JSON.parse(gunzipSync(readFileSync(new URL(`../fixtures/${code}.json.gz`,import.meta.url))));
