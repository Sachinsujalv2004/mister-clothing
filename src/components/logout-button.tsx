"use client";
import {useState} from "react";
import {LogOut} from "./icons";
export function LogoutButton(){
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function logout(){
    if(busy)return;setBusy(true);setError("");
    try{const response=await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin"});if(!response.ok)throw new Error();window.location.replace("/login");}
    catch{setError("Could not log out. Please try again.");setBusy(false);}
  }
  return <div className="logout-control"><button type="button" className="logout-button" onClick={logout} disabled={busy}><LogOut size={15}/>{busy?"Logging out…":"Log out"}</button>{error?<span className="logout-error" role="alert">{error}</span>:null}</div>;
}
