"use client";
import {useMemo,useState} from "react";
import type {classificationRows} from "../lib/classification-report";
export function ClassificationTable({data,country}:{data:string;country:string}){
 const rows=useMemo(()=>JSON.parse(data) as ReturnType<typeof classificationRows>,[data]),[query,setQuery]=useState(""),[review,setReview]=useState(false);
 const visible=rows.filter(r=>(!review||r.review)&&`${r.sector} ${r.industry} ${r.sourceIndustry} ${r.sourceSector} ${r.industryId}`.toLowerCase().includes(query.toLowerCase()));
 return <><div className="explorer-toolbar"><label>분류 검색<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="원본·표준 업종·분류 코드"/></label><label><input type="checkbox" checked={review} onChange={e=>setReview(e.target.checked)}/>추가 검수 대상만</label><a href={`/api/classification/${country}.csv`} download={`movent-classification-${country}.csv`}>전체 대응표 CSV ↓</a></div><p role="status">{visible.length}개 대응 관계</p><div className="responsive-table data-table-scroll"><table className="table"><thead><tr><th>표준 섹터</th><th>표준 업종 · 코드</th><th>원본 업종</th><th>원본 섹터</th><th>연결 근거</th><th>반영 / 추적</th></tr></thead><tbody>{visible.map((r,i)=><tr key={i}><td>{r.sector}<small>{r.sectorId}</small></td><td>{r.industry}<small>{r.industryId||"미분류 · 동종군 없음"}</small></td><td>{r.sourceIndustry}</td><td>{r.sourceSector}</td><td>{r.basis==="explicit-alias"?"별칭 통합":r.basis==="industry-map"?"업종별 섹터 매핑":"원본 업종 유지"}{r.review&&<small className="coverage-warning">추가 검수 대상</small>}</td><td>{r.included} / {r.tracked}</td></tr>)}</tbody></table></div></>;
}
