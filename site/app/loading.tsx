export default function Loading(){
 return <main className="shell route-loading" aria-busy="true"><p className="eyebrow">MOVENT · 시장 활동</p><div className="route-loading-title" role="status"><span className="route-spinner" aria-hidden="true"/>화면을 불러오고 있습니다</div><p>종목과 시장 정보를 준비하고 있어요.</p><div className="route-skeleton" aria-hidden="true"><i/><i/><i/></div></main>;
}
