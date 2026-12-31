import {Header} from "../components/Header";
import {Footer} from "../components/UI";

export default function NotFound(){return <><main className="page" id="main-content"><Header/><section className="empty not-found"><p className="eyebrow">404 · PAGE NOT FOUND</p><h1>찾는 페이지가 없습니다</h1><p>주소가 바뀌었거나 추적하지 않는 종목일 수 있습니다. 상단 검색에서 티커 또는 회사명을 다시 확인해 주세요.</p><div className="recovery-links"><a className="button" href="/stocks">종목 탐색</a><a className="secondary-button" href="/">오늘의 변화로 돌아가기</a></div></section></main><Footer/></>}
