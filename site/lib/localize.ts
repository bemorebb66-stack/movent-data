import koreanCompanyNamesJson from "../data/korean-company-names.json";

const koreanCompanyNames = koreanCompanyNamesJson.names as Record<string, string>;

const sectorNames: Record<string, string> = {
  "Basic Materials": "소재",
  "Communication Services": "커뮤니케이션 서비스",
  "Consumer Cyclical": "임의 소비재",
  "Consumer Defensive": "필수 소비재",
  Energy: "에너지",
  "Financial Services": "금융",
  Healthcare: "헬스케어",
  Industrials: "산업재",
  "Real Estate": "부동산",
  Technology: "테크놀로지",
  Utilities: "유틸리티",
  Unknown: "기타",
};

export function koreanCompanyName(ticker: string, fallback: string) {
  const translated=koreanCompanyNames[ticker.toUpperCase()];
  // The upstream alias file is machine-assisted. Obvious instruction-like or
  // corrupted strings must never replace the exchange's canonical name.
  if(!translated||/하세요|를 구축|INC 수업|CORP 수업|LTD 수업/i.test(translated))return fallback;
  return translated;
}

export function koreanSectorName(name: string) {
  return sectorNames[name] || name;
}
