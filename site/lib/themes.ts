import type {ResearchStock} from "./research";
export type ThemeMember={ticker:string;name:string;role:string};
export type ResearchTheme={id:string;label:string;title:string;description:string;scope:string;members:ThemeMember[];sources:{label:string;url:string}[]};
export type ThemeView=Omit<ResearchTheme,"members">&{members:(ThemeMember&{stock:ResearchStock|null;hasRoute:boolean;reason:string|null})[]};
export const researchThemes:ResearchTheme[]=[
 {id:"bigtech",label:"빅테크",title:"주요 빅테크 6개 기업",description:"플랫폼·클라우드·AI를 중심으로 선정한 기업입니다. 조용한 종목도 함께 확인하세요.",scope:"MOVENT가 편집한 6개 기업 목록으로, 시가총액 순위나 공식 지수가 아닙니다. Alphabet은 GOOGL 한 종류만 포함합니다.",sources:[],members:[
  {ticker:"AAPL",name:"애플",role:"디바이스·플랫폼"},{ticker:"MSFT",name:"마이크로소프트",role:"소프트웨어·클라우드"},{ticker:"AMZN",name:"아마존",role:"커머스·클라우드"},{ticker:"GOOGL",name:"알파벳",role:"검색·클라우드"},{ticker:"META",name:"메타",role:"소셜 플랫폼"},{ticker:"NVDA",name:"엔비디아",role:"AI 반도체"}
 ]},
 {id:"chips",label:"반도체 설계·제조",title:"반도체 설계·제조 대표 목록",description:"칩 설계, IP, 제조 기업을 함께 보되 역할은 구분합니다. 메모리와 장비는 별도 분야로 제공합니다.",scope:"설계·IP·제조를 살펴보기 위한 편집 목록입니다. 산업 전체를 포함하지 않으며, 미국 상장 종목 중 현재 제공되지 않는 종목은 별도로 표시합니다.",sources:[],members:[
  {ticker:"NVDA",name:"엔비디아",role:"칩 설계"},{ticker:"AMD",name:"AMD",role:"칩 설계"},{ticker:"AVGO",name:"브로드컴",role:"반도체·소프트웨어"},{ticker:"QCOM",name:"퀄컴",role:"칩 설계"},{ticker:"ARM",name:"Arm",role:"반도체 IP"},{ticker:"INTC",name:"인텔",role:"설계·제조"},{ticker:"TSM",name:"TSMC",role:"파운드리"}
 ]},
 {id:"memory",label:"메모리·플래시",title:"미국 상장 메모리·플래시",description:"마이크론과 샌디스크의 활동을 비교합니다. DRAM·NAND와 플래시 저장장치는 역할이 다릅니다.",scope:"미국 상장 편집 목록 2개사입니다. 삼성전자·SK하이닉스는 현재 제공하지 않으며, 이 두 종목의 상태를 메모리 시장 전체로 해석할 수 없습니다. HDD 중심 업체는 포함하지 않습니다.",sources:[{label:"Micron 제품 범위",url:"https://www.micron.com/products"},{label:"Sandisk 사업 소개",url:"https://www.sandisk.com/company/about-us"}],members:[
  {ticker:"MU",name:"마이크론",role:"DRAM·NAND"},{ticker:"SNDK",name:"샌디스크",role:"플래시·SSD"}
 ]},
 {id:"equipment",label:"반도체 장비",title:"반도체 장비 대표 목록",description:"칩 생산에 필요한 노광·공정·검사 장비 기업을 함께 확인합니다.",scope:"현재 원본의 Semiconductor Equipment & Materials 분류 중 선정한 4개사입니다. 전체 장비 시장을 대표하는 지수가 아니며 선정 순서는 추천 순위가 아닙니다.",sources:[{label:"ASML 제품 범위",url:"https://www.asml.com/en/products"}],members:[
  {ticker:"ASML",name:"ASML",role:"노광 장비"},{ticker:"AMAT",name:"어플라이드 머티어리얼즈",role:"공정 장비"},{ticker:"LRCX",name:"램리서치",role:"공정 장비"},{ticker:"KLAC",name:"KLA",role:"검사·계측"}
 ]}
];
export function themeSummary(members:{stock:ResearchStock|null}[]){
 const available=members.flatMap(x=>x.stock?[x.stock]:[]),comparable=available.filter(x=>x.quality!=="sensitive");
 return {total:members.length,available:available.length,comparable:comparable.length,restricted:available.length-comparable.length,increased:comparable.filter(x=>x.ratio20>=1.5).length,anomalous:comparable.filter(x=>x.anomalous).length};
}
