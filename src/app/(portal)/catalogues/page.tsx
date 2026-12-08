import Link from "next/link";
import {requireSession} from "@/auth/session";
import {loadCatalogueCards} from "@/services/catalogue-library";
import {CatalogueLibrary} from "@/components/catalogue-library";
export default async function CataloguesPage(){
  const session=await requireSession();if(!session)return null;
  let catalogues:Awaited<ReturnType<typeof loadCatalogueCards>>;
  try{catalogues=await loadCatalogueCards(session.workspaceId);}catch{return <section className="notice"><h2>Catalogues could not be loaded</h2><p>Check your connection and refresh to try again.</p></section>;}
  return <><header className="page-header"><div><p className="eyebrow">SAVED CATALOGUES</p><h1>One selection. Many conversations.</h1><p className="page-intro">Reusable customer-facing sets, kept current for every sales conversation.</p></div>{session.role!=="salesperson"?<Link className="button" href="/stock">+ Build from stock</Link>:null}</header>{catalogues.length?<CatalogueLibrary catalogues={catalogues} role={session.role}/>:<section className="empty-state"><h2>No catalogues yet.</h2><p>Select stock styles to build your first customer-ready catalogue.</p><Link className="button" href="/stock">Choose stock</Link></section>}</>;
}
