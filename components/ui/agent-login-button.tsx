import Link from "next/link";
import { Lock, LayoutDashboard } from "lucide-react";
import { getSessionCookie } from "@/lib/auth/session";

interface AgentLoginButtonProps {
    variant: "header" | "mobile" | "footer";
}

export async function AgentLoginButton({ variant }: AgentLoginButtonProps) {
    const session = await getSessionCookie();

    const isAuthenticated = !!session;
    const href = isAuthenticated ? "/dashboard" : "/auth";
    const label = isAuthenticated ? "Dashboard" : "Agent Login";
    const Icon = isAuthenticated ? LayoutDashboard : Lock;

    if (variant === "header") {
        return (
            <Link 
                href={href} 
                className="hover:text-[#22A559] transition-colors duration-300 relative group pb-1 font-bold flex items-center gap-2"
            >
                <Icon className="w-4 h-4 opacity-70 group-hover:opacity-100 transition-opacity" />
                {label}
                <span className="absolute bottom-0 left-0 w-full h-[2px] bg-[#22A559] scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500 ease-out"></span>
            </Link>
        );
    }

    if (variant === "mobile") {
        return (
            <Link 
                href={href} 
                className={`flex relative overflow-hidden text-white px-5 h-10 rounded-lg transition-all duration-300 shadow-[0_4px_10px_-2px_rgba(15,42,68,0.2)] hover:shadow-[0_8px_15px_-4px_rgba(15,42,68,0.3)] font-bold items-center justify-center gap-2 group active:scale-95 border border-white/20 ${isAuthenticated ? "bg-[#0F2A44] hover:bg-[#153a5c]" : "bg-[#0F2A44]/90 hover:bg-[#0F2A44]"}`}
                title={label}
            >
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10 text-[14px]">{label}</span>
            </Link>
        );
    }

    // footer
    return (
        <Link 
            href={href} 
            className="text-[#FAFAFA]/50 hover:text-[#22A559] transition-colors duration-400 flex items-center gap-5 group"
        >
            <span className="w-2.5 h-2.5 rounded-full bg-slate-900/20 group-hover:bg-[#22A559] group-hover:shadow-[0_0_12px_rgba(34,165,89,0.8)] transition-all duration-400"></span> 
            {label}
        </Link>
    );
}
