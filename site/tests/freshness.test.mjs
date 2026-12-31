import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

import {loadTS} from "./helpers/load-ts.mjs";
const {latestExpectedSession,dataFreshness}=loadTS(new URL("../lib/freshness.ts",import.meta.url).pathname);
test("weekends and Labor Day retain the Friday session",()=>{
  assert.equal(latestExpectedSession(new Date("2026-09-07T23:00:00Z")),"2026-09-04");
  assert.equal(latestExpectedSession(new Date("2026-09-06T10:00:00Z")),"2026-09-04");
});
test("final cutoff respects summer and winter New York time",()=>{
  assert.equal(latestExpectedSession(new Date("2026-09-08T20:59:00Z")),"2026-09-04");
  assert.equal(latestExpectedSession(new Date("2026-09-08T21:00:00Z")),"2026-09-08");
  assert.equal(latestExpectedSession(new Date("2026-12-01T21:59:00Z")),"2026-11-30");
  assert.equal(latestExpectedSession(new Date("2026-12-01T22:00:00Z")),"2026-12-01");
});
test("one missing session is delayed and expired calendars fail closed",()=>{
  assert.equal(dataFreshness("2026-09-03","final",new Date("2026-09-06T10:00:00Z")).delayed,true);
  assert.equal(dataFreshness("2026-09-04","final",new Date("2026-09-06T10:00:00Z")).delayed,false);
  assert.equal(dataFreshness("2029-01-02","final",new Date("2029-01-03T23:00:00Z")).delayed,true);
});

test("country calendars keep local holidays and cutoffs independent",()=>{
 const schedule={timezone:"Asia/Seoul",finalHour:18,validFrom:"2026-09-01",validThrough:"2026-09-30",holidays:["2026-09-08"]};
 assert.equal(latestExpectedSession(new Date("2026-09-08T23:00:00Z"),schedule),"2026-09-07");
 assert.equal(latestExpectedSession(new Date("2026-09-08T23:00:00Z")),"2026-09-08");
});

test('collection times are fixed KST for Asia and the US across DST',()=>{
 const {marketFreshness}=loadTS(new URL('../lib/freshness.ts',import.meta.url).pathname);
 const kr={timezone:'Asia/Seoul',finalHour:18,validFrom:'2026-01-01',validThrough:'2026-12-31',holidays:[]};
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T07:59:00Z'),kr).nextCollectionAt,'2026-10-28T08:00:00.000Z');
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T08:01:00Z'),kr).expectedSession,'2026-10-28');
 const us={...kr,timezone:'America/New_York'};
 for(const day of ['2026-09-08','2026-12-01'])assert.equal(marketFreshness(day,'final',new Date(day+'T21:59:00Z'),us).nextCollectionAt,day+'T22:00:00.000Z');
 assert.equal(marketFreshness('2026-11-30','final',new Date('2026-12-01T22:01:00Z'),us).expectedSession,'2026-12-01');
});

test('Korean close is respected before the retry window',()=>{
 const {marketFreshness}=loadTS(new URL('../lib/freshness.ts',import.meta.url).pathname);
 const kr={timezone:'Asia/Seoul',finalHour:18,validFrom:'2026-01-01',validThrough:'2026-12-31',holidays:[]};
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T07:59:00Z'),kr).expectedSession,'2026-10-27');
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T08:01:00Z'),kr).expectedSession,'2026-10-28');
 const collecting=marketFreshness('2026-10-27','final',new Date('2026-10-28T08:30:00Z'),kr);
 assert.equal(collecting.dueAt,'2026-10-28T08:00:00.000Z');
 assert.equal(collecting.state,'waiting');
 const delayed=marketFreshness('2026-10-27','final',new Date('2026-10-28T09:01:00Z'),kr);
 assert.equal(delayed.label,'수집 지연');
 assert.equal(delayed.nextCollectionAt,'2026-10-29T08:00:00.000Z');
 assert.equal(marketFreshness('2026-10-28','final',new Date('2026-10-28T09:01:00Z'),kr).label,'최신 거래일 반영');
});
