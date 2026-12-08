import {redirect} from "next/navigation";
import {requireSession} from "@/auth/session";
import {StockDialogLauncher} from "@/components/stock-dialog-launcher";
export default async function NewStockPage(){const session=await requireSession();if(!session||session.role==="salesperson")redirect("/stock");return <StockDialogLauncher role={session.role}/>;}
