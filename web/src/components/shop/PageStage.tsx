/** سربرگ تیرهٔ صفحه‌ها با نوار ابریشم سه‌بعدی پشت عنوان (بدون WebGL: درخشش طلایی ثابت). */
import { Hero3DView } from "./Hero3D";

export function PageStage({ title, kicker = "Aven Collection", sub, children }: { title: string; kicker?: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="pstage">
      <Hero3DView kind="ribbon" className="pstage-3d" />
      <div className="w pstage-tx">
        {kicker && <span className="kick">{kicker}</span>}
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
    </header>
  );
}
