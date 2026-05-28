"use client";

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, User, AlertCircle, Sparkles } from 'lucide-react';

import { Suspense } from 'react';

function LoginForm() {
    const [isRegisterMode, setIsRegisterMode] = useState(false);
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    
    const router = useRouter();
    const searchParams = useSearchParams();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMessage(null);
        setLoading(true);

        const endpoint = isRegisterMode ? '/api/auth/register' : '/api/auth/login';
        const payload = isRegisterMode 
            ? { username, email, password } 
            : { username, password };

        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (res.ok) {
                if (isRegisterMode) {
                    if (data.approved) {
                        // Admin user registered, logged in automatically
                        const redirect = searchParams.get('redirect') || '/';
                        router.push(redirect);
                        router.refresh();
                    } else {
                        // Standard user, pending approval
                        setSuccessMessage("Your account has been created successfully! It is now pending approval from Marius. You will be able to sign in once approved.");
                        setIsRegisterMode(false);
                        setUsername('');
                        setEmail('');
                        setPassword('');
                    }
                } else {
                    // Logged in successfully
                    const redirect = searchParams.get('redirect') || '/';
                    router.push(redirect);
                    router.refresh();
                }
            } else {
                setError(data.error || 'Something went wrong');
            }
        } catch (err) {
            setError('Connection failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#0B0F19] relative overflow-hidden select-none">
            {/* Background elements */}
            <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#8B5CF6]/15 rounded-full filter blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-[#06B6D4]/15 rounded-full filter blur-[120px] pointer-events-none" />

            {/* Inner frame */}
            <div className="w-full max-w-[420px] mx-4 relative z-10">
                {/* Logo & Header */}
                <div className="flex flex-col items-center mb-8 text-center animate-fade-in duration-700">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#8B5CF6] to-[#06B6D4] flex items-center justify-center shadow-lg shadow-purple-500/25 mb-4">
                        <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-white tracking-tight">Conversion King</h1>
                    <p className="text-xs text-gray-400 mt-1.5 uppercase tracking-widest font-medium">Image Strategy & Intelligence</p>
                </div>

                {/* Glassmorphic Form Card */}
                <div className="bg-[#111827]/60 backdrop-blur-xl border border-gray-800 rounded-3xl p-8 shadow-2xl shadow-black/55 relative overflow-hidden">
                    {/* Mode Tabs */}
                    {!successMessage && (
                        <div className="flex border-b border-gray-800 mb-6 p-0.5 bg-[#1F2937]/35 rounded-xl">
                            <button
                                type="button"
                                onClick={() => { setIsRegisterMode(false); setError(null); }}
                                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all ${!isRegisterMode ? 'bg-[#8B5CF6] text-white shadow-md' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                Sign In
                            </button>
                            <button
                                type="button"
                                onClick={() => { setIsRegisterMode(true); setError(null); }}
                                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg transition-all ${isRegisterMode ? 'bg-[#8B5CF6] text-white shadow-md' : 'text-gray-400 hover:text-gray-200'}`}
                            >
                                Register
                            </button>
                        </div>
                    )}

                    {successMessage ? (
                        <div className="space-y-6 text-center py-4">
                            <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-2 animate-bounce">
                                <Sparkles className="w-6 h-6" />
                            </div>
                            <h2 className="text-sm font-semibold text-white">Registration Complete</h2>
                            <p className="text-xs text-gray-400 leading-relaxed">{successMessage}</p>
                            <button
                                onClick={() => setSuccessMessage(null)}
                                className="w-full py-3.5 bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all"
                            >
                                Back to login
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {error && (
                                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex gap-2.5 items-start text-xs text-red-400">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pl-1">Username</label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                    <input
                                        type="text"
                                        required
                                        placeholder="Enter username"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                                    />
                                </div>
                            </div>

                            {isRegisterMode && (
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pl-1">Email</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                        <input
                                            type="email"
                                            required
                                            placeholder="Enter email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="w-full pl-11 pr-4 py-3 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pl-1">Password</label>
                                <div className="relative">
                                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                    <input
                                        type="password"
                                        required
                                        placeholder="Enter password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3 bg-[#1F2937]/50 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-all"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3.5 bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] hover:to-[#0891B2] text-white rounded-xl text-xs font-bold uppercase tracking-widest shadow-lg shadow-purple-500/25 transition-all transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {loading 
                                    ? (isRegisterMode ? 'Creating Account...' : 'Authenticating...') 
                                    : (isRegisterMode ? 'Create Account' : 'Sign In')}
                            </button>
                        </form>
                    )}
                </div>

                <div className="text-center mt-6">
                    <p className="text-[10px] text-gray-600 font-semibold tracking-wider uppercase">Conversion King © 2026. All Rights Reserved.</p>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen w-full flex items-center justify-center bg-[#0B0F19]">
                <div className="text-gray-400 text-sm">Loading...</div>
            </div>
        }>
            <LoginForm />
        </Suspense>
    );
}
