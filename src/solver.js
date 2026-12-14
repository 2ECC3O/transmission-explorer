export function gauss(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];
  for(let r=0;r<n;r++){if(r===i)continue;const f=A[r][i]/A[i][i];if(!f)continue;for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}return b.map((x,i)=>x/A[i][i])}
// least squares with a tiny ridge: exact for determined systems, smallest speeds for free members (neutral)
function solveLS(rows,rhs,n){const A=[],b=[];for(let i=0;i<n;i++){A.push(new Array(n).fill(0));b.push(0)}
  rows.forEach((r,k)=>{const s=Math.max(...r.map(Math.abs))||1;for(let i=0;i<n;i++){if(!r[i])continue;for(let j=0;j<n;j++)A[i][j]+=r[i]*r[j]/s/s;b[i]+=r[i]*rhs[k]/s/s}});
  for(let i=0;i<n;i++)A[i][i]+=1e-9;return gauss(A,b)}
export function planetarySolver(P){const M=P.members,ix=Object.fromEntries(M.map((m,i)=>[m,i])),n=M.length;
  return (els,known)=>{const rows=[],rhs=[],row=(pr,val=0)=>{const r=new Array(n).fill(0);pr.forEach(([m,c])=>r[ix[m]]+=c);rows.push(r);rhs.push(val)};
    P.sets.forEach(g=>row([[g.s,g.Zs],[g.r,g.Zr],[g.c,-(g.Zs+g.Zr)]]));
    els.forEach(e=>{const E=P.el[e];E.b?row([[E.a,1],[E.b,-1]]):row([[E.a,1]])});known.forEach(([m,val])=>row([[m,1]],val));
    const x=solveLS(rows,rhs,n);return Object.fromEntries(M.map((m,i)=>[m,x[i]]))}}
