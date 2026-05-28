"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    Crown,
    Image as ImageIcon,
    Library,
    Bot,
    FileText,
    GraduationCap,
    HelpCircle,
    Rocket,
    MoreHorizontal,
    Network,
    Settings,
    LogOut,
    Key,
    Users,
    Shield,
    Trash,
    Check,
    X,
    Loader2,
    Coins,
    ChevronLeft,
    ChevronRight
} from "lucide-react";
import clsx from "clsx";

const NAV_ITEMS = [
    {
        group: "CREATIVE",
        items: [
            { name: "Products", href: "/products", icon: ImageIcon },
            { name: "Image Library", href: "/dashboard/library", icon: Library },
            { name: "Canvas", href: "/canvas", icon: Network },
        ],
    },
    {
        group: "STRATEGY",
        items: [
            { name: "Advisor Agent", href: "/advisor", icon: Bot },
            { name: "Knowledge Files", href: "/knowledge", icon: FileText },
        ],
    },
    {
        group: "GROWTH",
        items: [
            { name: "Tutorials", href: "/tutorials", icon: GraduationCap },
        ],
    },
];

type UserProfile = {
    username: string;
    email: string;
    role: 'admin' | 'user';
    approved: boolean;
};

export function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    
    // Hide sidebar completely on auth pages
    if (pathname === '/login' || pathname === '/register') {
        return null;
    }

    const [user, setUser] = useState<UserProfile | null>(null);
    const [isCollapsed, setIsCollapsed] = useState(false);
    
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const val = localStorage.getItem('sidebar_collapsed');
            setIsCollapsed(val === 'true');
        }
    }, []);

    const toggleCollapse = () => {
        const newVal = !isCollapsed;
        setIsCollapsed(newVal);
        if (typeof window !== 'undefined') {
            localStorage.setItem('sidebar_collapsed', String(newVal));
        }
    };

    const [balance, setBalance] = useState<number | null>(null);
    const [balanceLoading, setBalanceLoading] = useState(true);
    const [balanceError, setBalanceError] = useState(false);
    
    // Add provider state and balance states
    const [activeProvider, setActiveProvider] = useState<'laozhang' | 'kie' | 'fal'>('laozhang');
    const [isProviderMenuOpen, setIsProviderMenuOpen] = useState(false);
    const [kieBalance, setKieBalance] = useState<number | null>(null);
    const [kieBalanceLoading, setKieBalanceLoading] = useState(true);
    const [kieBalanceError, setKieBalanceError] = useState(false);
    const [falBalance, setFalBalance] = useState<number | null>(null);
    const [falBalanceLoading, setFalBalanceLoading] = useState(true);
    const [falBalanceError, setFalBalanceError] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState<'profile' | 'users'>('profile');
    
    const menuRef = useRef<HTMLDivElement>(null);
    const providerMenuRef = useRef<HTMLDivElement>(null);

    // Password Form State
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [passwordError, setPasswordError] = useState<string | null>(null);
    const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
    const [passwordLoading, setPasswordLoading] = useState(false);

    // Admin Users Management State
    const [usersList, setUsersList] = useState<UserProfile[]>([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [usersError, setUsersError] = useState<string | null>(null);

    // Fetch user profile and balance on mount
    useEffect(() => {
        if (typeof window !== 'undefined') {
            try {
                const stored = localStorage.getItem('active_ai_provider');
                if (stored === 'kie' || stored === 'laozhang' || stored === 'fal') {
                    setActiveProvider(stored as any);
                }
            } catch (e) {
                console.warn("[Sidebar] localStorage.getItem failed:", e);
            }
        }
 
        const handleProviderChange = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail === 'kie' || detail === 'laozhang' || detail === 'fal') {
                setActiveProvider(detail as any);
            }
        };
        window.addEventListener('active_ai_provider_changed', handleProviderChange);

        async function fetchProfile() {
            try {
                const res = await fetch('/api/auth/me');
                if (res.ok) {
                    const data = await res.json();
                    if (data.authenticated) {
                        setUser(data.user);
                    }
                }
            } catch (err) {
                console.error("Failed to load user info:", err);
            }
        }
        
        async function fetchBalance() {
            try {
                const res = await fetch('/api/laozhang/balance');
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setBalance(data.remaining);
                        setBalanceError(false);
                    } else {
                        setBalanceError(true);
                    }
                } else {
                    setBalanceError(true);
                }
            } catch (err) {
                console.error("Failed to load balance:", err);
                setBalanceError(true);
            } finally {
                setBalanceLoading(false);
            }
        }

        async function fetchKieBalance() {
            try {
                const res = await fetch('/api/kie/balance');
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setKieBalance(data.remaining);
                        setKieBalanceError(false);
                    } else {
                        setKieBalanceError(true);
                    }
                } else {
                    setKieBalanceError(true);
                }
            } catch (err) {
                console.error("Failed to load Kie balance:", err);
                setKieBalanceError(true);
            } finally {
                setKieBalanceLoading(false);
            }
        }

        async function fetchFalBalance() {
            try {
                const res = await fetch('/api/fal/balance');
                if (res.ok) {
                    const data = await res.json();
                    if (data.success) {
                        setFalBalance(data.remaining);
                        setFalBalanceError(false);
                    } else {
                        setFalBalanceError(true);
                    }
                } else {
                    setFalBalanceError(true);
                }
            } catch (err) {
                console.error("Failed to load Fal.ai balance:", err);
                setFalBalanceError(true);
            } finally {
                setFalBalanceLoading(false);
            }
        }
 
        fetchProfile();
        fetchBalance();
        fetchKieBalance();
        fetchFalBalance();

        return () => {
            window.removeEventListener('active_ai_provider_changed', handleProviderChange);
        };
    }, []);

    const selectProvider = (provider: 'laozhang' | 'kie' | 'fal') => {
        setActiveProvider(provider);
        setIsProviderMenuOpen(false);
        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem('active_ai_provider', provider);
            } catch (e) {
                console.warn("[Sidebar] localStorage.setItem failed:", e);
            }
            window.dispatchEvent(new CustomEvent('active_ai_provider_changed', { detail: provider }));
        }
    };

    // Close menu when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
            if (providerMenuRef.current && !providerMenuRef.current.contains(event.target as Node)) {
                setIsProviderMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Fetch users for admin tab
    const fetchUsers = async () => {
        setUsersLoading(true);
        setUsersError(null);
        try {
            const res = await fetch('/api/auth/users');
            if (res.ok) {
                const data = await res.json();
                setUsersList(data.users || []);
            } else {
                setUsersError("Failed to fetch user list");
            }
        } catch (e) {
            setUsersError("Network error fetching users");
        } finally {
            setUsersLoading(false);
        }
    };

    useEffect(() => {
        if (isSettingsOpen && settingsTab === 'users' && user?.role === 'admin') {
            fetchUsers();
        }
    }, [isSettingsOpen, settingsTab]);

    const handleSignOut = async () => {
        try {
            const res = await fetch('/api/auth/logout', { method: 'POST' });
            if (res.ok) {
                router.push('/login');
                router.refresh();
            }
        } catch (e) {
            console.error("Sign out failed:", e);
        }
    };

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setPasswordError(null);
        setPasswordSuccess(null);

        if (newPassword !== confirmPassword) {
            setPasswordError("New passwords do not match");
            return;
        }

        setPasswordLoading(true);
        try {
            const res = await fetch('/api/auth/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'change-password',
                    currentPassword,
                    newPassword
                })
            });
            const data = await res.json();
            if (res.ok) {
                setPasswordSuccess("Password changed successfully!");
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
            } else {
                setPasswordError(data.error || "Failed to update password");
            }
        } catch (err) {
            setPasswordError("Something went wrong");
        } finally {
            setPasswordLoading(false);
        }
    };

    const handleUserApproval = async (targetUsername: string, approve: boolean) => {
        try {
            const res = await fetch('/api/auth/users', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: targetUsername,
                    approved: approve
                })
            });
            if (res.ok) {
                setUsersList(prev => prev.map(u => 
                    u.username.toLowerCase() === targetUsername.toLowerCase() 
                        ? { ...u, approved: approve } 
                        : u
                ));
            }
        } catch (e) {
            console.error("Failed to update approval:", e);
        }
    };

    const handleUserRoleToggle = async (targetUsername: string, currentRole: 'admin' | 'user') => {
        const newRole = currentRole === 'admin' ? 'user' : 'admin';
        try {
            const res = await fetch('/api/auth/users', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: targetUsername,
                    role: newRole
                })
            });
            if (res.ok) {
                setUsersList(prev => prev.map(u => 
                    u.username.toLowerCase() === targetUsername.toLowerCase() 
                        ? { ...u, role: newRole } 
                        : u
                ));
            }
        } catch (e) {
            console.error("Failed to update role:", e);
        }
    };

    const handleUserDelete = async (targetUsername: string) => {
        if (!confirm(`Are you sure you want to delete user ${targetUsername}?`)) return;
        try {
            const res = await fetch(`/api/auth/users?username=${encodeURIComponent(targetUsername)}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                setUsersList(prev => prev.filter(u => u.username.toLowerCase() !== targetUsername.toLowerCase()));
            }
        } catch (e) {
            console.error("Failed to delete user:", e);
        }
    };

    return (
        <>
            <aside className={clsx(
                isCollapsed ? "w-[68px]" : "w-64",
                "border-r border-[#2C2C2E] h-full flex flex-col bg-[#0F0F10] text-sm flex-shrink-0 print:hidden relative z-30 transition-all duration-300"
            )}>
                {/* Collapse / Expand Floating Toggle Button */}
                <button
                    onClick={toggleCollapse}
                    className="absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 bg-[#1A1A1C] border border-[#2C2C2E] hover:bg-[#2C2C2E] text-gray-400 hover:text-white rounded-full flex items-center justify-center cursor-pointer transition-all z-50 shadow-md shadow-black/40"
                    title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                >
                    {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                </button>

                {/* Header */}
                <div className={clsx(
                    "h-14 flex items-center border-b border-[#2C2C2E] transition-all duration-300",
                    isCollapsed ? "justify-center px-0" : "px-4"
                )}>
                    {isCollapsed ? (
                        <Link href="/" className="flex items-center justify-center font-bold text-lg" title="Conversion King">
                            <Crown className="w-5 h-5 fill-current text-yellow-500" />
                        </Link>
                    ) : (
                        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
                            <Crown className="w-5 h-5 fill-current text-yellow-500" />
                            <span className="text-gray-100 hover:text-white transition-colors">Conversion King</span>
                        </Link>
                    )}
                </div>

                {/* Navigation */}
                <div className={clsx(
                    "flex-1 overflow-y-auto py-6 space-y-8 transition-all duration-300",
                    isCollapsed ? "px-1.5 space-y-4" : "px-3 space-y-8"
                )}>
                    {NAV_ITEMS.map((section) => (
                        <div key={section.group} className="space-y-1.5">
                            {!isCollapsed ? (
                                <h3 className="px-3 text-xs font-semibold text-muted-foreground mb-2 transition-all">
                                    {section.group}
                                </h3>
                            ) : (
                                <div className="h-px bg-[#2C2C2E]/60 mx-2 my-3" />
                            )}
                            <div className="space-y-0.5">
                                {section.items.map((item) => {
                                    const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className={clsx(
                                                "flex items-center transition-all duration-200 rounded-md",
                                                isCollapsed ? "justify-center p-2" : "gap-2.5 px-3 py-2",
                                                isActive
                                                    ? "bg-secondary text-foreground font-medium"
                                                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                                            )}
                                            title={isCollapsed ? item.name : undefined}
                                        >
                                            <item.icon className="w-4 h-4 shrink-0" />
                                            {!isCollapsed && <span>{item.name}</span>}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Footer */}
                <div className={clsx(
                    "p-3 space-y-1 border-t border-[#2C2C2E] relative transition-all duration-300",
                    isCollapsed ? "px-1.5 py-3" : "p-3"
                )}>
                    <button 
                        className={clsx(
                            "w-full flex items-center text-muted-foreground hover:text-foreground rounded-md hover:bg-secondary/50 transition-colors",
                            isCollapsed ? "justify-center p-2" : "gap-2.5 px-3 py-2"
                        )}
                        title={isCollapsed ? "Get Help" : undefined}
                    >
                        <HelpCircle className="w-4 h-4 shrink-0" />
                        {!isCollapsed && <span>Get Help</span>}
                    </button>
                    <button 
                        className={clsx(
                            "w-full flex items-center text-muted-foreground hover:text-foreground rounded-md hover:bg-secondary/50 transition-colors",
                            isCollapsed ? "justify-center p-2" : "gap-2.5 px-3 py-2"
                        )}
                        title={isCollapsed ? "Getting Started" : undefined}
                    >
                        <Rocket className="w-4 h-4 shrink-0" />
                        {!isCollapsed && <span>Getting Started</span>}
                    </button>

                    {/* Provider Balance Selector Dropdown Container */}
                    <div className="relative" ref={providerMenuRef}>
                        {isCollapsed ? (
                            <div 
                                onClick={() => setIsProviderMenuOpen(!isProviderMenuOpen)}
                                className="w-10 h-10 mt-2 mx-auto bg-[#1A1C23] hover:bg-[#252834] rounded-lg border border-gray-800 hover:border-gray-700 flex items-center justify-center cursor-pointer select-none transition-all active:scale-[0.98]"
                                title={
                                    activeProvider === 'laozhang' 
                                        ? `LaoZhang: ${balanceLoading ? 'Loading...' : balanceError ? 'Offline' : balance !== null ? (balance >= 100000 ? 'Unlimited' : `$${balance}`) : '--'}`
                                        : activeProvider === 'kie' 
                                            ? `Kie.ai: ${kieBalanceLoading ? 'Loading...' : kieBalanceError ? 'Offline' : kieBalance !== null ? (kieBalance >= 100000 ? 'Active' : `$${kieBalance}`) : '--'}`
                                            : `Fal.ai: ${falBalanceLoading ? 'Loading...' : falBalanceError ? 'Offline' : falBalance !== null ? (falBalance >= 100000 ? 'Active' : `$${falBalance}`) : '--'}`
                                }
                            >
                                <Coins className={clsx(
                                    "w-4 h-4 transition-colors",
                                    activeProvider === 'laozhang' ? "text-yellow-500" : activeProvider === 'kie' ? "text-sky-400" : "text-orange-400"
                                )} />
                            </div>
                        ) : (
                            <div 
                                onClick={() => setIsProviderMenuOpen(!isProviderMenuOpen)}
                                className="px-3 py-2 mt-2 bg-[#1A1C23] hover:bg-[#252834] rounded-lg border border-gray-800 hover:border-gray-700 flex items-center justify-between text-xs cursor-pointer select-none transition-all active:scale-[0.98]"
                                title="Click to switch provider"
                            >
                                <span className="flex items-center gap-1.5 font-semibold text-gray-200">
                                    <Coins className={clsx(
                                        "w-3.5 h-3.5 transition-colors",
                                        activeProvider === 'laozhang' ? "text-yellow-500" : activeProvider === 'kie' ? "text-sky-400" : "text-orange-400"
                                    )} />
                                    {activeProvider === 'laozhang' ? "LaoZhang Balance" : activeProvider === 'kie' ? "Kie.ai Balance" : "Fal.ai Balance"}
                                </span>
                                {activeProvider === 'laozhang' ? (
                                    balanceLoading ? (
                                        <Loader2 className="w-3 h-3 animate-spin text-purple-400" />
                                    ) : balanceError ? (
                                        <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider" title="Failed to check balance">Offline</span>
                                    ) : balance !== null ? (
                                        <span 
                                            className={clsx(
                                                "font-bold font-mono transition-all cursor-help px-2 py-0.5 rounded text-[11px]",
                                                balance >= 100000 
                                                    ? "text-cyan-400 bg-cyan-950/60 border border-cyan-700/50" 
                                                    : "text-emerald-400 bg-emerald-950/60 border border-emerald-700/50"
                                            )}
                                            title={balance >= 100000 ? `Exact Balance: $${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : undefined}
                                        >
                                            {balance >= 100000 ? "Unlimited" : `$${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                        </span>
                                    ) : (
                                        <span className="text-gray-500">--</span>
                                    )
                                ) : activeProvider === 'kie' ? (
                                    kieBalanceLoading ? (
                                        <Loader2 className="w-3 h-3 animate-spin text-purple-400" />
                                    ) : kieBalanceError ? (
                                        <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider" title="Failed to check balance">Offline</span>
                                    ) : kieBalance !== null ? (
                                        <span 
                                            className={clsx(
                                                "font-bold font-mono transition-all px-2 py-0.5 rounded text-[11px]",
                                                kieBalance >= 100000 
                                                    ? "text-cyan-400 bg-cyan-950/60 border border-cyan-700/50" 
                                                    : "text-emerald-400 bg-emerald-950/60 border border-emerald-700/50"
                                            )}
                                        >
                                            {kieBalance >= 100000 ? "Active" : `$${kieBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                        </span>
                                    ) : (
                                        <span className="text-gray-500">--</span>
                                    )
                                ) : (
                                    falBalanceLoading ? (
                                        <Loader2 className="w-3 h-3 animate-spin text-purple-400" />
                                    ) : falBalanceError ? (
                                        <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider" title="Failed to check balance">Offline</span>
                                    ) : falBalance !== null ? (
                                        <span 
                                            className={clsx(
                                                "font-bold font-mono transition-all px-2 py-0.5 rounded text-[11px]",
                                                falBalance >= 100000 
                                                    ? "text-cyan-400 bg-cyan-950/60 border border-cyan-700/50" 
                                                    : "text-emerald-400 bg-emerald-950/60 border border-emerald-700/50"
                                            )}
                                            title={falBalance >= 100000 ? "Active (Standard Key)" : undefined}
                                        >
                                            {falBalance >= 100000 ? "Active" : `$${falBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                        </span>
                                    ) : (
                                        <span className="text-gray-500">--</span>
                                    )
                                )}
                            </div>
                        )}

                        {/* Dropdown Options List */}
                        {isProviderMenuOpen && (
                            <div className={clsx(
                                "absolute mb-1 bg-[#1A1C23] border border-gray-800 rounded-lg shadow-2xl py-1 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150",
                                isCollapsed ? "bottom-full left-14 w-32" : "bottom-full left-0 right-0"
                            )}>
                                <button
                                    onClick={() => selectProvider('laozhang')}
                                    className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-[#252834] hover:text-white transition-colors flex justify-between items-center"
                                >
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-500" />
                                        LaoZhang AI
                                    </span>
                                    {activeProvider === 'laozhang' && <Check className="w-3.5 h-3.5 text-yellow-500" />}
                                </button>
                                <button
                                    onClick={() => selectProvider('kie')}
                                    className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-[#252834] hover:text-white transition-colors flex justify-between items-center"
                                >
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                                        Kie.ai
                                    </span>
                                    {activeProvider === 'kie' && <Check className="w-3.5 h-3.5 text-sky-400" />}
                                </button>
                                <button
                                    onClick={() => selectProvider('fal')}
                                    className="w-full text-left px-3 py-2 text-xs text-gray-300 hover:bg-[#252834] hover:text-white transition-colors flex justify-between items-center"
                                >
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                                        Fal.ai
                                    </span>
                                    {activeProvider === 'fal' && <Check className="w-3.5 h-3.5 text-orange-400" />}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* User profile dropdown and menu */}
                    <div className="pt-3 mt-4 border-t border-[#2C2C2E] relative" ref={menuRef}>
                        {isCollapsed ? (
                            <div 
                                onClick={() => setIsMenuOpen(!isMenuOpen)}
                                className="w-10 h-10 mt-2 mx-auto rounded-full bg-secondary hover:bg-secondary/85 border border-[#2C2C2E] flex items-center justify-center text-xs font-bold text-foreground capitalize cursor-pointer select-none transition-colors"
                                title={user ? `${user.username} (${user.email})` : "Guest"}
                            >
                                {user ? user.username.charAt(0) : "G"}
                            </div>
                        ) : (
                            <div 
                                onClick={() => setIsMenuOpen(!isMenuOpen)}
                                className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-secondary/40 rounded-lg cursor-pointer transition-colors group"
                            >
                                <div className="flex-1 overflow-hidden">
                                    <div className="text-sm text-muted-foreground group-hover:text-foreground transition-colors truncate capitalize">
                                        {user ? user.username : "Guest"}
                                    </div>
                                    <div className="text-sm text-muted-foreground group-hover:text-foreground transition-colors truncate">
                                        {user ? user.email : "Not Logged In"}
                                    </div>
                                </div>
                                <MoreHorizontal className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
                            </div>
                        )}

                        {/* Account Actions Context Menu */}
                        {isMenuOpen && (
                            <div className={clsx(
                                "absolute mb-2 bg-[#18181B]/95 backdrop-blur-xl border border-gray-800 rounded-xl shadow-2xl py-1.5 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150",
                                isCollapsed ? "bottom-full left-14 w-32" : "bottom-full left-2 right-2"
                            )}>
                                <button
                                    onClick={() => { setIsSettingsOpen(true); setIsMenuOpen(false); }}
                                    className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs text-gray-300 hover:bg-[#27272A] hover:text-white transition-colors"
                                >
                                    <Settings className="w-4 h-4 text-purple-400" />
                                    Settings
                                </button>
                                <div className="h-px bg-gray-800/80 mx-2.5 my-1" />
                                <button
                                    onClick={handleSignOut}
                                    className="w-full flex items-center gap-2 px-3.5 py-2.5 text-xs text-red-400 hover:bg-[#27272A] transition-colors"
                                >
                                    <LogOut className="w-4 h-4" />
                                    Sign Out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </aside>

            {/* UNIFIED SETTINGS MODAL */}
            {isSettingsOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-[#0B0F19] border border-gray-800 rounded-3xl w-full max-w-[680px] shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between bg-[#111827]/40">
                            <div className="flex items-center gap-2">
                                <Settings className="w-5 h-5 text-[#8B5CF6]" />
                                <h2 className="text-base font-bold text-white tracking-tight">Account Settings</h2>
                            </div>
                            <button 
                                onClick={() => { setIsSettingsOpen(false); setPasswordSuccess(null); setPasswordError(null); }}
                                className="p-1.5 hover:bg-gray-800 rounded-xl text-gray-400 hover:text-white transition-colors"
                            >
                                <X className="w-4.5 h-4.5" />
                            </button>
                        </div>

                        <div className="flex flex-1 overflow-hidden min-h-[380px]">
                            {/* Inner Modal Sidebar */}
                            <div className="w-[180px] border-r border-gray-800 bg-[#0E131F] p-3 flex flex-col gap-1">
                                <button
                                    onClick={() => setSettingsTab('profile')}
                                    className={clsx(
                                        "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left",
                                        settingsTab === 'profile'
                                            ? "bg-[#8B5CF6]/15 text-[#A78BFA]"
                                            : "text-gray-400 hover:bg-gray-800/40 hover:text-white"
                                    )}
                                >
                                    <Key className="w-3.5 h-3.5" />
                                    Password Setup
                                </button>

                                {user?.role === 'admin' && (
                                    <button
                                        onClick={() => setSettingsTab('users')}
                                        className={clsx(
                                            "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left",
                                            settingsTab === 'users'
                                                ? "bg-[#8B5CF6]/15 text-[#A78BFA]"
                                                : "text-gray-400 hover:bg-gray-800/40 hover:text-white"
                                        )}
                                    >
                                        <Users className="w-3.5 h-3.5" />
                                        User Management
                                    </button>
                                )}
                            </div>

                            {/* Inner Modal Content Area */}
                            <div className="flex-1 overflow-y-auto p-6 bg-[#0B0F19]">
                                {settingsTab === 'profile' && (
                                    <div className="space-y-6">
                                        <div>
                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">User Profile</h3>
                                            <div className="grid grid-cols-2 gap-4 bg-[#111827]/40 border border-gray-800 rounded-xl p-4">
                                                <div>
                                                    <span className="text-[10px] text-gray-500 uppercase font-semibold">Username</span>
                                                    <div className="text-xs text-white font-medium capitalize mt-0.5">{user?.username}</div>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-gray-500 uppercase font-semibold">User Role</span>
                                                    <div className="text-xs text-purple-400 font-semibold uppercase mt-0.5 tracking-wider flex items-center gap-1">
                                                        <Shield className="w-3.5 h-3.5" />
                                                        {user?.role}
                                                    </div>
                                                </div>
                                                <div className="col-span-2">
                                                    <span className="text-[10px] text-gray-500 uppercase font-semibold">Email Address</span>
                                                    <div className="text-xs text-white font-medium mt-0.5">{user?.email}</div>
                                                </div>
                                            </div>
                                        </div>

                                        <form onSubmit={handlePasswordChange} className="space-y-4">
                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Change Password</h3>

                                            {passwordSuccess && (
                                                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex gap-2 text-xs text-emerald-400">
                                                    <Check className="w-4 h-4 shrink-0 mt-0.5" />
                                                    <span>{passwordSuccess}</span>
                                                </div>
                                            )}

                                            {passwordError && (
                                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-2 text-xs text-red-400">
                                                    <X className="w-4 h-4 shrink-0 mt-0.5" />
                                                    <span>{passwordError}</span>
                                                </div>
                                            )}

                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider pl-1">Current Password</label>
                                                <input
                                                    type="password"
                                                    required
                                                    value={currentPassword}
                                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                                    className="w-full px-3 py-2.5 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider pl-1">New Password</label>
                                                <input
                                                    type="password"
                                                    required
                                                    value={newPassword}
                                                    onChange={(e) => setNewPassword(e.target.value)}
                                                    className="w-full px-3 py-2.5 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider pl-1">Confirm New Password</label>
                                                <input
                                                    type="password"
                                                    required
                                                    value={confirmPassword}
                                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                                    className="w-full px-3 py-2.5 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-xs text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                                                />
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={passwordLoading}
                                                className="px-4 py-2.5 bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] hover:to-[#0891B2] text-white rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                            >
                                                {passwordLoading && <Loader2 className="w-3 h-3 animate-spin" />}
                                                Update Password
                                            </button>
                                        </form>
                                    </div>
                                )}

                                {settingsTab === 'users' && user?.role === 'admin' && (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center mb-1">
                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">User Registrations</h3>
                                            <button onClick={fetchUsers} className="text-[10px] text-purple-400 hover:text-purple-300 font-semibold uppercase tracking-wider">
                                                Refresh
                                            </button>
                                        </div>

                                        {usersError && (
                                            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400">
                                                {usersError}
                                            </div>
                                        )}

                                        {usersLoading ? (
                                            <div className="flex flex-col items-center justify-center py-12 text-gray-500 gap-2">
                                                <Loader2 className="w-6 h-6 animate-spin text-purple-500" />
                                                <span className="text-xs font-medium">Loading user database...</span>
                                            </div>
                                        ) : usersList.length === 0 ? (
                                            <div className="text-center text-xs text-gray-500 py-12">
                                                No users registered in the database.
                                            </div>
                                        ) : (
                                            <div className="space-y-2.5">
                                                {usersList.map((targetUser) => (
                                                    <div 
                                                        key={targetUser.username}
                                                        className="flex items-center justify-between border border-gray-800 bg-[#111827]/30 rounded-xl p-3 hover:border-gray-800/80 transition-colors"
                                                    >
                                                        <div className="min-w-0 flex-1 pr-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-xs font-bold text-gray-200 capitalize truncate">{targetUser.username}</span>
                                                                <span className={clsx(
                                                                    "text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                                                                    targetUser.role === 'admin' 
                                                                        ? "bg-purple-950/40 text-purple-400 border border-purple-900/50" 
                                                                        : "bg-gray-800/40 text-gray-400 border border-gray-800/60"
                                                                )}>
                                                                    {targetUser.role}
                                                                </span>
                                                                <span className={clsx(
                                                                    "text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full",
                                                                    targetUser.approved 
                                                                        ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900/50" 
                                                                        : "bg-amber-950/40 text-amber-400 border border-amber-900/50"
                                                                )}>
                                                                    {targetUser.approved ? "Approved" : "Pending"}
                                                                </span>
                                                            </div>
                                                            <div className="text-[10px] text-gray-500 mt-1 truncate">{targetUser.email}</div>
                                                        </div>

                                                        {/* Action Buttons */}
                                                        {targetUser.username.toLowerCase() !== user.username.toLowerCase() && (
                                                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                                                {!targetUser.approved ? (
                                                                    <button
                                                                        onClick={() => handleUserApproval(targetUser.username, true)}
                                                                        className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-colors"
                                                                        title="Approve User"
                                                                    >
                                                                        <Check className="w-3.5 h-3.5" />
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        onClick={() => handleUserApproval(targetUser.username, false)}
                                                                        className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg transition-colors"
                                                                        title="Revoke Approval"
                                                                    >
                                                                        <X className="w-3.5 h-3.5" />
                                                                    </button>
                                                                )}

                                                                <button
                                                                    onClick={() => handleUserRoleToggle(targetUser.username, targetUser.role)}
                                                                    className="p-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded-lg transition-colors"
                                                                    title="Toggle Admin Privilege"
                                                                >
                                                                    <Shield className="w-3.5 h-3.5" />
                                                                </button>

                                                                <button
                                                                    onClick={() => handleUserDelete(targetUser.username)}
                                                                    className="p-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                                                                    title="Delete Account"
                                                                >
                                                                    <Trash className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
