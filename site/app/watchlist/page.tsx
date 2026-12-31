import type {Metadata} from "next";
import {Header} from "../../components/Header";
import {Footer} from "../../components/UI";
import {LiveWatchlist} from "../../components/LiveWatchlist";
export const metadata:Metadata={title:"내 관심종목의 변화",robots:{index:false,follow:false}};
export default function WatchlistPage(){return <><main className="page research-page" id="main-content"><Header/><section className="research-page-heading"><p className="eyebrow">나의 리서치</p><h1>지난번 이후,<br/>무엇이 달라졌을까요?</h1><p>저장한 종목의 거래 증가 기준과 이례적 활동 상태를 마지막 확인 시점과 비교합니다.</p></section><LiveWatchlist/></main><Footer/></>}

