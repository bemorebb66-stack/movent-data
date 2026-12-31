import {Header} from '../../components/Header';
import {Footer} from '../../components/UI';
import {NewsResearch} from '../../components/NewsResearch';
export const metadata={title:'뉴스와 거래 반응 | MOVENT',description:'뉴스 출처와 게시 시점, 관련 종목, 발표 전후 거래 활동을 함께 확인합니다.'};
export default function NewsPage(){return <><main className="page research-page" id="main-content"><Header/><p className="eyebrow">MOVENT · 사건 관측</p><h1>발표와 거래 활동을 함께 살펴보세요.</h1><NewsResearch/></main><Footer/></>}
