export function MoventScore({score,change}:{score:number|null;change:number|null}){
 return <div className="movent-score-readout"><span className="movent-score-label">MOVENT <small>/ 100</small></span><strong>{score===null?"—":score.toFixed(1)}</strong>{score!==null&&<meter min={0} max={100} value={score} aria-label={`활동 이례성 ${score.toFixed(1)}점`}/>}<span className="movent-score-delta">5거래일 <b>{change===null?"비교 불가":`${change>0?"+":""}${change.toFixed(1)}점`}</b></span></div>;
}
